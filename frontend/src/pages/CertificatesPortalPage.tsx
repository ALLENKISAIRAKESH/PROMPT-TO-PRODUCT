import {
  AlertCircle,
  ArrowLeft,
  Award,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  Lock,
  MessageSquare,
  Search,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CertificatePreviewModal } from '../features/certificates/CertificatePreviewModal';
import { renderCertificatePdf } from '../features/certificates/pdfRenderer';
import {
  findEligibleTeamByCode,
  PRESENT_TEAMS_ROSTER,
  type EligibleParticipant,
  type EligibleTeam,
} from '../data/presentTeamsRoster';
import {
  DEFAULT_PORTAL_TEMPLATE_FIELDS,
  fetchTemplateBytes,
  getPortalState,
  getTeamExistingFeedback,
  INSTAGRAM_URL,
  LINKEDIN_URL,
  makePublicCredentialId,
  recordIssuedCredential,
  submitPortalFeedback,
  type PortalStateBundle,
} from '../services/certPortalService';

const SOCIAL_GATE_STORAGE_KEY = 'ptp_cert_social_gate_v1';
const TEAM_FEEDBACK_KEY_PREFIX = 'ptp_cert_team_feedback_v1_';
const TEAM_DONE_KEY_PREFIX = 'ptp_cert_done_v1_';

interface StoredSocialGate {
  visitedLinkedIn?: boolean;
  checkedLinkedIn?: boolean;
  visitedInstagram?: boolean;
  checkedInstagram?: boolean;
}

function readStoredSocialGate(): StoredSocialGate {
  try {
    const raw = window.localStorage.getItem(SOCIAL_GATE_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StoredSocialGate) : {};
  } catch {
    return {};
  }
}

