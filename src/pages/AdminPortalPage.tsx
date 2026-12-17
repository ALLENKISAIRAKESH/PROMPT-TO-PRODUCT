import {
  AlertCircle,
  ArrowLeft,
  Award,
  CheckCircle2,
  ExternalLink,
  Eye,
  FileCheck2,
  Lock,
  LogOut,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  Sliders,
  Upload,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { PRESENT_TEAMS_ROSTER } from '../data/presentTeamsRoster';
import { CertificatePreviewModal } from '../features/certificates/CertificatePreviewModal';
import { renderCertificatePdf } from '../features/certificates/pdfRenderer';
import type { FieldAlign, TemplateField } from '../features/certificates/types';
import {
  DEFAULT_TEMPLATE_FIELDS,
  fetchTemplateBytes,
  getPortalState,
  getPublicTemplateUrl,
  listIssuedCredentials,
  saveEnabledTeamCodes,
  saveTemplateConfig,
  setCredentialStatus,
  validateTemplateFile,
  type CertIssuedCredentialRow,
  type CertPortalSettingsRow,
  type CertTemplateRow,
} from '../services/certPortalService';

type AdminTab = 'teams' | 'template' | 'credentials';

export function AdminPortalPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);

  // Login form state
  const [email, setEmail] = useState('admin@ptp2026.in');
  const [password, setPassword] = useState('');
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Portal state
  const [tab, setTab] = useState<AdminTab>('teams');
  const [loading, setLoading] = useState(true);
  const [schemaMissing, setSchemaMissing] = useState(false);
  const [settings, setSettings] = useState<CertPortalSettingsRow | null>(null);
  const [activeTemplate, setActiveTemplate] = useState<CertTemplateRow | null>(null);
  const [credentials, setCredentials] = useState<CertIssuedCredentialRow[]>([]);

  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Teams tab state
  const [teamSearch, setTeamSearch] = useState('');
  const [savingTeams, setSavingTeams] = useState(false);
  const [expandedTeamCode, setExpandedTeamCode] = useState<string | null>(null);

  // Template studio state
  const [templateName, setTemplateName] = useState('Prompt to Product — Participation');
  const [eventName, setEventName] = useState('Prompt to Product');
  const [category, setCategory] = useState('Participation');
  const [issueDate, setIssueDate] = useState('Dec 16, 2026');
  const [fields, setFields] = useState<TemplateField[]>(DEFAULT_TEMPLATE_FIELDS);
  const [activeFieldId, setActiveFieldId] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const canvasRef = useRef<HTMLDivElement | null>(null);

  // Sample PDF preview modal
  const [samplePdfModal, setSamplePdfModal] = useState<{
    title: string;
    subtitle: string;
    pdfUrl: string;
  } | null>(null);

  // Credentials search
  const [credSearch, setCredSearch] = useState('');

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthReady(true);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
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
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (session) {
      void loadAll();
    }
  }, [session, loadAll]);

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

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSigningIn(true);
    setAuthError(null);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setSigningIn(false);
    if (error) {
      setAuthError(error.message);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setSession(null);
  };

  const enabledCodes = useMemo(
    () => new Set((settings?.enabled_team_codes ?? []).map((c) => c.toUpperCase())),
    [settings],
  );

  const toggleTeam = async (teamCode: string) => {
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

  // Drag / Resize Canvas Logic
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
    const orig = { x: field.x, y: field.y, width: field.width, height: field.height };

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
      const minW = 0.05;
      const minH = 0.03;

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

      updateField(field.id, {
        x: Number(x.toFixed(3)),
        y: Number(y.toFixed(3)),
        width: Number(width.toFixed(3)),
        height: Number(height.toFixed(3)),
      });
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleSaveTemplate = async () => {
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
        const check = await validateTemplateFile(selectedFile);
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
        draftWatermark: false,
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

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#050505] text-sm text-[#9ca3af]">
        Loading Admin Portal...
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#050505] px-4 text-white">
        <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#0d0d0d] p-7">
          <div className="flex items-center justify-between">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs text-[#9ca3af] hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Portal
            </Link>
            <span className="rounded-full border border-[#34A853]/30 bg-[#34A853]/10 px-2.5 py-0.5 text-[11px] text-[#86efac]">
              Standalone Supabase
            </span>
          </div>

          <div className="mt-5 flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5">
              <Lock className="h-5 w-5 text-[#34A853]" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white">Certificate Admin Login</h1>
              <p className="text-xs text-[#9ca3af]">
                Manage templates, team release toggles &amp; QR verification
              </p>
            </div>
          </div>

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#d1d5db]">
                Admin Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-10 w-full rounded-xl border border-white/15 bg-[#141414] px-3 text-sm text-white focus:border-[#34A853] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#d1d5db]">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter admin password"
                className="h-10 w-full rounded-xl border border-white/15 bg-[#141414] px-3 text-sm text-white focus:border-[#34A853] focus:outline-none"
              />
            </div>

            {authError && (
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={signingIn}
              className="h-10 w-full cursor-pointer rounded-xl bg-white text-sm font-semibold text-black transition hover:bg-[#e5e5e5] disabled:opacity-50"
            >
              {signingIn ? 'Signing in...' : 'Sign In to Admin Panel'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050505] text-white">
      {/* Admin Header */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-black/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-[#b5b5b5] hover:border-white/25 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Home
            </Link>
            <div>
              <h1 className="text-sm font-bold text-white sm:text-base">
                Certificate Admin Console
              </h1>
              <p className="text-[11px] text-[#9ca3af]">{session.user.email}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/certificates"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#34A853] px-3.5 py-1.5 text-xs font-semibold text-black transition hover:bg-[#4ade80]"
            >
              Generate Certificates Portal (/certificates)
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
            <button
              type="button"
              onClick={() => void loadAll()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-[#d1d5db] hover:border-white/25 hover:text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-[#d1d5db] hover:border-red-500/40 hover:text-red-300"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {schemaMissing && (
          <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-5 text-sm text-amber-100">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
              <div>
                <h2 className="font-semibold text-white">
                  Run Database Schema Once in Your New Supabase Project
                </h2>
                <p className="mt-1 text-xs text-amber-100/90">
                  Tables <code>cert_templates</code>, <code>cert_portal_settings</code>, and{' '}
                  <code>cert_issued_credentials</code> were not found yet. Open{' '}
                  <code>supabase_schema.sql</code> from the project root and run it in your
                  Supabase SQL Editor, then click Refresh.
                </p>
              </div>
            </div>
          </div>
        )}

        {banner && (
          <div
            className={`flex items-center gap-2.5 rounded-xl border p-3.5 text-sm ${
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

        {/* Top Summary Stats */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-[#0d0d0d] p-5">
            <p className="text-xs text-[#9ca3af]">Present Roster (Strict Union)</p>
            <p className="mt-1 text-2xl font-bold text-white">
              {PRESENT_TEAMS_ROSTER.length} Teams · 171 Students
            </p>
            <p className="mt-1 text-[11px] text-[#6b7280]">
              Final Present (153) ∪ Afternoon Presentees (165)
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#0d0d0d] p-5">
            <p className="text-xs text-[#9ca3af]">Teams Enabled for Download</p>
            <p className="mt-1 text-2xl font-bold text-[#86efac]">
              {enabledCodes.size} / {PRESENT_TEAMS_ROSTER.length}
            </p>
            <p className="mt-1 text-[11px] text-[#6b7280]">
              Only enabled teams unlock at /certificates
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#0d0d0d] p-5">
            <p className="text-xs text-[#9ca3af]">Certificate Template &amp; QR Ledger</p>
            <p className="mt-1 truncate text-base font-bold text-white">
              {activeTemplate ? activeTemplate.name : 'Not Uploaded Yet'}
            </p>
            <p className="mt-1 text-[11px] text-[#6b7280]">
              {credentials.length} QR credential{credentials.length === 1 ? '' : 's'} recorded
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
          <button
            type="button"
            onClick={() => setTab('teams')}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              tab === 'teams'
                ? 'bg-white text-black'
                : 'border border-white/10 bg-[#0d0d0d] text-[#d1d5db] hover:border-white/25'
            }`}
          >
            <Users className="h-4 w-4" />
            Teams &amp; Generate Certificate
          </button>
          <button
            type="button"
            onClick={() => setTab('template')}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              tab === 'template'
                ? 'bg-white text-black'
                : 'border border-white/10 bg-[#0d0d0d] text-[#d1d5db] hover:border-white/25'
            }`}
          >
            <Sliders className="h-4 w-4" />
            Template Studio &amp; Placement
          </button>
          <button
            type="button"
            onClick={() => setTab('credentials')}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              tab === 'credentials'
                ? 'bg-white text-black'
                : 'border border-white/10 bg-[#0d0d0d] text-[#d1d5db] hover:border-white/25'
            }`}
          >
            <FileCheck2 className="h-4 w-4" />
            Issued QR Credentials ({credentials.length})
          </button>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-white/10 bg-[#0d0d0d] p-8 text-center text-sm text-[#9ca3af]">
            Loading admin data...
          </div>
        ) : tab === 'teams' ? (
          <div className="space-y-4">
            <div className="flex flex-col justify-between gap-3 rounded-2xl border border-white/10 bg-[#0d0d0d] p-4 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6b7280]" />
                <input
                  type="text"
                  value={teamSearch}
                  onChange={(e) => setTeamSearch(e.target.value)}
                  placeholder="Search team name, HS code, student name, or roll number..."
                  className="h-10 w-full rounded-xl border border-white/15 bg-[#141414] pr-4 pl-10 text-sm text-white placeholder-[#6b7280] focus:border-[#34A853] focus:outline-none"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={savingTeams}
                  onClick={() => void setAllTeamsEnabled(true)}
                  className="h-10 cursor-pointer rounded-xl bg-[#34A853] px-4 text-xs font-semibold text-black transition hover:bg-[#4ade80] disabled:opacity-50"
                >
                  Generate All ({PRESENT_TEAMS_ROSTER.length})
                </button>
                <button
                  type="button"
                  disabled={savingTeams}
                  onClick={() => void setAllTeamsEnabled(false)}
                  className="h-10 cursor-pointer rounded-xl border border-white/15 bg-white/5 px-4 text-xs font-medium text-[#d1d5db] hover:border-white/30 disabled:opacity-50"
                >
                  Disable All
                </button>
              </div>
            </div>

            <div className="divide-y divide-white/10 rounded-2xl border border-white/10 bg-[#0d0d0d]">
              {filteredTeams.map((team) => {
                const isEnabled = enabledCodes.has(team.teamCode.toUpperCase());
                const isExpanded = expandedTeamCode === team.teamCode;
                return (
                  <div key={team.teamCode} className="p-4">
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-[#93c5fd]">
                            {team.teamCode}
                          </span>
                          <span className="text-sm font-bold text-white">{team.teamName}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedTeamCode(isExpanded ? null : team.teamCode)
                            }
                            className="cursor-pointer rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[11px] text-[#9ca3af] hover:text-white"
                          >
                            {team.members.length} eligible member
                            {team.members.length === 1 ? '' : 's'} {isExpanded ? '▲' : '▼'}
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/certificates?team=${encodeURIComponent(team.teamCode)}`}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 text-xs text-[#d1d5db] hover:border-white/25 hover:text-white"
                        >
                          Open Team Page
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                        <button
                          type="button"
                          disabled={savingTeams}
                          onClick={() => void toggleTeam(team.teamCode)}
                          className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-4 text-xs font-semibold transition disabled:opacity-50 ${
                            isEnabled
                              ? 'border border-[#34A853]/50 bg-[#34A853]/20 text-[#86efac] hover:bg-[#34A853]/30'
                              : 'bg-white text-black hover:bg-[#e5e5e5]'
                          }`}
                        >
                          <Award className="h-3.5 w-3.5" />
                          {isEnabled ? 'Enabled · Click to Disable' : 'Generate Certificate'}
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="mt-3 grid gap-2 rounded-xl border border-white/10 bg-[#141414] p-3 sm:grid-cols-2">
                        {team.members.map((m) => (
                          <div
                            key={m.rollNo}
                            className="flex items-center justify-between text-xs"
                          >
                            <span className="font-medium text-white">{m.name}</span>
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
        ) : tab === 'template' ? (
          <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
            {/* Left: Upload + Canvas Studio */}
            <div className="space-y-4 rounded-2xl border border-white/10 bg-[#0d0d0d] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-white">
                    Certificate Template &amp; Field Placement
                  </h2>
                  <p className="text-xs text-[#9ca3af]">
                    Upload your blank certificate PNG/JPG/PDF, then drag or resize boxes with your
                    mouse.
                  </p>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-white hover:border-white/30 hover:bg-white/10">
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

              {/* Interactive Canvas */}
              <div
                ref={canvasRef}
                onClick={() => setActiveFieldId(null)}
                className="relative aspect-[842/595] w-full overflow-hidden rounded-xl border border-white/15 bg-[#161616] select-none"
              >
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt="Certificate template preview"
                    className="h-full w-full object-fill pointer-events-none"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center text-xs text-[#9ca3af]">
                    {selectedFile?.type === 'application/pdf' ||
                    activeTemplate?.mime_type === 'application/pdf'
                      ? 'PDF template active (visual image overlay unavailable for PDFs — use Sample Preview PDF below to inspect alignment).'
                      : 'Upload a PNG or JPEG certificate design to inspect exact box alignment live.'}
                  </div>
                )}

                {fields
                  .filter((f) => f.enabled)
                  .map((field) => {
                    const isSelected = activeFieldId === field.id;
                    const sampleValue =
                      field.key === 'recipientName'
                        ? 'Allenki Sai Rakesh'
                        : field.key === 'teamDisplay'
                          ? 'ZeroToOne (HS-9948)'
                          : field.key === 'publicId'
                            ? 'PTP2026-9948-247Y1A0501'
                            : field.key === 'issueDate'
                              ? issueDate
                              : field.key === 'eventName'
                                ? eventName
                                : field.key === 'category'
                                  ? category
                                  : 'QR CODE';

                    return (
                      <div
                        key={field.id}
                        onPointerDown={(e) => handleFieldPointerDown(e, field, 'move')}
                        style={{
                          left: `${field.x * 100}%`,
                          top: `${field.y * 100}%`,
                          width: `${field.width * 100}%`,
                          height: `${field.height * 100}%`,
                        }}
                        className={`absolute flex cursor-move items-center justify-center rounded border px-1 text-[10px] font-semibold transition-colors ${
                          isSelected
                            ? 'border-[#34A853] bg-[#34A853]/25 text-white shadow'
                            : 'border-[#4285F4]/80 bg-[#4285F4]/15 text-white'
                        }`}
                      >
                        <span className="truncate drop-shadow">
                          {field.label}: {sampleValue}
                        </span>

                        {isSelected && (
                          <>
                            {(
                              [
                                ['nw', '-top-1 -left-1 cursor-nwse-resize'],
                                ['ne', '-top-1 -right-1 cursor-nesw-resize'],
                                ['sw', '-bottom-1 -left-1 cursor-nesw-resize'],
                                ['se', '-bottom-1 -right-1 cursor-nwse-resize'],
                                ['n', '-top-1 left-1/2 -translate-x-1/2 cursor-ns-resize'],
                                ['s', '-bottom-1 left-1/2 -translate-x-1/2 cursor-ns-resize'],
                                ['w', 'top-1/2 -left-1 -translate-y-1/2 cursor-ew-resize'],
                                ['e', 'top-1/2 -right-1 -translate-y-1/2 cursor-ew-resize'],
                              ] as const
                            ).map(([dir, cls]) => (
                              <div
                                key={dir}
                                onPointerDown={(e) => handleFieldPointerDown(e, field, dir)}
                                className={`absolute h-2.5 w-2.5 rounded-full border border-black bg-[#34A853] ${cls}`}
                              />
                            ))}
                          </>
                        )}
                      </div>
                    );
                  })}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => void handleSamplePreview()}
                  className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 text-xs font-semibold text-white hover:border-white/30 hover:bg-white/10"
                >
                  <Eye className="h-4 w-4 text-[#4285F4]" />
                  Preview Sample PDF with QR
                </button>
                <button
                  type="button"
                  disabled={savingTemplate}
                  onClick={() => void handleSaveTemplate()}
                  className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-[#34A853] px-5 text-xs font-semibold text-black hover:bg-[#4ade80] disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {savingTemplate ? 'Saving Template...' : 'Save & Publish Template'}
                </button>
              </div>
            </div>

            {/* Right: Metadata + Field Controls */}
            <div className="space-y-4 rounded-2xl border border-white/10 bg-[#0d0d0d] p-5">
              <h3 className="text-sm font-bold text-white">Certificate Metadata &amp; Fields</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] text-[#9ca3af]">Template Name</label>
                  <input
                    type="text"
                    value={templateName}
                    onChange={(e) => setTemplateName(e.target.value)}
                    className="h-9 w-full rounded-lg border border-white/15 bg-[#141414] px-3 text-xs text-white focus:border-[#34A853] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-[#9ca3af]">Event Name</label>
                  <input
                    type="text"
                    value={eventName}
                    onChange={(e) => setEventName(e.target.value)}
                    className="h-9 w-full rounded-lg border border-white/15 bg-[#141414] px-3 text-xs text-white focus:border-[#34A853] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-[#9ca3af]">Category</label>
                  <input
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="h-9 w-full rounded-lg border border-white/15 bg-[#141414] px-3 text-xs text-white focus:border-[#34A853] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] text-[#9ca3af]">Issue Date</label>
                  <input
                    type="text"
                    value={issueDate}
                    onChange={(e) => setIssueDate(e.target.value)}
                    className="h-9 w-full rounded-lg border border-white/15 bg-[#141414] px-3 text-xs text-white focus:border-[#34A853] focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-2.5 pt-2">
                {fields.map((field) => (
                  <div
                    key={field.id}
                    onClick={() => setActiveFieldId(field.id)}
                    className={`rounded-xl border p-3 transition ${
                      activeFieldId === field.id
                        ? 'border-[#34A853]/50 bg-[#141414]'
                        : 'border-white/10 bg-[#121212]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-white">
                        <input
                          type="checkbox"
                          checked={field.enabled}
                          onChange={(e) =>
                            updateField(field.id, { enabled: e.target.checked })
                          }
                          className="h-4 w-4 accent-[#34A853]"
                        />
                        {field.label}
                      </label>
                      {field.key !== 'qrCode' && (
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={8}
                            max={64}
                            value={field.fontSize}
                            onChange={(e) =>
                              updateField(field.id, {
                                fontSize: Math.max(8, Math.min(64, Number(e.target.value) || 12)),
                              })
                            }
                            className="h-7 w-14 rounded border border-white/15 bg-black px-1.5 text-xs text-white"
                            title="Font size"
                          />
                          <select
                            value={field.align}
                            onChange={(e) =>
                              updateField(field.id, { align: e.target.value as FieldAlign })
                            }
                            className="h-7 rounded border border-white/15 bg-black px-1.5 text-xs text-white"
                          >
                            <option value="left">Left</option>
                            <option value="center">Center</option>
                            <option value="right">Right</option>
                          </select>
                          <input
                            type="color"
                            value={field.color}
                            onChange={(e) => updateField(field.id, { color: e.target.value })}
                            className="h-7 w-7 cursor-pointer rounded border border-white/15 bg-transparent"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-2xl border border-white/10 bg-[#0d0d0d] p-4">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6b7280]" />
                <input
                  type="text"
                  value={credSearch}
                  onChange={(e) => setCredSearch(e.target.value)}
                  placeholder="Search issued certificate ID, name, roll no, or team..."
                  className="h-10 w-full rounded-xl border border-white/15 bg-[#141414] pr-4 pl-10 text-sm text-white placeholder-[#6b7280] focus:border-[#34A853] focus:outline-none"
                />
              </div>
            </div>

            {filteredCreds.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-[#0d0d0d] p-8 text-center text-sm text-[#9ca3af]">
                No certificates have been downloaded by participants yet.
              </div>
            ) : (
              <div className="divide-y divide-white/10 rounded-2xl border border-white/10 bg-[#0d0d0d]">
                {filteredCreds.map((row) => (
                  <div
                    key={row.id}
                    className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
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
                      <p className="mt-1 text-sm font-semibold text-white">
                        {row.recipient_name} · <span className="font-mono">{row.roll_no}</span>
                      </p>
                      <p className="text-xs text-[#9ca3af]">
                        {row.team_name} ({row.team_code}) · {row.dept}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <Link
                        to={`/verify?id=${encodeURIComponent(row.public_id)}`}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-3 text-xs text-white hover:border-white/30"
                      >
                        Verify Page
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => void handleToggleCredStatus(row)}
                        className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg px-3 text-xs font-medium ${
                          row.status === 'revoked'
                            ? 'border border-[#34A853]/40 bg-[#34A853]/15 text-[#86efac]'
                            : 'border border-red-500/40 bg-red-500/15 text-red-200'
                        }`}
                      >
                        {row.status === 'revoked' ? (
                          <>
                            <RotateCcw className="h-3 w-3" />
                            Restore
                          </>
                        ) : (
                          <>
                            <ShieldAlert className="h-3 w-3" />
                            Revoke
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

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
