import {
  AlertCircle,
  Award,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Save,
  Sliders,
  Trophy,
  Unlock,
  Upload,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { certSupabase } from '../../lib/certSupabase';
import {
  DEFAULT_PORTAL_TEMPLATE_FIELDS,
  fetchTemplateBytes,
  getPortalState,
  getPublicTemplateUrl,
  saveEnabledTeamCodes,
  saveTemplateConfig,
  validatePortalTemplateFile,
  WINNER_CERTS_SETTINGS_ID,
  type CertPortalSettingsRow,
  type CertTemplateRow,
} from '../../services/certPortalService';
import {
  fetchWinnersPortalState,
  saveWinnerCredentials,
  type WinnerPodiumEntry,
} from '../../services/winnersPortalService';
import { CertificatePreviewModal } from './CertificatePreviewModal';
import { renderCertificatePdf } from './pdfRenderer';
import type { TemplateField } from './types';

type SubTab = 'issue' | 'template';

export function AdminWinnerCertificatesPanel() {
  const [certSession, setCertSession] = useState<Session | null>(null);
  const [email, setEmail] = useState('admin@ptp2026.in');
  const [password, setPassword] = useState('');
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [subTab, setSubTab] = useState<SubTab>('issue');
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<CertPortalSettingsRow | null>(null);
  const [activeTemplate, setActiveTemplate] = useState<CertTemplateRow | null>(null);
  const [podium, setPodium] = useState<WinnerPodiumEntry[]>([]);

  // Winner Login Credentials editable state
  const [credDrafts, setCredDrafts] = useState<
    Record<string, { loginId: string; password: string }>
  >({});
  const [showPasswords, setShowPasswords] = useState<Record<string, boolean>>({});
  const [savingCreds, setSavingCreds] = useState(false);
  const [savingTeams, setSavingTeams] = useState(false);

  // Template studio state
  const [templateName, setTemplateName] = useState('Prompt to Product — Winner Certificate');
  const [issueDate, setIssueDate] = useState('Dec 24, 2026');
  const [eventName, setEventName] = useState('Prompt to Product');
  const [category, setCategory] = useState('Winner');
  const [fields, setFields] = useState<TemplateField[]>(DEFAULT_PORTAL_TEMPLATE_FIELDS);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [filePreviewUrl, setFilePreviewUrl] = useState<string | null>(null);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [activeFieldId, setActiveFieldId] = useState<string | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);

  const [samplePdfModal, setSamplePdfModal] = useState<{
    title: string;
    subtitle: string;
    pdfUrl: string;
  } | null>(null);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    certSupabase.auth.getSession().then(({ data }) => {
      setCertSession(data.session);
    });
    const {
      data: { subscription },
    } = certSupabase.auth.onAuthStateChange((_ev, s) => {
      setCertSession(s);
    });
    return () => subscription.unsubscribe();
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [bundle, winnersBundle] = await Promise.all([
        getPortalState(WINNER_CERTS_SETTINGS_ID),
        fetchWinnersPortalState(),
      ]);
      setSettings(bundle.settings);
      setActiveTemplate(bundle.activeTemplate);
      setIssueDate(bundle.settings.issue_date || 'Dec 24, 2026');
      setEventName(bundle.settings.event_name || 'Prompt to Product');
      setCategory(bundle.settings.category || 'Winner');
      if (bundle.activeTemplate) {
        setTemplateName(bundle.activeTemplate.name);
        if (
          Array.isArray(bundle.activeTemplate.layout_json) &&
          bundle.activeTemplate.layout_json.length > 0
        ) {
          setFields(bundle.activeTemplate.layout_json);
        }
      }
      if (winnersBundle?.podium) {
        setPodium(winnersBundle.podium);
        const initCreds: Record<string, { loginId: string; password: string }> = {};
        for (const p of winnersBundle.podium) {
          const teamLeadEmail =
            p.members.find((m) => m.role === 'Team Lead')?.email?.trim() || '';
          initCreds[p.teamCode] = {
            loginId: p.loginCredentials?.loginId || teamLeadEmail,
            password: p.loginCredentials?.password || '',
          };
        }
        setCredDrafts(initCreds);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll, certSession]);

  useEffect(() => {
    if (selectedFile && selectedFile.type !== 'application/pdf') {
      const url = URL.createObjectURL(selectedFile);
      setFilePreviewUrl(url);
      return () => URL.revokeObjectURL(url);
    }
    setFilePreviewUrl(null);
    return undefined;
  }, [selectedFile]);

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
    } else {
      setPassword('');
    }
  };

  const enabledCodes = useMemo(
    () => new Set((settings?.enabled_team_codes ?? []).map((c) => c.toUpperCase())),
    [settings],
  );

  const toggleWinnerTeamCert = async (teamCode: string) => {
    if (!certSession) {
      setBanner({
        type: 'err',
        text: 'Sign in to the Certificates/Winners Cloud bar first before issuing winner certificates.',
      });
      return;
    }
    if (!settings) return;
    setSavingTeams(true);
    setBanner(null);
    const upper = teamCode.toUpperCase();
    const next = new Set(enabledCodes);
    if (next.has(upper)) next.delete(upper);
    else next.add(upper);
    const nextArray = Array.from(next);
    try {
      await saveEnabledTeamCodes(nextArray, settings, WINNER_CERTS_SETTINGS_ID);
      setSettings({ ...settings, enabled_team_codes: nextArray });
      setBanner({
        type: 'ok',
        text: next.has(upper)
          ? `Issued winner certificates for ${upper} — visible now in their Winner login tab.`
          : `Revoked winner certificate release for ${upper}.`,
      });
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to update winner certificate status.',
      });
    } finally {
      setSavingTeams(false);
    }
  };

  const setAllWinnersIssued = async (enableAll: boolean) => {
    if (!certSession) {
      setBanner({
        type: 'err',
        text: 'Sign in to the Certificates/Winners Cloud bar first.',
      });
      return;
    }
    if (!settings) return;
    setSavingTeams(true);
    setBanner(null);
    const nextArray = enableAll ? podium.map((p) => p.teamCode.toUpperCase()) : [];
    try {
      await saveEnabledTeamCodes(nextArray, settings, WINNER_CERTS_SETTINGS_ID);
      setSettings({ ...settings, enabled_team_codes: nextArray });
      setBanner({
        type: 'ok',
        text: enableAll
          ? `Issued winner certificates for all ${podium.length} winning teams.`
          : 'Revoked winner certificate access for all winning teams.',
      });
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to update winner teams.',
      });
    } finally {
      setSavingTeams(false);
    }
  };

  const handleSaveCredentials = async () => {
    if (!certSession) {
      setBanner({
        type: 'err',
        text: 'Sign in to the Certificates/Winners Cloud bar first before saving winner credentials.',
      });
      return;
    }
    setSavingCreds(true);
    setBanner(null);
    const res = await saveWinnerCredentials(credDrafts);
    setSavingCreds(false);
    if (!res.ok) {
      setBanner({ type: 'err', text: res.error || 'Failed to save credentials.' });
      return;
    }
    await loadAll();
    setBanner({
      type: 'ok',
      text: 'Winner team login credentials saved and active immediately.',
    });
  };

  const copyTeamCreds = (p: WinnerPodiumEntry) => {
    const c = credDrafts[p.teamCode];
    if (!c) return;
    const text = `${p.badge} — ${p.teamName} (${p.teamCode})\nLogin ID: ${c.loginId}\nPassword: ${c.password}\nPortal: ${window.location.origin}/`;
    void navigator.clipboard.writeText(text);
    setBanner({ type: 'ok', text: `Copied winner login credentials for ${p.teamName}.` });
  };

  const updateField = (id: string, patch: Partial<TemplateField>) => {
    setFields((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  };

  const handleFieldPointerDown = (
    e: React.PointerEvent<HTMLElement>,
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
      if (mode.includes('e')) width = Math.max(minW, Math.min(1 - orig.x, orig.width + dx));
      if (mode.includes('s')) height = Math.max(minH, Math.min(1 - orig.y, orig.height + dy));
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
        text: 'Sign in to the Certificates/Winners Cloud bar first before saving the winner template.',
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
        settingsId: WINNER_CERTS_SETTINGS_ID,
      });
      setActiveTemplate(saved);
      setSelectedFile(null);
      await loadAll();
      setBanner({
        type: 'ok',
        text: 'Winner Certificate template & placement saved (separate from Participation template).',
      });
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save winner certificate template.',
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
        throw new Error('Upload a Winner Certificate template PNG/JPEG/PDF first to preview.');
      }

      const sampleId = 'PTP2026-WIN-7811-247Y1A6602';
      const pdfBytes = await renderCertificatePdf({
        templateBytes: bytes,
        mimeType,
        fields,
        values: {
          recipientName: 'Abhilash Reddy Yeruva',
          teamDisplay: 'HS-7811 — Vision-Quest',
          publicId: sampleId,
          issueDate: issueDate || 'Dec 24, 2026',
          eventName: eventName || 'Prompt to Product',
          category: `1st Place — ${category || 'Winner'}`,
        },
        verifyUrl: `${window.location.origin}/verify?id=${sampleId}`,
      });

      const blob = new Blob([pdfBytes.slice().buffer], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      setSamplePdfModal({
        title: `${templateName} — Winner Sample Preview`,
        subtitle: `Sample QR points to /verify?id=${sampleId}`,
        pdfUrl: url,
      });
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to preview winner certificate.',
      });
    }
  };

  const previewImageSrc =
    filePreviewUrl ||
    (activeTemplate && activeTemplate.mime_type !== 'application/pdf'
      ? getPublicTemplateUrl(activeTemplate.storage_path)
      : null);

  return (
    <div className="space-y-5">
      {/* Header & Auth Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-gradient-to-r from-amber-500/10 to-[#0d0d0d] p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300">
            <Trophy className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white">
              Winner Certificates &amp; Winner Login Credentials
            </h3>
            <p className="text-xs text-[#aaa]">
              Separate from Participation Certificates. Issued winner certificates appear ONLY in
              each winning team’s portal under the <strong>Winner</strong> tab with the exact same
              LinkedIn / Instagram / 20-word feedback rules.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('issue')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              subTab === 'issue'
                ? 'bg-amber-400 text-black'
                : 'border border-[#333] bg-[#141414] text-[#ccc] hover:text-white'
            }`}
          >
            <Award className="h-3.5 w-3.5" />
            Issue &amp; Credentials ({enabledCodes.size}/{podium.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('template')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              subTab === 'template'
                ? 'bg-amber-400 text-black'
                : 'border border-[#333] bg-[#141414] text-[#ccc] hover:text-white'
            }`}
          >
            <Sliders className="h-3.5 w-3.5" />
            Winner Template &amp; Placement
          </button>
        </div>
      </div>

      {!certSession ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4">
          <div className="flex items-center gap-2.5 text-xs text-amber-200">
            <Lock className="h-4 w-4 shrink-0 text-amber-400" />
            <span>
              Unlock <strong>Certificates/Winners Cloud</strong> (<code>admin@ptp2026.in</code>) to
              issue winner certificates, save winner template, or edit winner login passwords.
            </span>
          </div>
          <form onSubmit={handleCertLogin} className="flex flex-wrap items-center gap-2">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-8 rounded-lg border border-[#333] bg-black px-2.5 text-xs text-white"
            />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Cloud password"
              className="h-8 rounded-lg border border-[#333] bg-black px-2.5 text-xs text-white"
            />
            <button
              type="submit"
              disabled={signingIn}
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-amber-400 px-3 text-xs font-bold text-black hover:bg-amber-300 cursor-pointer"
            >
              <Unlock className="h-3.5 w-3.5" />
              {signingIn ? 'Unlocking...' : 'Unlock'}
            </button>
            {authError && <span className="text-xs text-rose-400">{authError}</span>}
          </form>
        </div>
      ) : null}

      {banner && (
        <div
          className={`flex items-center gap-2 rounded-lg border px-4 py-2.5 text-xs ${
            banner.type === 'ok'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
          }`}
        >
          {banner.type === 'ok' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-[#222] bg-[#0b0b0b] p-8 text-center text-xs text-[#888]">
          Loading Winner Certificates &amp; Credentials...
        </div>
      ) : subTab === 'issue' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#aaa]">
              {activeTemplate ? (
                <span className="text-emerald-300">
                  Active Winner Template: <strong>{activeTemplate.name}</strong>
                </span>
              ) : (
                <span className="text-amber-300">
                  No Winner Certificate template uploaded yet — switch to{' '}
                  <strong>Winner Template &amp; Placement</strong> to upload one.
                </span>
              )}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={savingTeams}
                onClick={() => void setAllWinnersIssued(true)}
                className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-black hover:bg-emerald-400 cursor-pointer"
              >
                Issue All ({podium.length})
              </button>
              <button
                type="button"
                disabled={savingTeams}
                onClick={() => void setAllWinnersIssued(false)}
                className="rounded-lg border border-[#333] bg-[#141414] px-3 py-1.5 text-xs font-semibold text-[#ccc] hover:text-white cursor-pointer"
              >
                Revoke All
              </button>
              <button
                type="button"
                disabled={savingCreds}
                onClick={() => void handleSaveCredentials()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3.5 py-1.5 text-xs font-bold text-black hover:bg-amber-300 cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" />
                {savingCreds ? 'Saving...' : 'Save Login Credentials'}
              </button>
            </div>
          </div>

          <div className="grid gap-4">
            {podium.map((p) => {
              const issued = enabledCodes.has(p.teamCode.toUpperCase());
              const draft = credDrafts[p.teamCode] ?? { loginId: '', password: '' };
              const showPw = Boolean(showPasswords[p.teamCode]);
              return (
                <div
                  key={p.teamCode}
                  className="rounded-xl border border-[#242424] bg-[#0b0b0b] p-4 sm:p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-[11px] font-bold text-black">
                          {p.badge}
                        </span>
                        <h4 className="text-base font-bold text-white">{p.teamName}</h4>
                        <span className="rounded border border-[#333] bg-black px-2 py-0.5 font-mono text-xs text-sky-300">
                          {p.teamCode}
                        </span>
                        <span className="font-mono text-xs text-[#999]">
                          Score: {p.score}/{p.maxScore}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#aaa]">{p.projectTitle}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <Users className="h-3.5 w-3.5 text-[#777]" />
                        {p.members.map((m) => (
                          <span
                            key={m.rollNo}
                            className="rounded bg-[#151515] px-2 py-0.5 text-[11px] text-[#ccc]"
                          >
                            {m.name} ({m.rollNo})
                          </span>
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={savingTeams}
                      onClick={() => void toggleWinnerTeamCert(p.teamCode)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold transition cursor-pointer ${
                        issued
                          ? 'border border-emerald-500/40 bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30'
                          : 'bg-amber-400 text-black hover:bg-amber-300'
                      }`}
                    >
                      <Award className="h-4 w-4" />
                      {issued ? 'Winner Certs Issued ✓' : 'Issue Winner Certs'}
                    </button>
                  </div>

                  {/* Winner Portal Login Credentials Box */}
                  <div className="mt-4 grid gap-3 rounded-lg border border-[#1f1f1f] bg-[#050505] p-3 sm:grid-cols-12 sm:items-end">
                    <div className="sm:col-span-5">
                      <label className="mb-1 flex items-center gap-1 text-[11px] font-medium text-[#999]">
                        <KeyRound className="h-3 w-3 text-amber-400" />
                        Team Lead Email / Login ID
                      </label>
                      <input
                        type="text"
                        value={draft.loginId}
                        onChange={(e) =>
                          setCredDrafts((prev) => ({
                            ...prev,
                            [p.teamCode]: { ...draft, loginId: e.target.value },
                          }))
                        }
                        className="w-full rounded-md border border-[#2a2a2a] bg-[#0d0d0d] px-2.5 py-1.5 font-mono text-xs text-white focus:border-amber-400 focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-5">
                      <label className="mb-1 block text-[11px] font-medium text-[#999]">
                        New Team Lead Password
                      </label>
                      <div className="flex items-center gap-1">
                        <input
                          type={showPw ? 'text' : 'password'}
                          value={draft.password}
                          onChange={(e) =>
                            setCredDrafts((prev) => ({
                              ...prev,
                              [p.teamCode]: { ...draft, password: e.target.value },
                            }))
                          }
                          className="w-full rounded-md border border-[#2a2a2a] bg-[#0d0d0d] px-2.5 py-1.5 font-mono text-xs text-white focus:border-amber-400 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setShowPasswords((prev) => ({ ...prev, [p.teamCode]: !showPw }))
                          }
                          className="rounded-md border border-[#2a2a2a] bg-[#111] p-1.5 text-[#aaa] hover:text-white cursor-pointer"
                          title={showPw ? 'Hide password' : 'Show password'}
                        >
                          {showPw ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    </div>
                    <div className="sm:col-span-2">
                      <button
                        type="button"
                        onClick={() => copyTeamCreds(p)}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-[#2d2d2d] bg-[#141414] px-2.5 py-1.5 text-xs font-medium text-[#ddd] hover:border-[#555] hover:text-white cursor-pointer"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        Copy
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Template Upload & Field Placement Studio for Winner Certificates */
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 rounded-xl border border-[#222] bg-[#0b0b0b] p-4 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-bold text-white">Winner Certificate Canvas</h4>
                <p className="text-[11px] text-[#888]">
                  Drag boxes with your mouse; resize corners/edges to fit your winner template.
                </p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#333] bg-[#141414] px-3 py-1.5 text-xs font-semibold text-white hover:border-[#666]">
                <Upload className="h-3.5 w-3.5 text-amber-400" />
                {selectedFile ? selectedFile.name : 'Upload Winner Template'}
                <input
                  type="file"
                  accept=".png,.jpg,.jpeg,.pdf"
                  className="hidden"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                />
              </label>
            </div>

            <div
              ref={canvasRef}
              onClick={() => setActiveFieldId(null)}
              className="relative aspect-[1.414/1] w-full overflow-hidden rounded-lg border border-[#2a2a2a] bg-[#050505] select-none"
            >
              {previewImageSrc ? (
                <img
                  src={previewImageSrc}
                  alt="Winner certificate template"
                  className="h-full w-full object-contain pointer-events-none"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-[#666]">
                  Upload a blank Winner Certificate PNG, JPEG, or 1-page PDF to position fields.
                </div>
              )}

              {fields
                .filter((f) => f.enabled)
                .map((f) => {
                  const isActive = activeFieldId === f.id;
                  return (
                    <div
                      key={f.id}
                      onPointerDown={(e) => handleFieldPointerDown(e, f, 'move')}
                      style={{
                        left: `${f.x * 100}%`,
                        top: `${f.y * 100}%`,
                        width: `${f.width * 100}%`,
                        height: `${f.height * 100}%`,
                      }}
                      className={`absolute flex cursor-move items-center justify-center rounded border text-[10px] font-semibold transition-colors ${
                        isActive
                          ? 'border-amber-400 bg-amber-400/20 text-amber-200 ring-1 ring-amber-400'
                          : 'border-sky-400/60 bg-sky-500/10 text-sky-200 hover:border-amber-400'
                      }`}
                    >
                      <span className="truncate px-1 pointer-events-none">{f.label}</span>
                      {(['nw', 'ne', 'sw', 'se'] as const).map((corner) => (
                        <span
                          key={corner}
                          onPointerDown={(e) => handleFieldPointerDown(e, f, corner)}
                          className={`absolute h-2 w-2 rounded-full bg-amber-400 ${
                            corner === 'nw'
                              ? '-left-1 -top-1 cursor-nwse-resize'
                              : corner === 'ne'
                                ? '-right-1 -top-1 cursor-nesw-resize'
                                : corner === 'sw'
                                  ? '-bottom-1 -left-1 cursor-nesw-resize'
                                  : '-bottom-1 -right-1 cursor-nwse-resize'
                          }`}
                        />
                      ))}
                    </div>
                  );
                })}
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => void handleSamplePreview()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#333] bg-[#141414] px-3.5 py-2 text-xs font-semibold text-white hover:border-[#666] cursor-pointer"
              >
                <Eye className="h-3.5 w-3.5" />
                Sample Preview PDF
              </button>
              <button
                type="button"
                disabled={savingTemplate}
                onClick={() => void handleSaveTemplate()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-black hover:bg-emerald-400 cursor-pointer"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {savingTemplate ? 'Saving...' : 'Save & Publish Winner Template'}
              </button>
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-[#222] bg-[#0b0b0b] p-4 lg:col-span-5">
            <h4 className="text-sm font-bold text-white">Winner Metadata &amp; Fields</h4>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] text-[#888]">Template Name</label>
                <input
                  type="text"
                  value={templateName}
                  onChange={(e) => setTemplateName(e.target.value)}
                  className="w-full rounded-md border border-[#2a2a2a] bg-black px-2.5 py-1.5 text-xs text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-[#888]">Event Name</label>
                <input
                  type="text"
                  value={eventName}
                  onChange={(e) => setEventName(e.target.value)}
                  className="w-full rounded-md border border-[#2a2a2a] bg-black px-2.5 py-1.5 text-xs text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-[#888]">Category Suffix</label>
                <input
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-md border border-[#2a2a2a] bg-black px-2.5 py-1.5 text-xs text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] text-[#888]">Issue Date</label>
                <input
                  type="text"
                  value={issueDate}
                  onChange={(e) => setIssueDate(e.target.value)}
                  className="w-full rounded-md border border-[#2a2a2a] bg-black px-2.5 py-1.5 text-xs text-white"
                />
              </div>
            </div>

            <div className="space-y-2 pt-2">
              {fields.map((f) => (
                <div
                  key={f.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#1f1f1f] bg-black p-2.5 text-xs"
                >
                  <label className="flex items-center gap-2 text-white cursor-pointer">
                    <input
                      type="checkbox"
                      checked={f.enabled}
                      onChange={(e) => updateField(f.id, { enabled: e.target.checked })}
                      className="accent-amber-400"
                    />
                    <span className="font-medium">{f.label}</span>
                  </label>
                  <div className="flex items-center gap-1.5">
                    {f.key !== 'qrCode' && (
                      <>
                        <input
                          type="number"
                          min={8}
                          max={72}
                          value={f.fontSize}
                          onChange={(e) =>
                            updateField(f.id, { fontSize: Number(e.target.value) || 14 })
                          }
                          className="w-12 rounded border border-[#2a2a2a] bg-[#0e0e0e] px-1.5 py-1 text-center font-mono text-[11px] text-white"
                        />
                        <select
                          value={f.align}
                          onChange={(e) =>
                            updateField(f.id, {
                              align: e.target.value as 'left' | 'center' | 'right',
                            })
                          }
                          className="rounded border border-[#2a2a2a] bg-[#0e0e0e] px-1.5 py-1 text-[11px] text-white"
                        >
                          <option value="left">Left</option>
                          <option value="center">Center</option>
                          <option value="right">Right</option>
                        </select>
                        <input
                          type="color"
                          value={f.color}
                          onChange={(e) => updateField(f.id, { color: e.target.value })}
                          className="h-6 w-7 cursor-pointer rounded border border-[#2a2a2a] bg-transparent"
                        />
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {samplePdfModal && (
        <CertificatePreviewModal
          title={samplePdfModal.title}
          subtitle={samplePdfModal.subtitle}
          pdfUrl={samplePdfModal.pdfUrl}
          publicId="PTP2026-WIN-7811-SAMPLE"
          onClose={() => {
            URL.revokeObjectURL(samplePdfModal.pdfUrl);
            setSamplePdfModal(null);
          }}
        />
      )}
    </div>
  );
}
