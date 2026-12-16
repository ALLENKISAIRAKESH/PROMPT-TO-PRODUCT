import {
  Award,
  CheckCircle2,
  ExternalLink,
  Eye,
  FileCheck,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  Settings,
  ShieldAlert,
  Sliders,
  Star,
  Upload,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../../lib/supabase';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
} from '../../components/ui/primitives';
import { useToast } from '../../components/ui/toast';
import { attendanceApi } from '../qr-attendance/attendanceApi';
import { CertificatePreviewModal } from './CertificatePreviewModal';
import type { AttendanceSession } from '../qr-attendance/types';
import {
  DEFAULT_TEMPLATE_FIELDS,
  certificatesApi,
  validateTemplateFile,
} from './certificatesApi';
import { renderCertificatePdf } from './pdfRenderer';
import {
  fetchCertificatePortalConfig,
  fetchPresentTeamsRoster,
  saveCertificatePortalConfig,
  type CertificatePortalConfig,
  type PresentTeamGroup,
} from './presentCertificateRoster';
import type {
  CertificateJobRow,
  CertificateTemplate,
  IssuedCertificateRow,
  TemplateField,
  VerificationSettingsConfig,
} from './types';

type StudioTab = 'team_portal' | 'templates' | 'rules' | 'jobs' | 'credentials' | 'verification' | 'feedback';

interface EventFeedbackRow {
  id: string;
  team_code: string;
  team_name: string;
  participant_email: string;
  rating: number;
  feedback_text: string;
  created_at: string;
}