function writeStoredSocialGate(next: StoredSocialGate): void {
  try {
    window.localStorage.setItem(SOCIAL_GATE_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

function sanitizeFilename(input: string): string {
  return input.replace(/[^a-z0-9_-]+/gi, '_').replace(/^_+|_+$/g, '');
}

export function CertificatesPortalPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get('team') || '';

  const [portalState, setPortalState] = useState<PortalStateBundle | null>(null);
  const [loadingState, setLoadingState] = useState(true);

  const [teamCodeInput, setTeamCodeInput] = useState(initialQuery);
  const [matchedTeam, setMatchedTeam] = useState<EligibleTeam | null>(() =>
    initialQuery ? findEligibleTeamByCode(initialQuery) : null,
  );
  const [lookupError, setLookupError] = useState<string | null>(null);

  const [visitedLinkedIn, setVisitedLinkedIn] = useState<boolean>(
    () => Boolean(readStoredSocialGate().visitedLinkedIn),
  );
  const [checkedLinkedIn, setCheckedLinkedIn] = useState<boolean>(
    () => Boolean(readStoredSocialGate().checkedLinkedIn),
  );
  const [visitedInstagram, setVisitedInstagram] = useState<boolean>(
    () => Boolean(readStoredSocialGate().visitedInstagram),
  );
  const [checkedInstagram, setCheckedInstagram] = useState<boolean>(
    () => Boolean(readStoredSocialGate().checkedInstagram),
  );
  const [feedbackText, setFeedbackText] = useState<string>(() => {
    if (!initialQuery) return '';
    const t = findEligibleTeamByCode(initialQuery);
    if (!t) return '';
    try {
      return window.localStorage.getItem(`${TEAM_FEEDBACK_KEY_PREFIX}${t.teamCode}`) || '';
    } catch {
      return '';
    }
  });
  const [gateCollapsed, setGateCollapsed] = useState<boolean>(() => {
    if (!initialQuery) return false;
    const t = findEligibleTeamByCode(initialQuery);
    if (!t) return false;
    try {
      const social = readStoredSocialGate();
      const socialDone = Boolean(
        social.visitedLinkedIn &&
          social.checkedLinkedIn &&
          social.visitedInstagram &&
          social.checkedInstagram,
      );
      const teamDone = window.localStorage.getItem(`${TEAM_DONE_KEY_PREFIX}${t.teamCode}`) === '1';
      return socialDone && teamDone;
    } catch {
      return false;
    }
  });

  const [busyRoll, setBusyRoll] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [previewModal, setPreviewModal] = useState<{
    title: string;
    subtitle: string;
    pdfUrl: string;
    publicId: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    getPortalState()
      .then((res) => {
        if (active) setPortalState(res);
      })
      .finally(() => {
        if (active) setLoadingState(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    writeStoredSocialGate({
      visitedLinkedIn,
      checkedLinkedIn,
      visitedInstagram,
      checkedInstagram,
    });
  }, [visitedLinkedIn, checkedLinkedIn, visitedInstagram, checkedInstagram]);

  useEffect(() => {
    if (!matchedTeam) return;
    try {
      window.localStorage.setItem(`${TEAM_FEEDBACK_KEY_PREFIX}${matchedTeam.teamCode}`, feedbackText);
    } catch {
      // ignore storage errors
    }
  }, [matchedTeam, feedbackText]);

  useEffect(() => {
    if (!matchedTeam) return;
    let active = true;
    const teamCode = matchedTeam.teamCode;
    let localFb = '';
    let localDone = false;
    try {
      localFb = window.localStorage.getItem(`${TEAM_FEEDBACK_KEY_PREFIX}${teamCode}`) || '';
      localDone = window.localStorage.getItem(`${TEAM_DONE_KEY_PREFIX}${teamCode}`) === '1';
    } catch {
      // ignore
    }
    if (localFb) {
      setFeedbackText(localFb);
    }

    const social = readStoredSocialGate();
    const socialDone = Boolean(
      social.visitedLinkedIn &&
        social.checkedLinkedIn &&
        social.visitedInstagram &&
        social.checkedInstagram,
    );

    if (socialDone && localDone && localFb.trim()) {
      setGateCollapsed(true);
    } else {
      setGateCollapsed(false);
      void getTeamExistingFeedback(teamCode).then((dbFb) => {
        if (!active || !dbFb) return;
        setFeedbackText((prev) => (prev.trim() ? prev : dbFb));
        try {
          window.localStorage.setItem(`${TEAM_FEEDBACK_KEY_PREFIX}${teamCode}`, dbFb);
          window.localStorage.setItem(`${TEAM_DONE_KEY_PREFIX}${teamCode}`, '1');
        } catch {
          // ignore
        }
        if (socialDone) {
          setGateCollapsed(true);
        }
      });
    }

    return () => {
      active = false;
    };
  }, [matchedTeam]);

  useEffect(() => {
    return () => {
      if (previewModal?.pdfUrl) {
        URL.revokeObjectURL(previewModal.pdfUrl);
      }
    };
  }, [previewModal]);

  const handleLookup = useCallback(
    (rawInput?: string) => {
      const value = (rawInput ?? teamCodeInput).trim();
      setLookupError(null);
      setActionError(null);
      setActionSuccess(null);

      if (!value) {
        setMatchedTeam(null);
        setLookupError('Please enter your Team Code (e.g. HS-9948 or 9948).');
        return;
      }

      let found = findEligibleTeamByCode(value);
      if (!found) {
        const lowerName = value.trim().toLowerCase();
        found =
          PRESENT_TEAMS_ROSTER.find(
            (team) => team.teamName.trim().toLowerCase() === lowerName,
          ) ?? null;
      }
      if (!found) {
        const upper = value.toUpperCase().replace(/\s+/g, '');
        found =
          PRESENT_TEAMS_ROSTER.find((team) =>
            team.members.some((m) => m.rollNo.toUpperCase() === upper),
          ) ?? null;
      }

      if (!found) {
        setMatchedTeam(null);
        setLookupError(
          'Admin has not issued certificates for this team yet. Please contact the coordinator (+91 9032908217).',
        );
        return;
      }

      setMatchedTeam(found);
      setSearchParams({ team: found.teamCode }, { replace: true });
    },
    [teamCodeInput, setSearchParams],
  );

  const settings = portalState?.settings;
  const activeTemplate = portalState?.activeTemplate ?? null;

  const isTeamEnabled = Boolean(
    matchedTeam &&
      settings &&
      settings.enabled_team_codes.includes(matchedTeam.teamCode.toUpperCase()),
  );

  const feedbackWordCount = feedbackText.trim() ? feedbackText.trim().split(/\s+/).length : 0;
  const feedbackValid = feedbackWordCount >= 1 && feedbackWordCount <= 20;

  const gateUnlocked =
    visitedLinkedIn &&
    checkedLinkedIn &&
    visitedInstagram &&
    checkedInstagram &&
    feedbackValid;

  const buildMemberCertificatePdf = async (
    team: EligibleTeam,
    member: EligibleParticipant,
  ): Promise<{ bytes: Uint8Array; publicId: string }> => {
    if (!activeTemplate) {
      throw new Error(
        'Certificate template has not been published by the admin yet. Please try again shortly.',
      );
    }

    const publicId = makePublicCredentialId(team.teamCode, member.rollNo);
    const eventName = settings?.event_name || 'Prompt to Product';
    const category = settings?.category || 'Participation';
    const issueDate = settings?.issue_date || 'Dec 16, 2026';

    const recorded = await recordIssuedCredential({
      publicId,
      rollNo: member.rollNo,
      recipientName: member.name,
      teamCode: team.teamCode,
      teamName: team.teamName,
      dept: member.dept,
      category,
      issueDate,
      eventName,
    });

    try {
      await submitPortalFeedback({
        teamCode: team.teamCode,
        teamName: team.teamName,
        rollNo: member.rollNo,
        participantName: member.name,
        feedbackText,
      });
    } catch {
      // Do not block certificate download if feedback table migration is still pending
    }

    try {
      window.localStorage.setItem(`${TEAM_DONE_KEY_PREFIX}${team.teamCode}`, '1');
      setGateCollapsed(true);
    } catch {
      // ignore storage errors
    }

    if (recorded?.status === 'revoked') {
      throw new Error(
        `This certificate (${publicId}) has been revoked by the organizers${recorded.revocation_reason ? `: ${recorded.revocation_reason}` : '.'}`,
      );
    }

    const templateBytes = await fetchTemplateBytes(activeTemplate);
    const fields =
      Array.isArray(activeTemplate.layout_json) && activeTemplate.layout_json.length > 0
        ? activeTemplate.layout_json
        : DEFAULT_PORTAL_TEMPLATE_FIELDS;

    const verifyUrl = `${window.location.origin}/verify?id=${encodeURIComponent(publicId)}`;

    const pdfBytes = await renderCertificatePdf({
      templateBytes,
      mimeType: activeTemplate.mime_type,
      fields,
      values: {
        recipientName: member.name,
        teamDisplay: `${team.teamName} (${team.teamCode})`,
        publicId,
        issueDate,
        eventName,
        category,
      },
      verifyUrl,
    });

    return { bytes: pdfBytes, publicId };
  };

  const handleDownloadMember = async (member: EligibleParticipant) => {
    if (!matchedTeam || !gateUnlocked || !isTeamEnabled) return;
    setBusyRoll(member.rollNo);
    setActionError(null);
    setActionSuccess(null);
    try {
      const { bytes, publicId } = await buildMemberCertificatePdf(matchedTeam, member);
      const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${sanitizeFilename(member.rollNo)}_${sanitizeFilename(member.name)}_Certificate.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      setActionSuccess(
        `Generated certificate for ${member.name} (${member.rollNo}) · Verification ID: ${publicId}`,
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to generate certificate PDF.');
    } finally {
      setBusyRoll(null);
    }
  };

  const handlePreviewMember = async (member: EligibleParticipant) => {
    if (!matchedTeam || !gateUnlocked || !isTeamEnabled) return;
    setBusyRoll(member.rollNo);
    setActionError(null);
    try {
      const { bytes, publicId } = await buildMemberCertificatePdf(matchedTeam, member);
      const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      setPreviewModal({
        title: `${member.name} — Certificate Preview`,
        subtitle: `${matchedTeam.teamName} (${matchedTeam.teamCode}) · ${member.rollNo} · ${publicId}`,
        pdfUrl: url,
        publicId,
      });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to preview certificate.');
    } finally {
      setBusyRoll(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#050505] text-white">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-black/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-[#b5b5b5] transition hover:border-white/25 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Home
            </Link>
            <div className="flex items-center gap-2">
              <Award className="h-4 w-4 text-[#34A853]" />
              <span className="text-sm font-semibold tracking-tight text-white">
                Prompt to Product · Certificates
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/verify"
              className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-[#d4d4d4] transition hover:border-white/25 hover:text-white"
            >
              Verify QR
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
        <div className="mb-8 rounded-2xl border border-white/10 bg-[#0d0d0d] p-6 sm:p-8">
          <p className="font-mono text-[11px] tracking-[0.2em] text-[#34A853] uppercase">
            Dec 16, 2026 · MLRITM Hyderabad
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Download Your Participation Certificate
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#9ca3af]">
            Enter your Team Code (e.g. <code className="text-white">HS-9948</code> or{' '}
            <code className="text-white">9948</code>). Certificates are issued exclusively to
            verified presentees with an embedded verification QR code.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleLookup();
            }}
            className="mt-6 flex flex-col gap-3 sm:flex-row"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6b7280]" />
              <input
                type="text"
                value={teamCodeInput}
                onChange={(e) => setTeamCodeInput(e.target.value)}
                placeholder="Enter Team Code (e.g. HS-9948) or Roll No"
                className="h-11 w-full rounded-xl border border-white/15 bg-[#141414] pr-4 pl-10 text-sm text-white placeholder-[#6b7280] focus:border-[#34A853] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-white px-6 text-sm font-semibold text-black transition hover:bg-[#e5e5e5]"
            >
              Find Team
            </button>
          </form>

          {lookupError && (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-sm text-red-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <span>{lookupError}</span>
            </div>
          )}

          {portalState?.schemaMissing ? (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <span>
                Certificate portal schema is not initialized yet. Ask an admin to run{' '}
                <code>backend/supabase/cert_portal_schema.sql</code> in the dedicated Supabase
                SQL editor.
              </span>
            </div>
          ) : portalState?.errorMessage ? (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-xs text-red-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <span>Database error: {portalState.errorMessage}</span>
            </div>
          ) : null}
        </div>

        {loadingState ? (
          <div className="rounded-2xl border border-white/10 bg-[#0d0d0d] p-8 text-center text-sm text-[#9ca3af]">
            Loading certificate release configuration...
          </div>
        ) : matchedTeam ? (
          <div className="space-y-6">
            <div className="rounded-2xl border border-white/10 bg-[#0d0d0d] p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="rounded-full border border-[#34A853]/30 bg-[#34A853]/15 px-3 py-0.5 font-mono text-xs font-semibold text-[#86efac]">
                      {matchedTeam.teamCode}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-xs text-[#d1d5db]">
                      <Users className="h-3 w-3" />
                      {matchedTeam.members.length} Eligible Presentee
                      {matchedTeam.members.length === 1 ? '' : 's'}
                    </span>
                  </div>
                  <h2 className="mt-2.5 text-xl font-bold text-white sm:text-2xl">
                    {matchedTeam.teamName}
                  </h2>
                </div>

                {isTeamEnabled ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#34A853]/40 bg-[#34A853]/15 px-3.5 py-1.5 text-xs font-semibold text-[#86efac]">
                    <CheckCircle2 className="h-4 w-4" />
                    Enabled for Download
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/15 px-3.5 py-1.5 text-xs font-semibold text-amber-200">
                    <Lock className="h-4 w-4" />
                    Awaiting Admin Release
                  </span>
                )}
              </div>

              {!isTeamEnabled && (
                <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-100">
                  Admin has not issued certificates for <strong>{matchedTeam.teamName}</strong> yet.
                  Please contact the coordinator (+91 9032908217).
                </div>
              )}

              {isTeamEnabled && !activeTemplate && (
                <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-100">
                  No certificate template is published yet. Please wait for the admin to upload the
                  certificate design in the Admin Panel.
                </div>
              )}
            </div>

            {isTeamEnabled && (
              gateCollapsed && gateUnlocked ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#34A853]/35 bg-[#34A853]/10 p-5">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#34A853]" />
                    <div>
                      <h3 className="text-sm font-semibold text-white">
                        Verification &amp; Event Feedback Completed
                      </h3>
                      <p className="mt-0.5 text-xs text-[#bbf7d0]">
                        LinkedIn &amp; Instagram follows verified and feedback submitted for{' '}
                        <strong>{matchedTeam.teamName}</strong>. Click{' '}
                        <strong>Generate Certificate</strong> below to download.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setGateCollapsed(false)}
                    className="cursor-pointer rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-[#d1d5db] hover:border-white/30 hover:text-white"
                  >
                    Edit Feedback
                  </button>
                </div>
              ) : (
              <div className="rounded-2xl border border-white/10 bg-[#0d0d0d] p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="flex items-center gap-2 text-base font-semibold text-white">
                      <ShieldCheck className="h-5 w-5 text-[#4285F4]" />
                      Mandatory Step: Visit &amp; Follow Our Official Pages
                    </h3>
                    <p className="mt-1 text-xs text-[#9ca3af]">
                      Open both links below, tick both checkboxes, and write short feedback (up to
                      20 words) to unlock <strong>Generate Certificate</strong>.
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      gateUnlocked
                        ? 'border border-[#34A853]/40 bg-[#34A853]/15 text-[#86efac]'
                        : 'border border-white/10 bg-white/5 text-[#9ca3af]'
                    }`}
                  >
                    {gateUnlocked ? 'Verified · Ready to Generate' : '3 Steps Required'}
                  </span>
                </div>

                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div
                    className={`flex flex-col justify-between rounded-xl border p-4 transition ${
                      visitedLinkedIn && checkedLinkedIn
                        ? 'border-[#34A853]/40 bg-[#34A853]/5'
                        : 'border-white/10 bg-[#141414]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-white">
                          <svg viewBox="0 0 24 24" className="h-4 w-4 fill-[#0A66C2]" aria-hidden="true">
                            <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
                          </svg>
                          1. TIIC MLRITM LinkedIn
                        </span>
                        {visitedLinkedIn && (
                          <span className="text-[11px] font-medium text-[#86efac]">Opened</span>
                        )}
                      </div>
                      <p className="mt-1.5 text-xs text-[#9ca3af]">
                        Visit and follow TIIC MLRITM on LinkedIn to unlock confirmation.
                      </p>
                      <a
                        href={LINKEDIN_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setVisitedLinkedIn(true)}
                        className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#0A66C2]/50 bg-[#0A66C2]/15 px-3 py-2 text-xs font-semibold text-[#93c5fd] transition hover:bg-[#0A66C2]/25"
                      >
                        Visit &amp; Follow LinkedIn
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>

                    <label
                      className={`mt-4 flex items-center gap-2.5 rounded-lg border px-3 py-2 text-xs transition ${
                        visitedLinkedIn
                          ? 'cursor-pointer border-white/15 bg-black/40 text-white hover:border-white/30'
                          : 'cursor-not-allowed border-white/5 bg-black/20 text-[#6b7280]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checkedLinkedIn}
                        disabled={!visitedLinkedIn}
                        onChange={(e) => setCheckedLinkedIn(e.target.checked)}
                        className="h-4 w-4 accent-[#34A853]"
                      />
                      <span>
                        {visitedLinkedIn
                          ? 'I have visited & followed on LinkedIn'
                          : 'Open LinkedIn link first to enable'}
                      </span>
                    </label>
                  </div>

                  <div
                    className={`flex flex-col justify-between rounded-xl border p-4 transition ${
                      visitedInstagram && checkedInstagram
                        ? 'border-[#34A853]/40 bg-[#34A853]/5'
                        : 'border-white/10 bg-[#141414]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-white">
                          <svg viewBox="0 0 24 24" className="h-4 w-4 fill-[#E4405F]" aria-hidden="true">
                            <path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2m-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6m9.65 1.5a1.25 1.25 0 0 1 1.25 1.25A1.25 1.25 0 0 1 17.25 8 1.25 1.25 0 0 1 16 6.75a1.25 1.25 0 0 1 1.25-1.25M12 7a5 5 0 0 1 5 5 5 5 0 0 1-5 5 5 5 0 0 1-5-5 5 5 0 0 1 5-5m0 2a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3z" />
                          </svg>
                          2. IIC MLRITM Instagram
                        </span>
                        {visitedInstagram && (
                          <span className="text-[11px] font-medium text-[#86efac]">Opened</span>
                        )}
                      </div>
                      <p className="mt-1.5 text-xs text-[#9ca3af]">
                        Visit and follow IIC MLRITM on Instagram to unlock confirmation.
                      </p>
                      <a
                        href={INSTAGRAM_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setVisitedInstagram(true)}
                        className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#E4405F]/50 bg-[#E4405F]/15 px-3 py-2 text-xs font-semibold text-[#fda4af] transition hover:bg-[#E4405F]/25"
                      >
                        Visit &amp; Follow Instagram
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>

                    <label
                      className={`mt-4 flex items-center gap-2.5 rounded-lg border px-3 py-2 text-xs transition ${
                        visitedInstagram
                          ? 'cursor-pointer border-white/15 bg-black/40 text-white hover:border-white/30'
                          : 'cursor-not-allowed border-white/5 bg-black/20 text-[#6b7280]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checkedInstagram}
                        disabled={!visitedInstagram}
                        onChange={(e) => setCheckedInstagram(e.target.checked)}
                        className="h-4 w-4 accent-[#34A853]"
                      />
                      <span>
                        {visitedInstagram
                          ? 'I have visited & followed on Instagram'
                          : 'Open Instagram link first to enable'}
                      </span>
                    </label>
                  </div>
                </div>

                {/* Step 3: Mandatory Event Feedback (max 20 words) */}
                <div
                  className={`mt-4 rounded-xl border p-4 transition ${
                    feedbackValid
                      ? 'border-[#34A853]/40 bg-[#34A853]/5'
                      : 'border-white/10 bg-[#141414]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-white">
                      <MessageSquare className="h-4 w-4 text-[#FBBC05]" />
                      3. Event Feedback (Mandatory · up to 20 words)
                    </span>
                    <span
                      className={`font-mono text-[11px] font-semibold ${
                        feedbackWordCount > 20
                          ? 'text-red-400'
                          : feedbackValid
                            ? 'text-[#86efac]'
                            : 'text-[#9ca3af]'
                      }`}
                    >
                      {feedbackWordCount} / 20 words
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#9ca3af]">
                    Share brief feedback about Prompt to Product 2026 (required, 1–20 words).
                  </p>
                  <textarea
                    rows={2}
                    required
                    value={feedbackText}
                    onChange={(e) => setFeedbackText(e.target.value)}
                    placeholder="Write your feedback here (up to 20 words)..."
                    className="mt-3 w-full rounded-lg border border-white/15 bg-black/50 p-3 text-xs text-white placeholder-[#6b7280] focus:border-[#34A853] focus:outline-none"
                  />
                  {feedbackWordCount > 20 && (
                    <p className="mt-1.5 text-xs text-red-400">
                      Please shorten your feedback to 20 words or fewer ({feedbackWordCount} words
                      currently).
                    </p>
                  )}
                </div>
              </div>
              )
            )}

            {actionError && (
              <div className="flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                <span>{actionError}</span>
              </div>
            )}
            {actionSuccess && (
              <div className="flex items-start gap-2.5 rounded-xl border border-[#34A853]/30 bg-[#34A853]/10 p-4 text-sm text-[#bbf7d0]">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#34A853]" />
                <span>{actionSuccess}</span>
              </div>
            )}

            <div className="rounded-2xl border border-white/10 bg-[#0d0d0d] p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-white">
                    Eligible Present Team Members
                  </h3>
                  <p className="text-xs text-[#9ca3af]">
                    Only present participants verified by attendance are eligible for certificates.
                  </p>
                </div>
              </div>

              <div className="divide-y divide-white/10">
                {matchedTeam.members.map((member) => {
                  const canGenerate = isTeamEnabled && gateUnlocked && Boolean(activeTemplate);
                  const isBusy = busyRoll === member.rollNo;
                  return (
                    <div
                      key={member.rollNo}
                      className="flex flex-col justify-between gap-4 py-4 first:pt-2 last:pb-1 sm:flex-row sm:items-center"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-white">{member.name}</span>
                          {member.isLeader && (
                            <span className="rounded border border-[#4285F4]/30 bg-[#4285F4]/15 px-2 py-0.5 text-[10px] font-medium text-[#93c5fd]">
                              Team Lead
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#9ca3af]">
                          <span className="font-mono text-[#d1d5db]">{member.rollNo}</span>
                          <span>·</span>
                          <span>{member.dept || 'Department'}</span>
                          <span>·</span>
                          <span className="text-[#86efac]">Attendance Verified</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={!canGenerate || isBusy}
                          onClick={() => handlePreviewMember(member)}
                          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 text-xs font-medium text-white transition hover:border-white/30 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Preview
                        </button>
                        <button
                          type="button"
                          disabled={!canGenerate || isBusy}
                          onClick={() => handleDownloadMember(member)}
                          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[#34A853] px-4 text-xs font-semibold text-black transition hover:bg-[#4ade80] disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Download className="h-3.5 w-3.5" />
                          {isBusy ? 'Generating...' : 'Generate Certificate'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : null}
      </main>

      {previewModal && (
        <CertificatePreviewModal
          title={previewModal.title}
          subtitle={previewModal.subtitle}
          pdfUrl={previewModal.pdfUrl}
          publicId={previewModal.publicId}
          onClose={() => {
            URL.revokeObjectURL(previewModal.pdfUrl);
            setPreviewModal(null);
          }}
        />
      )}
    </div>
  );
}
