import {
  AlertCircle,
  Award,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  Lock,
  LogOut,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  Sliders,
  Upload,
  Users,
} from 'lucide-react';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Session } from '@supabase/supabase-js';
import { PRESENT_TEAMS_ROSTER } from '../../data/presentTeamsRoster';
import { certSupabase } from '../../lib/certSupabase';
import {
  DEFAULT_PORTAL_TEMPLATE_FIELDS,
  fetchTemplateBytes,
  getPortalState,
  getPublicTemplateUrl,
  listIssuedCredentials,
  listPortalFeedback,
  saveEnabledTeamCodes,
  saveTemplateConfig,
  setCredentialStatus,
  validatePortalTemplateFile,
  type CertFeedbackRow,
  type CertIssuedCredentialRow,
  type CertPortalSettingsRow,
  type CertTemplateRow,
} from '../../services/certPortalService';
import { CertificatePreviewModal } from './CertificatePreviewModal';
import { renderCertificatePdf } from './pdfRenderer';
import type { FieldAlign, TemplateField } from './types';

type SubSection = 'teams' | 'template' | 'credentials' | 'feedback';

export function AdminCertificatesPortalPanel() {
  const [certSession, setCertSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [email, setEmail] = useState('admin@ptp2026.in');
  const [password, setPassword] = useState('');
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [subTab, setSubTab] = useState<SubSection>('teams');
  const [loading, setLoading] = useState(true);
  const [schemaMissing, setSchemaMissing] = useState(false);
  const [settings, setSettings] = useState<CertPortalSettingsRow | null>(null);
  const [activeTemplate, setActiveTemplate] = useState<CertTemplateRow | null>(null);
  const [credentials, setCredentials] = useState<CertIssuedCredentialRow[]>([]);
  const [feedbackRows, setFeedbackRows] = useState<CertFeedbackRow[]>([]);
  const [feedbackTableMissing, setFeedbackTableMissing] = useState(false);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [teamSearch, setTeamSearch] = useState('');
  const [savingTeams, setSavingTeams] = useState(false);
  const [expandedTeamCode, setExpandedTeamCode] = useState<string | null>(null);

  const [templateName, setTemplateName] = useState('Prompt to Product — Participation');
  const [eventName, setEventName] = useState('Prompt to Product');
  const [category, setCategory] = useState('Participation');
  const [issueDate, setIssueDate] = useState('Dec 16, 2026');
  const [fields, setFields] = useState<TemplateField[]>(DEFAULT_PORTAL_TEMPLATE_FIELDS);
  const [activeFieldId, setActiveFieldId] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const canvasRef = useRef<HTMLDivElement | null>(null);

  const [samplePdfModal, setSamplePdfModal] = useState<{
    title: string;
    subtitle: string;
    pdfUrl: string;
  } | null>(null);

  const [credSearch, setCredSearch] = useState('');
  const [feedbackSearch, setFeedbackSearch] = useState('');

  useEffect(() => {
    certSupabase.auth.getSession().then(({ data }) => {
      setCertSession(data.session);
      setAuthReady(true);
    });
    const {
      data: { subscription },
    } = certSupabase.auth.onAuthStateChange((_ev, nextSession) => {
      setCertSession(nextSession);
    });
    return () => subscription.unsubscribe();
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const state = await getPortalState();
      setSchemaMissing(state.schemaMissing);
      setSettings(state.settings);
      setActiveTemplate(state.activeTemplate);
      setEventName(state.settings.event_name || 'Prompt to Product');
      setCategory(state.settings.category || 'Participation');
      setIssueDate(state.settings.issue_date || 'Dec 16, 2026');
      if (state.activeTemplate) {
        setTemplateName(state.activeTemplate.name);
        if (
          Array.isArray(state.activeTemplate.layout_json) &&
          state.activeTemplate.layout_json.length > 0
        ) {
          setFields(state.activeTemplate.layout_json);
        }
      }
      if (!state.schemaMissing) {
        try {
          const rows = await listIssuedCredentials();
          setCredentials(rows);
        } catch {
          setCredentials([]);
        }
        try {
          const fb = await listPortalFeedback();
          setFeedbackRows(fb.rows);
          setFeedbackTableMissing(fb.tableMissing);
        } catch {
          setFeedbackRows([]);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [certSession, loadAll]);

  useEffect(() => {
    if (selectedFile && selectedFile.type !== 'application/pdf') {
      const url = URL.createObjectURL(selectedFile);
      setPreviewUrl(url);
      return () => URL.revokeObjectURL(url);
    }
    if (activeTemplate && activeTemplate.mime_type !== 'application/pdf') {
      setPreviewUrl(getPublicTemplateUrl(activeTemplate.storage_path));
      return;
    }
    setPreviewUrl(null);
  }, [selectedFile, activeTemplate]);

  useEffect(() => {
    return () => {
      if (samplePdfModal?.pdfUrl) {
        URL.revokeObjectURL(samplePdfModal.pdfUrl);
      }
    };
  }, [samplePdfModal]);

  const handleCertLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSigningIn(true);
    setAuthError(null);
    const { error } = await certSupabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setSigningIn(false);
    if (error) {
      setAuthError(error.message);
    }
  };

  const handleCertLogout = async () => {
    await certSupabase.auth.signOut();
    setCertSession(null);
  };

  const enabledCodes = useMemo(
    () => new Set((settings?.enabled_team_codes ?? []).map((c) => c.toUpperCase())),
    [settings],
  );

  const toggleTeam = async (teamCode: string) => {
    if (!certSession) {
      setBanner({
        type: 'err',
        text: 'Unlock the Certificates Portal Control bar above first before issuing teams.',
      });
      return;
    }
    if (!settings) return;
    setSavingTeams(true);
    setBanner(null);
    const upper = teamCode.toUpperCase();
    const next = new Set(enabledCodes);
    if (next.has(upper)) {
      next.delete(upper);
    } else {
      next.add(upper);
    }
    const nextArray = Array.from(next);
    try {
      await saveEnabledTeamCodes(nextArray, settings);
      setSettings({ ...settings, enabled_team_codes: nextArray });
      setBanner({
        type: 'ok',
        text: next.has(upper)
          ? `Enabled certificate generation for ${upper}.`
          : `Disabled certificate generation for ${upper}.`,
      });
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to update team permission.',
      });
    } finally {
      setSavingTeams(false);
    }
  };

  const setAllTeamsEnabled = async (enableAll: boolean) => {
    if (!certSession) {
      setBanner({
        type: 'err',
        text: 'Unlock the Certificates Portal Control bar above first before issuing teams.',
      });
      return;
    }
    if (!settings) return;
    setSavingTeams(true);
    setBanner(null);
    const nextArray = enableAll
      ? PRESENT_TEAMS_ROSTER.map((t) => t.teamCode.toUpperCase())
      : [];
    try {
      await saveEnabledTeamCodes(nextArray, settings);
      setSettings({ ...settings, enabled_team_codes: nextArray });
      setBanner({
        type: 'ok',
        text: enableAll
          ? `Enabled certificate generation for all ${PRESENT_TEAMS_ROSTER.length} present teams.`
          : 'Disabled certificate generation for all teams.',
      });
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to update teams.',
      });
    } finally {
      setSavingTeams(false);
    }
  };

  const filteredTeams = useMemo(() => {
    const q = teamSearch.trim().toLowerCase();
    if (!q) return PRESENT_TEAMS_ROSTER;
    return PRESENT_TEAMS_ROSTER.filter(
      (t) =>
        t.teamName.toLowerCase().includes(q) ||
        t.teamCode.toLowerCase().includes(q) ||
        t.members.some(
          (m) => m.name.toLowerCase().includes(q) || m.rollNo.toLowerCase().includes(q),
        ),
    );
  }, [teamSearch]);

  const updateField = (id: string, patch: Partial<TemplateField>) => {
    setFields((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  };

  const handleFieldPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    field: TemplateField,
    mode: 'move' | 'n' | 's' | 'e' | 'w' | 'nw' | 'ne' | 'sw' | 'se' = 'move',
  ) => {
    e.stopPropagation();
    e.preventDefault();
    setActiveFieldId(field.id);
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;

    const startX = e.clientX;
    const startY = e.clientY;
    const orig = {
      x: field.x,
      y: field.y,
      width: field.width,
      height: field.height,
      fontSize: field.fontSize || 24,
    };

    const onMove = (ev: PointerEvent) => {
      const dx = (ev.clientX - startX) / rect.width;
      const dy = (ev.clientY - startY) / rect.height;

      if (mode === 'move') {
        updateField(field.id, {
          x: Number(Math.max(0, Math.min(1 - orig.width, orig.x + dx)).toFixed(3)),
          y: Number(Math.max(0, Math.min(1 - orig.height, orig.y + dy)).toFixed(3)),
        });
        return;
      }

      let { x, y, width, height } = orig;
      const minW = 0.04;
      const minH = 0.025;

      if (mode.includes('e')) {
        width = Math.max(minW, Math.min(1 - orig.x, orig.width + dx));
      }
      if (mode.includes('s')) {
        height = Math.max(minH, Math.min(1 - orig.y, orig.height + dy));
      }
      if (mode.includes('w')) {
        const nextX = Math.max(0, Math.min(orig.x + orig.width - minW, orig.x + dx));
        width = orig.width + (orig.x - nextX);
        x = nextX;
      }
      if (mode.includes('n')) {
        const nextY = Math.max(0, Math.min(orig.y + orig.height - minH, orig.y + dy));
        height = orig.height + (orig.y - nextY);
        y = nextY;
      }

      const patch: Partial<TemplateField> = {
        x: Number(x.toFixed(3)),
        y: Number(y.toFixed(3)),
        width: Number(width.toFixed(3)),
        height: Number(height.toFixed(3)),
      };

      if ((mode.includes('n') || mode.includes('s')) && field.key !== 'qrCode' && orig.height > 0) {
        patch.fontSize = Math.round(
          Math.max(8, Math.min(72, orig.fontSize * (height / orig.height))),
        );
      }

      updateField(field.id, patch);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleSaveTemplate = async () => {
    if (!certSession) {
      setBanner({
        type: 'err',
        text: 'Unlock the Certificates Portal Control bar above first before saving templates.',
      });
      return;
    }
    setSavingTemplate(true);
    setBanner(null);
    try {
      const saved = await saveTemplateConfig({
        file: selectedFile,
        existingTemplateId: activeTemplate?.id ?? null,
        name: templateName,
        fields,
        issueDate,
        eventName,
        category,
        enabledTeamCodes: settings?.enabled_team_codes ?? [],
      });
      setActiveTemplate(saved);
      setSelectedFile(null);
      await loadAll();
      setBanner({ type: 'ok', text: 'Certificate template & placement saved and published.' });
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save template.',
      });
    } finally {
      setSavingTemplate(false);
    }
  };

  const handleSamplePreview = async () => {
    setBanner(null);
    try {
      let bytes: Uint8Array;
      let mimeType: 'image/png' | 'image/jpeg' | 'application/pdf';

      if (selectedFile) {
        const check = await validatePortalTemplateFile(selectedFile);
        if (!check.ok) throw new Error(check.error);
        bytes = check.bytes;
        mimeType = check.mimeType;
      } else if (activeTemplate) {
        bytes = await fetchTemplateBytes(activeTemplate);
        mimeType = activeTemplate.mime_type;
      } else {
        throw new Error('Upload a certificate template file first to preview.');
      }

      const sampleId = 'PTP2026-9948-247Y1A0501';
      const pdfBytes = await renderCertificatePdf({
        templateBytes: bytes,
        mimeType,
        fields,
        values: {
          recipientName: 'Allenki Sai Rakesh',
          teamDisplay: 'ZeroToOne (HS-9948)',
          publicId: sampleId,
          issueDate: issueDate || 'Dec 16, 2026',
          eventName: eventName || 'Prompt to Product',
          category: category || 'Participation',
        },
        verifyUrl: `${window.location.origin}/verify?id=${sampleId}`,
      });

      const blob = new Blob([pdfBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      setSamplePdfModal({
        title: `${templateName} — Sample Preview`,
        subtitle: `Sample QR points to /verify?id=${sampleId}`,
        pdfUrl: url,
      });
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to generate sample preview.',
      });
    }
  };

  const handleToggleCredStatus = async (row: CertIssuedCredentialRow) => {
    if (!certSession) {
      setBanner({
        type: 'err',
        text: 'Unlock the Certificates Portal Control bar above first before updating credentials.',
      });
      return;
    }
    setBanner(null);
    try {
      if (row.status === 'revoked') {
        await setCredentialStatus(row.id, 'issued');
        setBanner({ type: 'ok', text: `Restored ${row.public_id}.` });
      } else {
        const reason = window.prompt('Enter revocation reason (optional):', 'Issued in error');
        if (reason === null) return;
        await setCredentialStatus(row.id, 'revoked', reason);
        setBanner({ type: 'ok', text: `Revoked ${row.public_id}.` });
      }
      const next = await listIssuedCredentials();
      setCredentials(next);
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to update credential.',
      });
    }
  };

  const filteredCreds = useMemo(() => {
    const q = credSearch.trim().toLowerCase();
    if (!q) return credentials;
    return credentials.filter(
      (c) =>
        c.public_id.toLowerCase().includes(q) ||
        c.recipient_name.toLowerCase().includes(q) ||
        c.roll_no.toLowerCase().includes(q) ||
        c.team_name.toLowerCase().includes(q) ||
        c.team_code.toLowerCase().includes(q),
    );
  }, [credentials, credSearch]);

  const filteredFeedback = useMemo(() => {
    const q = feedbackSearch.trim().toLowerCase();
    if (!q) return feedbackRows;
    return feedbackRows.filter(
      (f) =>
        f.team_code.toLowerCase().includes(q) ||
        f.team_name.toLowerCase().includes(q) ||
        f.participant_name.toLowerCase().includes(q) ||
        f.roll_no.toLowerCase().includes(q) ||
        f.feedback_text.toLowerCase().includes(q),
    );
  }, [feedbackRows, feedbackSearch]);

  const handleDownloadFeedbackExcel = async () => {
    if (filteredFeedback.length === 0) return;
    const XLSX = await import('xlsx');
    const sheetRows = filteredFeedback.map((row, idx) => ({
      'S.No': idx + 1,
      'Team ID': row.team_code,
      'Team Name': row.team_name,
      'Roll No': row.roll_no,
      Participant: row.participant_name,
      Feedback: row.feedback_text,
      'Submitted At': new Date(row.created_at).toLocaleString(),
    }));
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(sheetRows);
    XLSX.utils.book_append_sheet(wb, ws, 'Feedback');
    XLSX.writeFile(wb, 'PTP_2026_Certificate_Feedback.xlsx');
  };

  const handleDownloadFeedbackPdf = async () => {
    if (filteredFeedback.length === 0) return;
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const boldFont = await doc.embedFont(StandardFonts.HelveticaBold);
    const pageW = 595.28;
    const pageH = 841.89;
    const margin = 36;
    let page = doc.addPage([pageW, pageH]);
    let y = pageH - 42;

    const drawHeader = () => {
      page.drawText('Prompt to Product 2026 - Participant Certificate Feedback', {
        x: margin,
        y,
        size: 13,
        font: boldFont,
        color: rgb(0.08, 0.1, 0.16),
      });
      y -= 16;
      page.drawText(`Total Feedback Entries: ${filteredFeedback.length}`, {
        x: margin,
        y,
        size: 9,
        font,
        color: rgb(0.35, 0.38, 0.44),
      });
      y -= 20;
    };

    drawHeader();

    for (let i = 0; i < filteredFeedback.length; i++) {
      const row = filteredFeedback[i];
      if (y < 76) {
        page = doc.addPage([pageW, pageH]);
        y = pageH - 42;
        drawHeader();
      }
      const headerLine = `${i + 1}. ${row.team_name} (${row.team_code}) - ${row.participant_name || row.roll_no}`;
      const cleanHeader = headerLine.replace(/[^\x20-\x7E]/g, ' ');
      const cleanFeedback = row.feedback_text.replace(/[^\x20-\x7E]/g, ' ');
      page.drawText(cleanHeader.slice(0, 92), {
        x: margin,
        y,
        size: 9.5,
        font: boldFont,
        color: rgb(0.1, 0.14, 0.2),
      });
      y -= 13;
      page.drawText(cleanFeedback.slice(0, 105), {
        x: margin + 12,
        y,
        size: 9,
        font,
        color: rgb(0.22, 0.25, 0.3),
      });
      y -= 18;
    }

    const bytes = await doc.save();
    const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'PTP_2026_Certificate_Feedback.pdf';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  if (!authReady) {
    return (
      <div className="rounded-xl border border-[#222] bg-[#0a0a0a] p-6 text-sm text-[#888]">
        Checking certificate portal session...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {!certSession && (
        <div className="rounded-xl border border-amber-500/30 bg-[#0a0a0a] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#222] pb-3.5">
            <div className="flex items-center gap-2.5">
              <Lock className="h-4 w-4 text-[#34A853]" />
              <div>
                <h2 className="text-sm font-bold text-white">
                  Unlock Certificate Admin Write Access
                </h2>
                <p className="text-xs text-[#9ca3af]">
                  View teams below anytime; unlock once to issue teams or upload templates to{' '}
                  <code>onkjjbwsjsvhjzuzfuik</code>.
                </p>
              </div>
            </div>
            <Link
              to="/certificates"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#34A853] px-3.5 py-1.5 text-xs font-semibold text-black hover:bg-[#4ade80]"
            >
              Open /certificates <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </div>
          <form onSubmit={handleCertLogin} className="mt-4 grid max-w-2xl gap-2.5 sm:grid-cols-3">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@ptp2026.in"
              className="h-9 rounded-lg border border-[#333] bg-[#141414] px-3 text-xs text-white focus:border-[#34A853] focus:outline-none"
            />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Certificate Admin Password"
              className="h-9 rounded-lg border border-[#333] bg-[#141414] px-3 text-xs text-white focus:border-[#34A853] focus:outline-none"
            />
            <button
              type="submit"
              disabled={signingIn}
              className="h-9 cursor-pointer rounded-lg bg-[#ededed] px-4 text-xs font-semibold text-black hover:bg-[#d4d4d4] disabled:opacity-50"
            >
              {signingIn ? 'Connecting...' : 'Unlock Portal Admin'}
            </button>
          </form>
          {authError && <p className="mt-2.5 text-xs text-red-400">{authError}</p>}
        </div>
      )}

      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#222] bg-[#0a0a0a] p-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('teams')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold ${
              subTab === 'teams'
                ? 'bg-[#ededed] text-black'
                : 'border border-[#333] bg-[#141414] text-[#d1d5db]'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            Teams &amp; Release ({enabledCodes.size}/{PRESENT_TEAMS_ROSTER.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('template')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold ${
              subTab === 'template'
                ? 'bg-[#ededed] text-black'
                : 'border border-[#333] bg-[#141414] text-[#d1d5db]'
            }`}
          >
            <Sliders className="h-3.5 w-3.5" />
            Template &amp; Placement
          </button>
          <button
            type="button"
            onClick={() => setSubTab('credentials')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold ${
              subTab === 'credentials'
                ? 'bg-[#ededed] text-black'
                : 'border border-[#333] bg-[#141414] text-[#d1d5db]'
            }`}
          >
            <FileCheck2 className="h-3.5 w-3.5" />
            QR Ledger ({credentials.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('feedback')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold ${
              subTab === 'feedback'
                ? 'bg-[#ededed] text-black'
                : 'border border-[#333] bg-[#141414] text-[#d1d5db]'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Feedback ({feedbackRows.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/certificates"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#34A853] px-3.5 text-xs font-semibold text-black hover:bg-[#4ade80]"
          >
            Generate Certificates (/certificates)
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
          <button
            type="button"
            onClick={() => void loadAll()}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#333] bg-[#141414] px-3 text-xs text-[#d1d5db] hover:text-white"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Sync
          </button>
          {certSession && (
            <button
              type="button"
              onClick={() => void handleCertLogout()}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#333] bg-[#141414] px-3 text-xs text-[#9ca3af] hover:text-red-300"
            >
              <LogOut className="h-3.5 w-3.5" />
              Lock
            </button>
          )}
        </div>
      </div>

      {schemaMissing && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-100">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <span>
            Run <code>backend/supabase/cert_portal_schema.sql</code> once in your dedicated Supabase
            SQL editor (`onkjjbwsjsvhjzuzfuik`), then click Sync.
          </span>
        </div>
      )}

      {banner && (
        <div
          className={`flex items-center gap-2 rounded-xl border p-3 text-xs ${
            banner.type === 'ok'
              ? 'border-[#34A853]/40 bg-[#34A853]/10 text-[#bbf7d0]'
              : 'border-red-500/40 bg-red-500/10 text-red-200'
          }`}
        >
          {banner.type === 'ok' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#34A853]" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-[#222] bg-[#0a0a0a] p-6 text-center text-xs text-[#888]">
          Loading portal configuration...
        </div>
      ) : subTab === 'teams' ? (
        <div className="space-y-3">
          <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#222] bg-[#0a0a0a] p-4 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#6b7280]" />
              <input
                type="text"
                value={teamSearch}
                onChange={(e) => setTeamSearch(e.target.value)}
                placeholder="Search present teams by name, code, student, or roll no..."
                className="h-9 w-full rounded-lg border border-[#333] bg-[#141414] pr-3 pl-9 text-xs text-white placeholder-[#6b7280] focus:border-[#34A853] focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={savingTeams}
                onClick={() => void setAllTeamsEnabled(true)}
                className="h-9 cursor-pointer rounded-lg bg-[#34A853] px-3.5 text-xs font-semibold text-black hover:bg-[#4ade80] disabled:opacity-50"
              >
                Issue All ({PRESENT_TEAMS_ROSTER.length})
              </button>
              <button
                type="button"
                disabled={savingTeams}
                onClick={() => void setAllTeamsEnabled(false)}
                className="h-9 cursor-pointer rounded-lg border border-[#333] bg-[#141414] px-3.5 text-xs text-[#d1d5db] disabled:opacity-50"
              >
                Disable All
              </button>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-[#222] bg-[#0a0a0a]">
            <div className="hidden grid-cols-[52px_1fr_140px_130px_220px] items-center gap-3 border-b border-[#222] bg-[#111] px-4 py-2.5 text-[11px] font-semibold tracking-wider text-[#9ca3af] uppercase md:grid">
              <span>#</span>
              <span>Team Name</span>
              <span>Team ID</span>
              <span>Presentees</span>
              <span className="text-right">Action</span>
            </div>
            <div className="divide-y divide-[#222]">
              {filteredTeams.map((team, idx) => {
                const isEnabled = enabledCodes.has(team.teamCode.toUpperCase());
                const isExpanded = expandedTeamCode === team.teamCode;
                return (
                  <div key={team.teamCode} className="px-4 py-3">
                    <div className="flex flex-col justify-between gap-2 md:grid md:grid-cols-[52px_1fr_140px_130px_220px] md:items-center md:gap-3">
                      <span className="hidden font-mono text-xs text-[#6b7280] md:inline">
                        {idx + 1}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-white">{team.teamName}</span>
                      </div>
                      <div>
                        <span className="inline-block rounded border border-[#4285F4]/30 bg-[#4285F4]/10 px-2 py-0.5 font-mono text-xs font-semibold text-[#93c5fd]">
                          {team.teamCode}
                        </span>
                      </div>
                      <div>
                        <button
                          type="button"
                          onClick={() => setExpandedTeamCode(isExpanded ? null : team.teamCode)}
                          className="cursor-pointer rounded-full border border-[#333] bg-[#141414] px-2.5 py-0.5 text-[11px] text-[#9ca3af] hover:text-white"
                        >
                          {team.members.length} eligible {isExpanded ? '▲' : '▼'}
                        </button>
                      </div>
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          to={`/certificates?team=${encodeURIComponent(team.teamCode)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#333] bg-[#141414] px-2.5 text-xs text-[#d1d5db] hover:text-white"
                        >
                          Link <ExternalLink className="h-3 w-3" />
                        </Link>
                        <button
                          type="button"
                          disabled={savingTeams}
                          onClick={() => void toggleTeam(team.teamCode)}
                          className={`inline-flex h-8 min-w-[96px] cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold ${
                            isEnabled
                              ? 'border border-[#34A853]/50 bg-[#34A853]/20 text-[#86efac]'
                              : 'bg-[#2563eb] text-white hover:bg-[#3b82f6]'
                          }`}
                        >
                          <Award className="h-3.5 w-3.5" />
                          {isEnabled ? 'Issued ✓' : 'Issue'}
                        </button>
                      </div>
                    </div>
                    {isExpanded && (
                      <div className="mt-2.5 grid gap-1.5 rounded-lg border border-[#222] bg-[#141414] p-2.5 sm:grid-cols-2">
                        {team.members.map((m) => (
                          <div key={m.rollNo} className="flex justify-between text-xs">
                            <span className="text-white">{m.name}</span>
                            <span className="font-mono text-[#9ca3af]">
                              {m.rollNo} · {m.dept}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : subTab === 'template' ? (
        <div className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="space-y-4 rounded-xl border border-[#222] bg-[#0a0a0a] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-white">Portal Certificate Canvas</h3>
                <p className="text-xs text-[#9ca3af]">
                  Drag boxes with your mouse; click a box to resize corners/edges.
                </p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#333] bg-[#141414] px-3 py-1.5 text-xs font-semibold text-white hover:border-[#555]">
                <Upload className="h-3.5 w-3.5 text-[#34A853]" />
                {selectedFile ? selectedFile.name : 'Upload Template File'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,application/pdf"
                  className="hidden"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                />
              </label>
            </div>

            <div
              ref={canvasRef}
              onClick={(e) => {
                if (e.target === canvasRef.current) setActiveFieldId(null);
              }}
              className={`relative w-full overflow-hidden rounded-lg border border-[#333] bg-[#161616] select-none touch-none ${
                previewUrl ? '' : 'aspect-[842/595]'
              }`}
            >
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Portal template"
                  className="pointer-events-none block h-auto w-full"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center p-6 text-center text-xs text-[#888]">
                  Upload PNG/JPEG/PDF template to preview and place dynamic fields.
                </div>
              )}

              {fields
                .filter((f) => f.enabled)
                .map((field) => {
                  const isSelected = activeFieldId === field.id;
                  const sampleText =
                    field.key === 'recipientName'
                      ? 'Allenki Sai Rakesh'
                      : field.key === 'teamDisplay'
                        ? 'ZeroToOne (HS-9948)'
                        : field.key === 'publicId'
                          ? 'PTP2026-9948-247Y1A0501'
                          : field.key === 'issueDate'
                            ? issueDate || 'Dec 16, 2026'
                            : field.key === 'eventName'
                              ? eventName || 'Prompt to Product'
                              : field.key === 'category'
                                ? category || 'Participation'
                                : 'QR CODE';
                  return (
                    <div
                      key={field.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveFieldId(field.id);
                      }}
                      onPointerDown={(e) => handleFieldPointerDown(e, field, 'move')}
                      style={{
                        left: `${field.x * 100}%`,
                        top: `${field.y * 100}%`,
                        width: `${field.width * 100}%`,
                        height: `${field.height * 100}%`,
                      }}
                      className={`group absolute flex cursor-move items-center rounded-md border-2 px-1.5 transition-colors touch-none ${
                        field.align === 'left'
                          ? 'justify-start'
                          : field.align === 'right'
                            ? 'justify-end'
                            : 'justify-center'
                      } ${
                        isSelected
                          ? 'z-20 border-[#34A853] bg-[#34A853]/25 ring-2 ring-[#34A853]/50 shadow-lg'
                          : 'z-10 border-[#2563eb]/85 bg-black/45 hover:border-[#34A853]/80 hover:bg-black/60'
                      }`}
                    >
                      <span className="pointer-events-none truncate rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-semibold text-white shadow">
                        {field.key === 'qrCode'
                          ? 'Verification QR'
                          : `${sampleText} (${field.fontSize}pt)`}
                      </span>
                      {(
                        [
                          ['nw', '-top-1.5 -left-1.5 h-3 w-3 cursor-nwse-resize'],
                          ['ne', '-top-1.5 -right-1.5 h-3 w-3 cursor-nesw-resize'],
                          ['sw', '-bottom-1.5 -left-1.5 h-3 w-3 cursor-nesw-resize'],
                          ['se', '-bottom-1.5 -right-1.5 h-3 w-3 cursor-nwse-resize'],
                          ['n', '-top-1 left-1/2 -translate-x-1/2 h-2 w-5 cursor-ns-resize'],
                          ['s', '-bottom-1 left-1/2 -translate-x-1/2 h-2 w-5 cursor-ns-resize'],
                          ['w', 'top-1/2 -left-1 -translate-y-1/2 h-5 w-2 cursor-ew-resize'],
                          ['e', 'top-1/2 -right-1 -translate-y-1/2 h-5 w-2 cursor-ew-resize'],
                        ] as const
                      ).map(([dir, cls]) => (
                        <div
                          key={dir}
                          onPointerDown={(e) => handleFieldPointerDown(e, field, dir)}
                          className={`absolute rounded-xs border border-white bg-[#34A853] shadow transition-opacity ${
                            isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                          } ${cls}`}
                        />
                      ))}
                    </div>
                  );
                })}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleSamplePreview()}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#333] bg-[#141414] px-3.5 text-xs font-semibold text-white"
              >
                <Eye className="h-3.5 w-3.5 text-[#4285F4]" />
                Sample Preview PDF
              </button>
              <button
                type="button"
                disabled={savingTemplate}
                onClick={() => void handleSaveTemplate()}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[#34A853] px-4 text-xs font-semibold text-black hover:bg-[#4ade80] disabled:opacity-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {savingTemplate ? 'Saving...' : 'Save & Publish Template'}
              </button>
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-[#222] bg-[#0a0a0a] p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white">Metadata &amp; Fields</h3>
              <button
                type="button"
                onClick={() => setFields(DEFAULT_PORTAL_TEMPLATE_FIELDS)}
                className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#333] bg-[#141414] px-2 py-1 text-[11px] text-[#9ca3af] hover:text-white"
              >
                <RotateCcw className="h-3 w-3" />
                Reset Layout
              </button>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
                placeholder="Template Name"
                className="h-9 rounded-lg border border-[#333] bg-[#141414] px-2.5 text-xs text-white sm:col-span-2"
              />
              <input
                type="text"
                value={eventName}
                onChange={(e) => setEventName(e.target.value)}
                placeholder="Event Name"
                className="h-9 rounded-lg border border-[#333] bg-[#141414] px-2.5 text-xs text-white"
              />
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Category"
                className="h-9 rounded-lg border border-[#333] bg-[#141414] px-2.5 text-xs text-white"
              />
              <input
                type="text"
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                placeholder="Issue Date"
                className="h-9 rounded-lg border border-[#333] bg-[#141414] px-2.5 text-xs text-white sm:col-span-2"
              />
            </div>

            <div className="space-y-2 pt-1">
              {fields.map((field) => {
                const isSelected = activeFieldId === field.id;
                return (
                  <div
                    key={field.id}
                    onClick={() => setActiveFieldId(field.id)}
                    className={`space-y-2 rounded-lg border p-2.5 transition ${
                      isSelected
                        ? 'border-[#34A853]/60 bg-[#141414]'
                        : 'border-[#222] bg-[#111]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <label
                        className="flex cursor-pointer items-center gap-2 text-xs font-medium text-white"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          checked={field.enabled}
                          onChange={(e) => updateField(field.id, { enabled: e.target.checked })}
                          className="h-4 w-4 accent-[#34A853]"
                        />
                        {field.label}
                      </label>
                      {field.key !== 'qrCode' && (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={8}
                            max={72}
                            value={field.fontSize}
                            onChange={(e) =>
                              updateField(field.id, {
                                fontSize: Math.max(8, Math.min(72, Number(e.target.value) || 12)),
                              })
                            }
                            className="h-7 w-13 rounded border border-[#333] bg-black px-1.5 text-xs text-white"
                            title="Font size (pt)"
                          />
                          <select
                            value={field.align}
                            onChange={(e) =>
                              updateField(field.id, { align: e.target.value as FieldAlign })
                            }
                            className="h-7 rounded border border-[#333] bg-black px-1 text-xs text-white"
                          >
                            <option value="left">Left</option>
                            <option value="center">Center</option>
                            <option value="right">Right</option>
                          </select>
                          <input
                            type="color"
                            value={field.color}
                            onChange={(e) => updateField(field.id, { color: e.target.value })}
                            className="h-7 w-7 cursor-pointer rounded border border-[#333] bg-transparent"
                          />
                        </div>
                      )}
                    </div>

                    {(isSelected || field.enabled) && (
                      <div className="grid grid-cols-4 gap-1.5 pt-1 text-[10px] text-[#9ca3af]">
                        <label className="flex items-center gap-1">
                          X
                          <input
                            type="number"
                            step="0.005"
                            min="0"
                            max="0.98"
                            value={field.x}
                            onChange={(e) =>
                              updateField(field.id, {
                                x: Math.max(0, Math.min(0.98, Number(e.target.value) || 0)),
                              })
                            }
                            className="h-6 w-full rounded border border-[#333] bg-black px-1 font-mono text-[11px] text-white"
                          />
                        </label>
                        <label className="flex items-center gap-1">
                          Y
                          <input
                            type="number"
                            step="0.005"
                            min="0"
                            max="0.98"
                            value={field.y}
                            onChange={(e) =>
                              updateField(field.id, {
                                y: Math.max(0, Math.min(0.98, Number(e.target.value) || 0)),
                              })
                            }
                            className="h-6 w-full rounded border border-[#333] bg-black px-1 font-mono text-[11px] text-white"
                          />
                        </label>
                        <label className="flex items-center gap-1">
                          W
                          <input
                            type="number"
                            step="0.005"
                            min="0.04"
                            max="1"
                            value={field.width}
                            onChange={(e) =>
                              updateField(field.id, {
                                width: Math.max(0.04, Math.min(1, Number(e.target.value) || 0.1)),
                              })
                            }
                            className="h-6 w-full rounded border border-[#333] bg-black px-1 font-mono text-[11px] text-white"
                          />
                        </label>
                        <label className="flex items-center gap-1">
                          H
                          <input
                            type="number"
                            step="0.005"
                            min="0.025"
                            max="1"
                            value={field.height}
                            onChange={(e) =>
                              updateField(field.id, {
                                height: Math.max(0.025, Math.min(1, Number(e.target.value) || 0.05)),
                              })
                            }
                            className="h-6 w-full rounded border border-[#333] bg-black px-1 font-mono text-[11px] text-white"
                          />
                        </label>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : subTab === 'credentials' ? (
        <div className="space-y-3">
          <div className="rounded-xl border border-[#222] bg-[#0a0a0a] p-3.5">
            <input
              type="text"
              value={credSearch}
              onChange={(e) => setCredSearch(e.target.value)}
              placeholder="Search generated QR credentials..."
              className="h-9 w-full rounded-lg border border-[#333] bg-[#141414] px-3 text-xs text-white placeholder-[#6b7280]"
            />
          </div>
          {filteredCreds.length === 0 ? (
            <div className="rounded-xl border border-[#222] bg-[#0a0a0a] p-6 text-center text-xs text-[#888]">
              No portal certificates downloaded yet.
            </div>
          ) : (
            <div className="divide-y divide-[#222] rounded-xl border border-[#222] bg-[#0a0a0a]">
              {filteredCreds.map((row) => (
                <div
                  key={row.id}
                  className="flex flex-col justify-between gap-2 p-3.5 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-[#93c5fd]">
                        {row.public_id}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          row.status === 'revoked'
                            ? 'border border-amber-500/40 bg-amber-500/15 text-amber-200'
                            : 'border border-[#34A853]/40 bg-[#34A853]/15 text-[#86efac]'
                        }`}
                      >
                        {row.status}
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-semibold text-white">
                      {row.recipient_name} · {row.roll_no} · {row.team_name} ({row.team_code})
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      to={`/verify?id=${encodeURIComponent(row.public_id)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#333] bg-[#141414] px-2.5 text-xs text-white"
                    >
                      Verify <ExternalLink className="h-3 w-3" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => void handleToggleCredStatus(row)}
                      className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg px-2.5 text-xs ${
                        row.status === 'revoked'
                          ? 'border border-[#34A853]/40 bg-[#34A853]/15 text-[#86efac]'
                          : 'border border-red-500/40 bg-red-500/15 text-red-200'
                      }`}
                    >
                      {row.status === 'revoked' ? (
                        <>
                          <RotateCcw className="h-3 w-3" /> Restore
                        </>
                      ) : (
                        <>
                          <ShieldAlert className="h-3 w-3" /> Revoke
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {feedbackTableMissing && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-100">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <span>
                Run the updated <code>backend/supabase/cert_portal_schema.sql</code> in Supabase SQL
                Editor (<code>onkjjbwsjsvhjzuzfuik</code>) to create <code>cert_feedback</code> and
                enable saving feedback.
              </span>
            </div>
          )}

          <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#222] bg-[#0a0a0a] p-4 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#6b7280]" />
              <input
                type="text"
                value={feedbackSearch}
                onChange={(e) => setFeedbackSearch(e.target.value)}
                placeholder="Search feedback by Team ID, Team Name, Participant, Roll No, or comment..."
                className="h-9 w-full rounded-lg border border-[#333] bg-[#141414] pr-3 pl-9 text-xs text-white placeholder-[#6b7280] focus:border-[#34A853] focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={filteredFeedback.length === 0}
                onClick={() => void handleDownloadFeedbackExcel()}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[#34A853] px-3.5 text-xs font-semibold text-black hover:bg-[#4ade80] disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" />
                Download Feedback (.xlsx)
              </button>
              <button
                type="button"
                disabled={filteredFeedback.length === 0}
                onClick={() => void handleDownloadFeedbackPdf()}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[#2563eb] px-3.5 text-xs font-semibold text-white hover:bg-[#3b82f6] disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" />
                Download Feedback (.pdf)
              </button>
            </div>
          </div>

          {filteredFeedback.length === 0 ? (
            <div className="rounded-xl border border-[#222] bg-[#0a0a0a] p-6 text-center text-xs text-[#888]">
              No feedback submitted from /certificates yet.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-[#222] bg-[#0a0a0a]">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#222] bg-[#111] text-[11px] text-[#9ca3af] uppercase">
                  <tr>
                    <th className="px-4 py-2.5">#</th>
                    <th className="px-4 py-2.5">Team ID</th>
                    <th className="px-4 py-2.5">Team Name</th>
                    <th className="px-4 py-2.5">Participant / Roll</th>
                    <th className="px-4 py-2.5">Feedback</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#222]">
                  {filteredFeedback.map((row, idx) => (
                    <tr key={row.id} className="hover:bg-[#141414]">
                      <td className="px-4 py-3 font-mono text-[#6b7280]">{idx + 1}</td>
                      <td className="px-4 py-3 font-mono font-semibold text-[#93c5fd]">
                        {row.team_code}
                      </td>
                      <td className="px-4 py-3 font-semibold text-white">{row.team_name}</td>
                      <td className="px-4 py-3 text-[#d1d5db]">
                        {row.participant_name}
                        {row.roll_no ? ` (${row.roll_no})` : ''}
                      </td>
                      <td className="px-4 py-3 text-white">{row.feedback_text}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {samplePdfModal && (
        <CertificatePreviewModal
          title={samplePdfModal.title}
          subtitle={samplePdfModal.subtitle}
          pdfUrl={samplePdfModal.pdfUrl}
          onClose={() => {
            URL.revokeObjectURL(samplePdfModal.pdfUrl);
            setSamplePdfModal(null);
          }}
        />
      )}
    </div>
  );
}