export function AdminCertificateStudio() {
  const { toast } = useToast();
  const [tab, setTab] = useState<StudioTab>('team_portal');

  const [templates, setTemplates] = useState<CertificateTemplate[]>([]);
  const [sessions, setSessions] = useState<AttendanceSession[]>([]);
  const [jobs, setJobs] = useState<CertificateJobRow[]>([]);
  const [certificates, setCertificates] = useState<IssuedCertificateRow[]>([]);
  const [feedbackRows, setFeedbackRows] = useState<EventFeedbackRow[]>([]);
  const [presentTeams, setPresentTeams] = useState<PresentTeamGroup[]>([]);
  const [portalConfig, setPortalConfig] = useState<CertificatePortalConfig>({
    enabledTeamCodes: [],
    templateId: null,
    issueDate: 'Dec 16, 2026',
    eventName: 'Prompt to Product',
    category: 'Participation',
  });
  const [portalSearch, setPortalSearch] = useState('');
  const [savingPortalCode, setSavingPortalCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Template studio state
  const [category, setCategory] = useState('participation');
  const [templateName, setTemplateName] = useState('Prompt to Product — Participation');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [activeFieldId, setActiveFieldId] = useState<string | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const [fields, setFields] = useState<TemplateField[]>(DEFAULT_TEMPLATE_FIELDS);
  const [publishingTemplate, setPublishingTemplate] = useState(false);

  useEffect(() => {
    if (!selectedFile || selectedFile.type === 'application/pdf') {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  // Rules & Release state
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [requiredSessionIds, setRequiredSessionIds] = useState<string[]>([]);
  const [requireTeamFormed, setRequireTeamFormed] = useState(true);
  const [requireSubmission, setRequireSubmission] = useState(true);
  const [requireGithubUrl, setRequireGithubUrl] = useState(true);
  const [isReleased, setIsReleased] = useState(false);
  const [enqueueNow, setEnqueueNow] = useState(true);
  const [publishingRules, setPublishingRules] = useState(false);

  // Credentials Revoke / Reissue state
  const [certActionTarget, setCertActionTarget] = useState<{
    cert: IssuedCertificateRow;
    action: 'revoke' | 'reissue';
  } | null>(null);
  const [certActionReason, setCertActionReason] = useState('');

  // Quick Issue / Publish & Issued Certificate Preview state
  const [issuingNow, setIssuingNow] = useState(false);
  const [publishingNow, setPublishingNow] = useState(false);
  const [previewCert, setPreviewCert] = useState<{
    title: string;
    subtitle: string;
    pdfUrl: string;
    publicId: string;
  } | null>(null);
  const [previewLoadingId, setPreviewLoadingId] = useState<string | null>(null);

  const handleQuickIssue = async () => {
    if (!selectedTemplateId) {
      alert('Please select or publish a certificate template first.');
      return;
    }
    setIssuingNow(true);
    try {
      const tpl = templates.find((t) => t.id === selectedTemplateId);
      const res = await certificatesApi.publishRulesAndRelease({
        category: tpl?.category ?? 'participation',
        templateId: selectedTemplateId,
        ruleConfig: {
          requiredSessionIds,
          requireTeamFormed,
          requireSubmission,
          requireGithubUrl,
        },
        isReleased,
        enqueueNow: true,
      });
      if (!res.ok) {
        alert(res.error);
        return;
      }
      await certificatesApi.reconcileJobs();
      await loadAll();
    } finally {
      setIssuingNow(false);
    }
  };

  const handleQuickPublish = async () => {
    if (!selectedTemplateId) {
      alert('Please select or publish a certificate template first.');
      return;
    }
    setPublishingNow(true);
    try {
      setIsReleased(true);
      const tpl = templates.find((t) => t.id === selectedTemplateId);
      const res = await certificatesApi.publishRulesAndRelease({
        category: tpl?.category ?? 'participation',
        templateId: selectedTemplateId,
        ruleConfig: {
          requiredSessionIds,
          requireTeamFormed,
          requireSubmission,
          requireGithubUrl,
        },
        isReleased: true,
        enqueueNow: true,
      });
      if (!res.ok) {
        alert(res.error);
        return;
      }
      await certificatesApi.reconcileJobs();
      await loadAll();
    } finally {
      setPublishingNow(false);
    }
  };

  const [unpublishingNow, setUnpublishingNow] = useState(false);

  const handleQuickUnpublish = async () => {
    setUnpublishingNow(true);
    try {
      const tpl = templates.find((t) => t.id === selectedTemplateId) ?? templates[0];
      const res = await certificatesApi.setCertificatesReleaseState(
        false,
        tpl?.category ?? 'participation',
      );
      if (!res.ok) {
        toast({ title: 'Unpublish failed', description: res.error, type: 'error' });
        return;
      }
      setIsReleased(false);
      toast({
        title: 'Certificates Unpublished',
        description: 'Certificates are now hidden from participant portals.',
        type: 'success',
      });
      await loadAll();
    } finally {
      setUnpublishingNow(false);
    }
  };

  const handlePreviewIssuedCert = async (c: IssuedCertificateRow) => {
    if (!c.storage_key) return;
    setPreviewLoadingId(c.id);
    try {
      const url = await certificatesApi.getSignedCertificateDownloadUrl(c.storage_key);
      if (url) {
        setPreviewCert({
          title: c.snapshot_json.recipientName,
          subtitle: `${c.public_id} · ${c.snapshot_json.teamDisplay ?? c.snapshot_json.teamName ?? 'Participant'}`,
          pdfUrl: url,
          publicId: c.public_id,
        });
      }
    } finally {
      setPreviewLoadingId(null);
    }
  };

  // Verification Settings state
  const [settingsVersion, setSettingsVersion] = useState(1);
  const [verifyConfig, setVerifyConfig] = useState<VerificationSettingsConfig | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [tpls, sess, jobList, certList, vSettings, latestRule, roster, pCfg] = await Promise.all([
        certificatesApi.listTemplates(),
        attendanceApi.listSessions(),
        certificatesApi.listJobs(),
        certificatesApi.listCertificates(),
        certificatesApi.getVerificationSettings(),
        certificatesApi.getLatestReleaseRule(),
        fetchPresentTeamsRoster(),
        fetchCertificatePortalConfig(),
      ]);
      setTemplates(tpls);
      setSessions(sess);
      setJobs(jobList);
      setCertificates(certList);
      setPresentTeams(roster);
      setPortalConfig(pCfg);
      if (latestRule) {
        setIsReleased(Boolean(latestRule.is_released));
      }
      if (supabase) {
        const { data: fbData } = await supabase
          .from('ptp_event_feedback')
          .select('*')
          .order('created_at', { ascending: false });
        if (fbData) setFeedbackRows(fbData as EventFeedbackRow[]);
      }
      if (tpls.length > 0) {
        const published = tpls.find((t) => t.state === 'published') ?? tpls[0];
        if (!selectedTemplateId && published) {
          setSelectedTemplateId(published.id);
        }
        const activeTpl =
          tpls.find((t) => t.id === selectedTemplateId) ?? published;
        if (!selectedFile && !previewUrl && activeTpl) {
          if (Array.isArray(activeTpl.layout_json) && activeTpl.layout_json.length > 0) {
            setFields(activeTpl.layout_json);
          }
          if (
            activeTpl.storage_key &&
            (activeTpl.mime_type === 'image/png' || activeTpl.mime_type === 'image/jpeg')
          ) {
            const bytes = await certificatesApi.downloadTemplateBytes(activeTpl.storage_key);
            if (bytes) {
              const blob = new Blob([bytes.slice().buffer], { type: activeTpl.mime_type });
              setPreviewUrl(URL.createObjectURL(blob));
            }
          }
        }
      }
      if (vSettings) {
        setSettingsVersion(vSettings.version);
        setVerifyConfig(vSettings.config);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedTemplateId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleFieldChange = (id: string, patch: Partial<TemplateField>) => {
    setFields((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  };

  const handlePreviewSamplePdf = async (templateOverride?: CertificateTemplate) => {
    let templateBytes: Uint8Array | null = null;
    let mimeType: 'image/png' | 'image/jpeg' | 'application/pdf' = 'image/png';
    let layoutToUse = fields;
    let titleLabel = 'Sample Certificate Preview (Draft)';

    if (!templateOverride && selectedFile) {
      const validated = await validateTemplateFile(selectedFile);
      if (!validated.ok) {
        toast({ title: 'Invalid file', description: validated.error, type: 'error' });
        return;
      }
      templateBytes = validated.bytes;
      mimeType = validated.mimeType;
    } else {
      const targetTpl =
        templateOverride ??
        templates.find((t) => t.id === selectedTemplateId) ??
        templates[0];
      if (!targetTpl) {
        toast({ title: 'Upload or select a template first', type: 'warning' });
        return;
      }
      templateBytes = await certificatesApi.downloadTemplateBytes(targetTpl.storage_key);
      if (!templateBytes) {
        toast({
          title: 'Unable to load template file',
          description: 'Could not download template from storage.',
          type: 'error',
        });
        return;
      }
      mimeType = targetTpl.mime_type;
      if (Array.isArray(targetTpl.layout_json) && targetTpl.layout_json.length > 0 && templateOverride) {
        layoutToUse = targetTpl.layout_json;
      }
      titleLabel = `Sample Preview — ${targetTpl.name} (v${targetTpl.version})`;
    }

    const pdfBytes = await renderCertificatePdf({
      templateBytes,
      mimeType,
      fields: layoutToUse,
      values: {
        recipientName: 'Alex Rivera (Sample)',
        teamDisplay: 'HS-1024 — Team PromptCraft',
        publicId: 'PTP-PART-2026-SAMPLE01',
        issueDate: 'Dec 16, 2026',
        eventName: 'Prompt to Product',
        category: 'Participation',
      },
      verifyUrl: `${window.location.origin}/verify?id=SAMPLE-PREVIEW`,
      draftWatermark: true,
    });
    const blob = new Blob([pdfBytes.slice().buffer], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    setPreviewCert({
      title: titleLabel,
      subtitle: 'Sample Participant · HS-1024 — Team PromptCraft',
      pdfUrl: url,
      publicId: 'SAMPLE-PREVIEW',
    });
  };

  const handlePublishTemplate = async () => {
    if (!selectedFile) {
      toast({ title: 'Upload PNG, JPEG, or 1-page PDF first', type: 'warning' });
      return;
    }
    setPublishingTemplate(true);
    try {
      const res = await certificatesApi.uploadAndPublishTemplate({
        file: selectedFile,
        category,
        name: templateName,
        layout: fields,
        pageWidth: 842,
        pageHeight: 595,
      });
      if (!res.ok) {
        toast({ title: 'Publish failed', description: res.error, type: 'error' });
        return;
      }
      toast({
        title: `Template v${res.template.version} published`,
        description: res.template.name,
        type: 'success',
      });
      setSelectedTemplateId(res.template.id);
      await loadAll();
    } finally {
      setPublishingTemplate(false);
    }
  };

  const handlePublishRules = async () => {
    if (!selectedTemplateId) {
      toast({ title: 'Select a published template', type: 'warning' });
      return;
    }
    setPublishingRules(true);
    try {
      const res = await certificatesApi.publishRulesAndRelease({
        category,
        templateId: selectedTemplateId,
        ruleConfig: {
          requiredSessionIds,
          requireTeamFormed,
          requireSubmission,
          requireGithubUrl,
        },
        isReleased,
        enqueueNow,
      });
      if (!res.ok) {
        toast({ title: 'Rules publish failed', description: res.error, type: 'error' });
        return;
      }
      toast({
        title: 'Eligibility evaluated',
        description: `${res.eligibleCount} eligible · ${res.enqueuedCount} jobs enqueued`,
        type: 'success',
      });
      await loadAll();
    } finally {
      setPublishingRules(false);
    }
  };

  const handleCertAction = async () => {
    if (!certActionTarget || certActionReason.trim().length < 3) {
      toast({ title: 'Reason is mandatory (min 3 chars)', type: 'warning' });
      return;
    }
    const res = await certificatesApi.revokeOrReissue({
      certificateId: certActionTarget.cert.id,
      action: certActionTarget.action,
      reason: certActionReason.trim(),
    });
    if (!res.ok) {
      toast({ title: 'Action failed', description: res.error, type: 'error' });
      return;
    }
    toast({
      title: certActionTarget.action === 'revoke' ? 'Certificate revoked' : 'Reissue queued',
      description: res.newPublicId ? `New ID: ${res.newPublicId}` : undefined,
      type: 'success',
    });
    setCertActionTarget(null);
    setCertActionReason('');
    await loadAll();
  };

  const handleSaveVerificationSettings = async () => {
    if (!verifyConfig) return;
    const res = await certificatesApi.publishVerificationSettings({
      expectedVersion: settingsVersion,
      config: verifyConfig,
    });
    if (!res.ok) {
      toast({ title: 'Save failed', description: res.error, type: 'error' });
      return;
    }
    toast({ title: `Verification settings v${res.version} published`, type: 'success' });
    await loadAll();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'team_portal', label: `Team Certificates (${presentTeams.length})`, icon: Users },
              { id: 'templates', label: 'Templates', icon: Upload },
              { id: 'rules', label: 'Rules & Release', icon: Sliders },
              { id: 'jobs', label: `Jobs (${jobs.length})`, icon: RefreshCw },
              { id: 'credentials', label: `Credentials (${certificates.length})`, icon: Award },
              { id: 'verification', label: 'Verification Page', icon: Settings },
              { id: 'feedback', label: `Feedback (${feedbackRows.length})`, icon: MessageSquare },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <Button
                key={item.id}
                variant={tab === item.id ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setTab(item.id)}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </Button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.open('/certificates', '_blank', 'noopener,noreferrer')}
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Open /certificates
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void handleQuickIssue()}
            disabled={issuingNow || publishingNow || loading}
          >
            <Award className="h-3.5 w-3.5" />
            {issuingNow ? 'Issuing...' : 'Issue Certificates'}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void handlePreviewSamplePdf()}
            disabled={loading}
          >
            <Eye className="h-3.5 w-3.5" />
            Sample Preview
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => void handleQuickPublish()}
            disabled={publishingNow || issuingNow || unpublishingNow || loading}
          >
            <Upload className="h-3.5 w-3.5" />
            {publishingNow ? 'Publishing...' : isReleased ? 'Published' : 'Publish Certificates'}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void handleQuickUnpublish()}
            disabled={!isReleased || unpublishingNow || publishingNow || issuingNow || loading}
            className="border-rose-500/40 text-rose-300 hover:bg-rose-500/10"
            title={!isReleased ? 'Certificates are not published yet' : 'Hide published certificates from participants'}
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            {unpublishingNow ? 'Unpublishing...' : 'Unpublish'}
          </Button>
          <Button variant="outline" size="sm" onClick={() => void loadAll()} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {tab === 'team_portal' && (
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Team Certificate Generation (Official Present Lists)</CardTitle>
              <CardDescription>
                Only teams &amp; students present in Final_Present_List_153 or
                Afternoon_Presentees_165 appear here. Select your certificate template in
                Templates, then click Generate Certificate for teams to unlock downloads at{' '}
                <code>/certificates</code>.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => window.open('/certificates', '_blank', 'noopener,noreferrer')}
              >
                <ExternalLink className="h-3.5 w-3.5" />
                User Page (/certificates)
              </Button>
              <Button
                size="sm"
                disabled={savingPortalCode !== null || presentTeams.length === 0}
                onClick={async () => {
                  setSavingPortalCode('__ALL__');
                  try {
                    const tplId =
                      portalConfig.templateId ||
                      selectedTemplateId ||
                      templates.find((t) => t.state === 'published')?.id ||
                      null;
                    const next = await saveCertificatePortalConfig({
                      ...portalConfig,
                      templateId: tplId,
                      enabledTeamCodes: presentTeams.map((t) => t.teamCode),
                    });
                    setPortalConfig(next);
                    toast({
                      title: 'All Present Teams Enabled',
                      description: `Enabled certificates for all ${presentTeams.length} present teams.`,
                      type: 'success',
                    });
                  } finally {
                    setSavingPortalCode(null);
                  }
                }}
              >
                <Award className="h-3.5 w-3.5" />
                {savingPortalCode === '__ALL__'
                  ? 'Enabling All...'
                  : `Generate All (${presentTeams.length})`}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={savingPortalCode !== null || portalConfig.enabledTeamCodes.length === 0}
                onClick={async () => {
                  setSavingPortalCode('__NONE__');
                  try {
                    const next = await saveCertificatePortalConfig({
                      ...portalConfig,
                      enabledTeamCodes: [],
                    });
                    setPortalConfig(next);
                    toast({
                      title: 'All Teams Disabled',
                      description: 'Cleared team certificate access on /certificates.',
                      type: 'info',
                    });
                  } finally {
                    setSavingPortalCode(null);
                  }
                }}
              >
                Disable All
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#aaa]">
                  Active Certificate Template
                </label>
                <select
                  value={
                    portalConfig.templateId ||
                    selectedTemplateId ||
                    templates.find((t) => t.state === 'published')?.id ||
                    ''
                  }
                  onChange={async (e) => {
                    const nextTplId = e.target.value || null;
                    setSavingPortalCode('__TPL__');
                    try {
                      const next = await saveCertificatePortalConfig({
                        ...portalConfig,
                        templateId: nextTplId,
                      });
                      setPortalConfig(next);
                      toast({
                        title: 'Certificate Template Updated',
                        description: 'Participants on /certificates will use the selected template.',
                        type: 'success',
                      });
                    } finally {
                      setSavingPortalCode(null);
                    }
                  }}
                  className="w-full rounded-lg border border-[#333] bg-black px-3 py-2 text-xs text-white"
                >
                  <option value="">Select uploaded template...</option>
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} (v{t.version} · {t.state})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#aaa]">
                  Filter Teams
                </label>
                <Input
                  placeholder="Search team name, code, or member roll no..."
                  value={portalSearch}
                  onChange={(e) => setPortalSearch(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {presentTeams
                .filter((team) => {
                  const q = portalSearch.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    team.teamName.toLowerCase().includes(q) ||
                    team.teamCode.toLowerCase().includes(q) ||
                    team.eligibleMembers.some(
                      (m) =>
                        m.name.toLowerCase().includes(q) ||
                        m.rollNo.toLowerCase().includes(q),
                    )
                  );
                })
                .map((team) => {
                  const isEnabled = portalConfig.enabledTeamCodes
                    .map((c) => c.toUpperCase())
                    .includes(team.teamCode.toUpperCase());
                  const busy = savingPortalCode === team.teamCode;
                  return (
                    <div
                      key={team.teamCode}
                      className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 transition ${
                        isEnabled
                          ? 'border-emerald-500/40 bg-emerald-500/5'
                          : 'border-[#222] bg-[#0b0b0b]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-sm font-semibold text-white">
                            {team.teamName}
                          </p>
                          <Badge variant={isEnabled ? 'success' : 'default'}>
                            {team.teamCode}
                          </Badge>
                        </div>
                        <p className="mt-0.5 text-[11px] text-[#888]">
                          {team.eligibleMembers.length} present member
                          {team.eligibleMembers.length === 1 ? '' : 's'}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant={isEnabled ? 'outline' : 'primary'}
                        disabled={busy}
                        onClick={async () => {
                          setSavingPortalCode(team.teamCode);
                          try {
                            const upper = team.teamCode.toUpperCase();
                            const currentSet = new Set(
                              portalConfig.enabledTeamCodes.map((c) => c.toUpperCase()),
                            );
                            if (isEnabled) currentSet.delete(upper);
                            else currentSet.add(upper);

                            const tplId =
                              portalConfig.templateId ||
                              selectedTemplateId ||
                              templates.find((t) => t.state === 'published')?.id ||
                              null;

                            const next = await saveCertificatePortalConfig({
                              ...portalConfig,
                              templateId: tplId,
                              enabledTeamCodes: Array.from(currentSet),
                            });
                            setPortalConfig(next);
                            toast({
                              title: isEnabled
                                ? `Disabled ${team.teamName}`
                                : `Certificate Enabled for ${team.teamName}`,
                              description: isEnabled
                                ? 'Removed from /certificates download access.'
                                : `Students in ${team.teamCode} can now download certificates at /certificates.`,
                              type: isEnabled ? 'info' : 'success',
                            });
                          } finally {
                            setSavingPortalCode(null);
                          }
                        }}
                      >
                        <Award className="h-3.5 w-3.5" />
                        {busy
                          ? 'Saving...'
                          : isEnabled
                            ? 'Generated ✓'
                            : 'Generate Certificate'}
                      </Button>
                    </div>
                  );
                })}
            </div>
          </CardContent>
        </Card>
      )}

      {tab === 'templates' && (
        <Card>
          <CardHeader>
            <CardTitle>Certificate Template Studio</CardTitle>
            <CardDescription>
              Upload a blank PNG, JPEG, or single-page PDF, configure normalized (0–1) field and
              QR coordinates, preview DRAFT PDF, and publish an immutable version.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <Input
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Category (e.g. participation)"
              />
              <Input
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
                placeholder="Template name"
              />
              <input
                type="file"
                accept="image/png,image/jpeg,application/pdf"
                onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                className="rounded-lg border border-[#333] bg-black px-3 py-1.5 text-xs text-[#ccc]"
              />
            </div>

            <div className="space-y-2">
              {previewUrl && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#aaa]">
                    Interactive Placement Preview (drag boxes to move, drag edges/corners to resize)
                  </p>
                  <div
                    ref={canvasRef}
                    className="relative w-full max-w-2xl overflow-hidden rounded-xl border border-[#333] bg-black select-none"
                  >
                    <img
                      src={previewUrl}
                      alt="Certificate template preview"
                      className="block w-full h-auto pointer-events-none"
                    />
                    {fields
                      .filter((f) => f.enabled !== false)
                      .map((f) => {
                      const isSelected = activeFieldId === f.id;
                      const startResize = (
                        e: React.PointerEvent<HTMLDivElement>,
                        dir: 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw',
                      ) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setActiveFieldId(f.id);
                        const container = canvasRef.current;
                        if (!container) return;
                        const rect = container.getBoundingClientRect();
                        const startX = e.clientX;
                        const startY = e.clientY;
                        const origX = f.x;
                        const origY = f.y;
                        const origW = f.width;
                        const origH = f.height;
                        const origFont = f.fontSize || 24;
                        const minW = 0.04;
                        const minH = 0.03;

                        const onMove = (ev: PointerEvent) => {
                          const dx = (ev.clientX - startX) / rect.width;
                          const dy = (ev.clientY - startY) / rect.height;

                          let nextX = origX;
                          let nextY = origY;
                          let nextW = origW;
                          let nextH = origH;

                          if (dir.includes('e')) {
                            nextW = Math.max(minW, Math.min(1 - origX, origW + dx));
                          }
                          if (dir.includes('s')) {
                            nextH = Math.max(minH, Math.min(1 - origY, origH + dy));
                          }
                          if (dir.includes('w')) {
                            const maxDx = origW - minW;
                            const clampedDx = Math.max(-origX, Math.min(maxDx, dx));
                            nextX = origX + clampedDx;
                            nextW = origW - clampedDx;
                          }
                          if (dir.includes('n')) {
                            const maxDy = origH - minH;
                            const clampedDy = Math.max(-origY, Math.min(maxDy, dy));
                            nextY = origY + clampedDy;
                            nextH = origH - clampedDy;
                          }

                          const patch: Partial<typeof f> = {
                            x: Number(nextX.toFixed(3)),
                            y: Number(nextY.toFixed(3)),
                            width: Number(nextW.toFixed(3)),
                            height: Number(nextH.toFixed(3)),
                          };

                          if (
                            (dir.includes('n') || dir.includes('s')) &&
                            f.id !== 'qr' &&
                            origH > 0
                          ) {
                            const scaledFont = Math.round(
                              Math.max(8, Math.min(72, origFont * (nextH / origH))),
                            );
                            patch.fontSize = scaledFont;
                          }

                          handleFieldChange(f.id, patch);
                        };
                        const onUp = () => {
                          window.removeEventListener('pointermove', onMove);
                          window.removeEventListener('pointerup', onUp);
                        };
                        window.addEventListener('pointermove', onMove);
                        window.addEventListener('pointerup', onUp);
                      };

                      const handles: {
                        dir: 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';
                        cls: string;
                      }[] = [
                        { dir: 'nw', cls: '-top-1 -left-1 h-2.5 w-2.5 cursor-nwse-resize' },
                        { dir: 'n', cls: '-top-1 left-1/2 -translate-x-1/2 h-2 w-4 cursor-ns-resize' },
                        { dir: 'ne', cls: '-top-1 -right-1 h-2.5 w-2.5 cursor-nesw-resize' },
                        { dir: 'e', cls: 'top-1/2 -right-1 -translate-y-1/2 h-4 w-2 cursor-ew-resize' },
                        { dir: 'se', cls: '-bottom-1 -right-1 h-2.5 w-2.5 cursor-nwse-resize' },
                        { dir: 's', cls: '-bottom-1 left-1/2 -translate-x-1/2 h-2 w-4 cursor-ns-resize' },
                        { dir: 'sw', cls: '-bottom-1 -left-1 h-2.5 w-2.5 cursor-nesw-resize' },
                        { dir: 'w', cls: 'top-1/2 -left-1 -translate-y-1/2 h-4 w-2 cursor-ew-resize' },
                      ];

                      return (
                        <div
                          key={f.id}
                          onPointerDown={(e) => {
                            e.preventDefault();
                            setActiveFieldId(f.id);
                            const container = canvasRef.current;
                            if (!container) return;
                            const rect = container.getBoundingClientRect();
                            const startX = e.clientX;
                            const startY = e.clientY;
                            const origX = f.x;
                            const origY = f.y;

                            const onMove = (ev: PointerEvent) => {
                              const dx = (ev.clientX - startX) / rect.width;
                              const dy = (ev.clientY - startY) / rect.height;
                              const nextX = Math.max(0, Math.min(1 - f.width, Number((origX + dx).toFixed(3))));
                              const nextY = Math.max(0, Math.min(1 - f.height, Number((origY + dy).toFixed(3))));
                              handleFieldChange(f.id, { x: nextX, y: nextY });
                            };
                            const onUp = () => {
                              window.removeEventListener('pointermove', onMove);
                              window.removeEventListener('pointerup', onUp);
                            };
                            window.addEventListener('pointermove', onMove);
                            window.addEventListener('pointerup', onUp);
                          }}
                          style={{
                            left: `${f.x * 100}%`,
                            top: `${f.y * 100}%`,
                            width: `${f.width * 100}%`,
                            height: `${f.height * 100}%`,
                          }}
                          className={`group absolute flex cursor-move items-center justify-center rounded border text-[10px] font-semibold transition-colors ${
                            isSelected
                              ? 'border-emerald-400 bg-emerald-500/25 text-white ring-1 ring-emerald-400/50'
                              : 'border-blue-400/70 bg-blue-500/15 text-blue-100 hover:bg-blue-500/25'
                          }`}
                        >
                          <span className="truncate px-1 pointer-events-none">
                            {f.label}
                            {f.id !== 'qr' ? ` (${f.fontSize}pt)` : ''}
                          </span>
                          {handles.map((h) => (
                            <div
                              key={h.dir}
                              onPointerDown={(e) => startResize(e, h.dir)}
                              className={`absolute rounded-xs border border-white bg-emerald-400 shadow-sm ${
                                isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-90'
                              } ${h.cls}`}
                            />
                          ))}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <p className="text-xs font-semibold text-[#aaa]">
                Normalized Field Placement (toggle fields on/off; x, y, width, height in 0..1)
              </p>
              <div className="space-y-2">
                {fields.map((f) => (
                  <div
                    key={f.id}
                    className={`grid items-center gap-2 rounded-lg border border-[#222] bg-[#0b0b0b] p-2.5 text-xs sm:grid-cols-8 ${
                      f.enabled === false ? 'opacity-50' : ''
                    }`}
                  >
                    <label className="flex items-center gap-2 font-semibold text-white cursor-pointer sm:col-span-2">
                      <input
                        type="checkbox"
                        checked={f.enabled !== false}
                        onChange={(e) => handleFieldChange(f.id, { enabled: e.target.checked })}
                        className="accent-emerald-500"
                      />
                      <span>{f.label}</span>
                    </label>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      max="1"
                      value={f.x}
                      onChange={(e) => handleFieldChange(f.id, { x: Number(e.target.value) })}
                      title="X (0..1)"
                    />
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      max="1"
                      value={f.y}
                      onChange={(e) => handleFieldChange(f.id, { y: Number(e.target.value) })}
                      title="Y (0..1)"
                    />
                    <Input
                      type="number"
                      step="0.01"
                      min="0.04"
                      max="1"
                      value={f.width}
                      onChange={(e) => handleFieldChange(f.id, { width: Number(e.target.value) })}
                      title="Width (0..1)"
                    />
                    <Input
                      type="number"
                      step="0.01"
                      min="0.03"
                      max="1"
                      value={f.height}
                      onChange={(e) => handleFieldChange(f.id, { height: Number(e.target.value) })}
                      title="Height (0..1)"
                    />
                    <Input
                      type="number"
                      min="8"
                      max="72"
                      value={f.fontSize}
                      onChange={(e) => handleFieldChange(f.id, { fontSize: Number(e.target.value) })}
                      title="Font size"
                    />
                    <Input
                      value={f.color}
                      onChange={(e) => handleFieldChange(f.id, { color: e.target.value })}
                      title="Hex color"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => void handlePreviewSamplePdf()}>
                <Eye className="h-4 w-4" /> Sample Preview (PDF)
              </Button>
              <Button onClick={() => void handlePublishTemplate()} disabled={publishingTemplate}>
                <FileCheck className="h-4 w-4" />
                {publishingTemplate ? 'Publishing...' : 'Publish Template Version'}
              </Button>
            </div>

            {templates.length > 0 && (
              <div className="border-t border-[#222] pt-4">
                <p className="mb-2 text-xs font-semibold text-[#aaa]">Published Versions</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {templates.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[#222] px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-white">
                          {t.name} (v{t.version})
                        </p>
                        <p className="text-[#888]">
                          {t.category} · {t.mime_type}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void handlePreviewSamplePdf(t)}
                        >
                          <Eye className="h-3 w-3" /> Sample
                        </Button>
                        <Badge variant={t.state === 'published' ? 'success' : 'default'}>
                          {t.state}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {tab === 'rules' && (
        <Card>
          <CardHeader>
            <CardTitle>Eligibility Rules &amp; Batch Release</CardTitle>
            <CardDescription>
              Configure attendance sessions and submission predicates. Enqueueing creates durable
              idempotent jobs for all eligible participants.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-semibold text-[#aaa]">Published Template</label>
                <select
                  value={selectedTemplateId}
                  onChange={(e) => setSelectedTemplateId(e.target.value)}
                  className="w-full rounded-lg border border-[#333] bg-black px-3 py-2 text-white"
                >
                  <option value="">Select template...</option>
                  {templates
                    .filter((t) => t.state === 'published')
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} (v{t.version})
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#aaa]">Category</label>
                <Input value={category} onChange={(e) => setCategory(e.target.value)} />
              </div>
            </div>

            <div>
              <p className="mb-2 font-semibold text-[#aaa]">Required Attendance Sessions</p>
              <div className="flex flex-wrap gap-2">
                {sessions.map((s) => {
                  const checked = requiredSessionIds.includes(s.id);
                  return (
                    <label
                      key={s.id}
                      className="flex items-center gap-2 rounded-lg border border-[#333] px-3 py-1.5 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setRequiredSessionIds((prev) =>
                            e.target.checked ? [...prev, s.id] : prev.filter((id) => id !== s.id),
                          )
                        }
                      />
                      <span>{s.name}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={requireTeamFormed}
                  onChange={(e) => setRequireTeamFormed(e.target.checked)}
                />
                Require Formed Team
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={requireSubmission}
                  onChange={(e) => setRequireSubmission(e.target.checked)}
                />
                Require Team Submission
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={requireGithubUrl}
                  onChange={(e) => setRequireGithubUrl(e.target.checked)}
                />
                Require GitHub URL
              </label>
            </div>

            <div className="flex flex-wrap gap-4 border-t border-[#222] pt-3">
              <label className="flex items-center gap-2 font-semibold text-emerald-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isReleased}
                  onChange={(e) => setIsReleased(e.target.checked)}
                />
                Release Certificates (enable issuance)
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={enqueueNow}
                  onChange={(e) => setEnqueueNow(e.target.checked)}
                />
                Enqueue Eligible Participants Now
              </label>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button onClick={() => void handlePublishRules()} disabled={publishingRules}>
                <CheckCircle2 className="h-4 w-4" />
                {publishingRules ? 'Evaluating & Enqueueing...' : 'Save Rules & Evaluate Eligibility'}
              </Button>
              {isReleased && (
                <Button
                  variant="outline"
                  onClick={() => void handleQuickUnpublish()}
                  disabled={unpublishingNow}
                  className="border-rose-500/40 text-rose-300 hover:bg-rose-500/10"
                >
                  <ShieldAlert className="h-4 w-4" />
                  {unpublishingNow ? 'Unpublishing...' : 'Unpublish Certificates'}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {tab === 'jobs' && (
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Durable Certificate Job Queue</CardTitle>
              <CardDescription>
                Background worker claims queued jobs via FOR UPDATE SKIP LOCKED with lease fencing
                and exponential backoff retries.
              </CardDescription>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                void certificatesApi.reconcileJobs().then((res) => {
                  if (res.ok) {
                    toast({
                      title: 'Reconciliation complete',
                      description: `${res.enqueuedCount ?? 0} new jobs enqueued`,
                      type: 'success',
                    });
                    void loadAll();
                  } else {
                    toast({ title: 'Reconcile failed', description: res.error, type: 'error' });
                  }
                })
              }
            >
              <RefreshCw className="h-3.5 w-3.5" /> Reconcile Eligible
            </Button>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#222] text-[#888]">
                    <th className="py-2 pr-3">Public ID</th>
                    <th className="py-2 pr-3">Recipient</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 pr-3">Attempts</th>
                    <th className="py-2 pr-3">Error</th>
                    <th className="py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1a1a1a]">
                  {jobs.map((j) => (
                    <tr key={j.id}>
                      <td className="py-2 pr-3 font-mono">
                        {String(j.snapshot_json?.publicId ?? '—')}
                      </td>
                      <td className="py-2 pr-3">{String(j.snapshot_json?.recipientName ?? '—')}</td>
                      <td className="py-2 pr-3">
                        <Badge
                          variant={
                            j.status === 'succeeded'
                              ? 'success'
                              : j.status === 'failed'
                                ? 'danger'
                                : 'warning'
                          }
                        >
                          {j.status}
                        </Badge>
                      </td>
                      <td className="py-2 pr-3">
                        {j.attempts}/{j.max_attempts}
                      </td>
                      <td className="py-2 pr-3 text-rose-300">{j.last_error ?? '—'}</td>
                      <td className="py-2 text-right space-x-2">
                        {j.status === 'succeeded' && (() => {
                          const matchedCert = certificates.find(
                            (c) =>
                              c.public_id === String(j.snapshot_json?.publicId ?? '') &&
                              Boolean(c.storage_key),
                          );
                          return matchedCert ? (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={previewLoadingId === matchedCert.id}
                              onClick={() => void handlePreviewIssuedCert(matchedCert)}
                            >
                              <Eye className="h-3 w-3" />{' '}
                              {previewLoadingId === matchedCert.id ? 'Loading...' : 'View Certificate'}
                            </Button>
                          ) : null;
                        })()}
                        {(j.status === 'failed' || j.status === 'cancelled') && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => void certificatesApi.retryJob(j.id).then(loadAll)}
                          >
                            <RotateCcw className="h-3 w-3" /> Retry
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {jobs.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-[#888]">
                        No certificate jobs queued yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {tab === 'credentials' && (
        <Card>
          <CardHeader>
            <CardTitle>Issued &amp; Revoked Credentials</CardTitle>
            <CardDescription>
              Revocations and reissuances are audited with mandatory reasons. Revoked IDs remain
              discoverable as revoked on the public verification page.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {certActionTarget && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 space-y-3 text-xs">
                <p className="font-semibold text-amber-200">
                  {certActionTarget.action === 'revoke' ? 'Revoke' : 'Revoke & Reissue'} Certificate{' '}
                  {certActionTarget.cert.public_id} ({certActionTarget.cert.snapshot_json.recipientName})
                </p>
                <div className="flex flex-wrap gap-2">
                  <Input
                    className="flex-1 min-w-[240px]"
                    placeholder="Mandatory reason..."
                    value={certActionReason}
                    onChange={(e) => setCertActionReason(e.target.value)}
                  />
                  <Button size="sm" onClick={() => void handleCertAction()}>
                    Confirm {certActionTarget.action}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setCertActionTarget(null)}>
                    Cancel
                  </Button>
                </div>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#222] text-[#888]">
                    <th className="py-2 pr-3">Certificate ID</th>
                    <th className="py-2 pr-3">Recipient</th>
                    <th className="py-2 pr-3">Rev</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1a1a1a]">
                  {certificates.map((c) => (
                    <tr key={c.id}>
                      <td className="py-2 pr-3 font-mono">{c.public_id}</td>
                      <td className="py-2 pr-3">{c.snapshot_json?.recipientName ?? '—'}</td>
                      <td className="py-2 pr-3">v{c.revision}</td>
                      <td className="py-2 pr-3">
                        <Badge variant={c.status === 'issued' ? 'success' : 'danger'}>
                          {c.status}
                        </Badge>
                      </td>
                      <td className="py-2 text-right space-x-2">
                        {c.status === 'issued' && (
                          <>
                            {c.storage_key && (
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={previewLoadingId === c.id}
                                onClick={() => void handlePreviewIssuedCert(c)}
                              >
                                <Eye className="h-3 w-3" />{' '}
                                {previewLoadingId === c.id ? 'Loading...' : 'View Certificate'}
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setCertActionTarget({ cert: c, action: 'revoke' })}
                            >
                              <ShieldAlert className="h-3 w-3" /> Revoke
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setCertActionTarget({ cert: c, action: 'reissue' })}
                            >
                              <RotateCcw className="h-3 w-3" /> Reissue
                            </Button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                  {certificates.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-[#888]">
                        No certificates issued yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {tab === 'verification' && verifyConfig && (
        <Card>
          <CardHeader>
            <CardTitle>Public Verification Page Settings (v{settingsVersion})</CardTitle>
            <CardDescription>
              Customize branding, labels, messages, and field visibility/order. Real status
              (VERIFIED / REVOKED) cannot be hidden or overridden.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                value={verifyConfig.issuerName}
                onChange={(e) => setVerifyConfig({ ...verifyConfig, issuerName: e.target.value })}
                placeholder="Top bar issuer name"
              />
              <Input
                value={verifyConfig.heading}
                onChange={(e) => setVerifyConfig({ ...verifyConfig, heading: e.target.value })}
                placeholder="Page heading"
              />
              <Input
                value={verifyConfig.validBadgeLabel}
                onChange={(e) =>
                  setVerifyConfig({ ...verifyConfig, validBadgeLabel: e.target.value })
                }
                placeholder="Valid badge label"
              />
              <Input
                value={verifyConfig.accentColor}
                onChange={(e) => setVerifyConfig({ ...verifyConfig, accentColor: e.target.value })}
                placeholder="Accent hex color"
              />
            </div>

            <Input
              value={verifyConfig.subtitle}
              onChange={(e) => setVerifyConfig({ ...verifyConfig, subtitle: e.target.value })}
              placeholder="Subtitle"
            />
            <Input
              value={verifyConfig.validMessage}
              onChange={(e) => setVerifyConfig({ ...verifyConfig, validMessage: e.target.value })}
              placeholder="Valid certificate message"
            />
            <Input
              value={verifyConfig.revokedMessage}
              onChange={(e) => setVerifyConfig({ ...verifyConfig, revokedMessage: e.target.value })}
              placeholder="Revoked message"
            />
            <Input
              value={verifyConfig.footerText}
              onChange={(e) => setVerifyConfig({ ...verifyConfig, footerText: e.target.value })}
              placeholder="Footer text"
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                value={verifyConfig.logoUrl ?? ''}
                onChange={(e) => setVerifyConfig({ ...verifyConfig, logoUrl: e.target.value })}
                placeholder="Logo HTTPS URL (optional)"
              />
              <Input
                value={verifyConfig.supportEmail ?? ''}
                onChange={(e) => setVerifyConfig({ ...verifyConfig, supportEmail: e.target.value })}
                placeholder="Support email (optional)"
              />
            </div>

            <div className="space-y-2 border-t border-[#222] pt-3">
              <p className="font-semibold text-[#aaa]">Public Fields &amp; Display Order</p>
              {verifyConfig.fields.map((field, idx) => (
                <div
                  key={field.key}
                  className="grid items-center gap-2 rounded-lg border border-[#222] p-2 sm:grid-cols-4"
                >
                  <span className="font-mono text-[#ccc]">{field.key}</span>
                  <Input
                    value={field.label}
                    onChange={(e) => {
                      const next = [...verifyConfig.fields];
                      next[idx] = { ...field, label: e.target.value };
                      setVerifyConfig({ ...verifyConfig, fields: next });
                    }}
                  />
                  <Input
                    type="number"
                    value={field.order}
                    onChange={(e) => {
                      const next = [...verifyConfig.fields];
                      next[idx] = { ...field, order: Number(e.target.value) };
                      setVerifyConfig({ ...verifyConfig, fields: next });
                    }}
                  />
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={field.visible}
                      onChange={(e) => {
                        const next = [...verifyConfig.fields];
                        next[idx] = { ...field, visible: e.target.checked };
                        setVerifyConfig({ ...verifyConfig, fields: next });
                      }}
                    />
                    Visible
                  </label>
                </div>
              ))}
            </div>

            <div className="flex gap-2">
              <Button onClick={() => void handleSaveVerificationSettings()}>
                Publish Verification Settings
              </Button>
              <Button
                variant="outline"
                onClick={() => window.open('/verify', '_blank', 'noopener,noreferrer')}
              >
                <Eye className="h-4 w-4" /> Open /verify
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {tab === 'feedback' && (
        <Card>
          <CardHeader>
            <CardTitle>Team Event Feedback ({feedbackRows.length})</CardTitle>
            <CardDescription>
              Short feedback submitted by teams before unlocking their certificates.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {feedbackRows.map((fb) => (
                <div
                  key={fb.id}
                  className="rounded-xl border border-[#222] bg-[#0b0b0b] p-4 space-y-2 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-white">
                        {fb.team_name || fb.participant_email}
                      </span>
                      {fb.team_code && (
                        <Badge variant="indigo">{fb.team_code}</Badge>
                      )}
                      <span className="text-[#888]">{fb.participant_email}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`h-3.5 w-3.5 ${
                            s <= fb.rating ? 'fill-amber-400 text-amber-400' : 'text-[#444]'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  <p className="text-[#ddd]">{fb.feedback_text}</p>
                </div>
              ))}
              {feedbackRows.length === 0 && (
                <p className="py-6 text-center text-xs text-[#888]">
                  No event feedback submitted yet.
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {previewCert && (
        <CertificatePreviewModal
          title={previewCert.title}
          subtitle={previewCert.subtitle}
          pdfUrl={previewCert.pdfUrl}
          publicId={previewCert.publicId}
          onClose={() => setPreviewCert(null)}
        />
      )}
    </div>
  );
}
