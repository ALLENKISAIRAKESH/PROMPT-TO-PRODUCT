import {
  AlertCircle,
  Award,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  Lock,
  MessageSquare,
  ShieldCheck,
  Trophy,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { CertificatePreviewModal } from '../../features/certificates/CertificatePreviewModal';
import { renderCertificatePdf } from '../../features/certificates/pdfRenderer';
import {
  DEFAULT_PORTAL_TEMPLATE_FIELDS,
  fetchTemplateBytes,
  getPortalState,
  getTeamExistingFeedback,
  INSTAGRAM_URL,
  LINKEDIN_URL,
  makeWinnerCredentialId,
  recordIssuedCredential,
  submitPortalFeedback,
  WINNER_CERTS_SETTINGS_ID,
  type PortalStateBundle,
} from '../../services/certPortalService';
import type { WinnerMemberInfo, WinnerPodiumEntry } from '../../services/winnersPortalService';

const SOCIAL_GATE_STORAGE_KEY = 'ptp_cert_social_gate_v1';
const WINNER_FB_KEY_PREFIX = 'ptp_winner_cert_feedback_v1_';
const WINNER_DONE_KEY_PREFIX = 'ptp_winner_cert_done_v1_';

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

interface UserWinnerSectionProps {
  winnerEntry: WinnerPodiumEntry;
}

export function UserWinnerSection({ winnerEntry }: UserWinnerSectionProps) {
  const [portalState, setPortalState] = useState<PortalStateBundle | null>(null);
  const [loadingState, setLoadingState] = useState(true);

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
    try {
      return window.localStorage.getItem(`${WINNER_FB_KEY_PREFIX}${winnerEntry.teamCode}`) || '';
    } catch {
      return '';
    }
  });
  const [gateCollapsed, setGateCollapsed] = useState<boolean>(() => {
    try {
      const social = readStoredSocialGate();
      const socialDone = Boolean(
        social.visitedLinkedIn &&
          social.checkedLinkedIn &&
          social.visitedInstagram &&
          social.checkedInstagram,
      );
      const teamDone =
        window.localStorage.getItem(`${WINNER_DONE_KEY_PREFIX}${winnerEntry.teamCode}`) === '1';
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

  const feedbackTeamKey = `${winnerEntry.teamCode}-WINNER`;

  useEffect(() => {
    let active = true;
    getPortalState(WINNER_CERTS_SETTINGS_ID)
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
    try {
      window.localStorage.setItem(
        `${WINNER_FB_KEY_PREFIX}${winnerEntry.teamCode}`,
        feedbackText,
      );
    } catch {
      // ignore
    }
  }, [winnerEntry.teamCode, feedbackText]);

  useEffect(() => {
    let active = true;
    const social = readStoredSocialGate();
    const socialDone = Boolean(
      social.visitedLinkedIn &&
        social.checkedLinkedIn &&
        social.visitedInstagram &&
        social.checkedInstagram,
    );
    let localDone = false;
    let localFb = '';
    try {
      localDone =
        window.localStorage.getItem(`${WINNER_DONE_KEY_PREFIX}${winnerEntry.teamCode}`) === '1';
      localFb =
        window.localStorage.getItem(`${WINNER_FB_KEY_PREFIX}${winnerEntry.teamCode}`) || '';
    } catch {
      // ignore
    }

    if (socialDone && localDone && localFb.trim()) {
      setGateCollapsed(true);
    } else {
      void getTeamExistingFeedback(feedbackTeamKey).then((dbFb) => {
        if (!active || !dbFb) return;
        setFeedbackText((prev) => (prev.trim() ? prev : dbFb));
        try {
          window.localStorage.setItem(`${WINNER_FB_KEY_PREFIX}${winnerEntry.teamCode}`, dbFb);
          window.localStorage.setItem(`${WINNER_DONE_KEY_PREFIX}${winnerEntry.teamCode}`, '1');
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
  }, [winnerEntry.teamCode, feedbackTeamKey]);

  useEffect(() => {
    return () => {
      if (previewModal?.pdfUrl) {
        URL.revokeObjectURL(previewModal.pdfUrl);
      }
    };
  }, [previewModal]);

  const settings = portalState?.settings;
  const activeTemplate = portalState?.activeTemplate ?? null;
  const isWinnerCertIssued = Boolean(
    settings && settings.enabled_team_codes.includes(winnerEntry.teamCode.toUpperCase()),
  );

  const feedbackWordCount = feedbackText.trim() ? feedbackText.trim().split(/\s+/).length : 0;
  const feedbackValid = feedbackWordCount >= 1 && feedbackWordCount <= 20;

  const gateUnlocked =
    visitedLinkedIn &&
    checkedLinkedIn &&
    visitedInstagram &&
    checkedInstagram &&
    feedbackValid;

  const buildWinnerCertPdf = async (
    member: WinnerMemberInfo,
  ): Promise<{ bytes: Uint8Array; publicId: string }> => {
    if (!activeTemplate) {
      throw new Error(
        'Winner certificate template has not been published by the admin yet. Please try again shortly.',
      );
    }
    const publicId = makeWinnerCredentialId(winnerEntry.teamCode, member.rollNo);
    const eventName = settings?.event_name || 'Prompt to Product';
    const category = `${winnerEntry.badge} — ${settings?.category || 'Winner'}`;
    const issueDate = settings?.issue_date || 'Dec 24, 2026';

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
        teamDisplay: `${winnerEntry.teamCode} — ${winnerEntry.teamName}`,
        publicId,
        issueDate,
        eventName,
        category,
      },
      verifyUrl,
    });

    await recordIssuedCredential({
      publicId,
      rollNo: member.rollNo,
      recipientName: member.name,
      teamCode: winnerEntry.teamCode,
      teamName: winnerEntry.teamName,
      dept: member.branch,
      category,
      issueDate,
      eventName,
    });

    return { bytes: pdfBytes, publicId };
  };

  const persistVerification = async (member: WinnerMemberInfo) => {
    if (feedbackText.trim()) {
      await submitPortalFeedback({
        teamCode: feedbackTeamKey,
        teamName: winnerEntry.teamName,
        rollNo: member.rollNo,
        participantName: member.name,
        feedbackText: feedbackText.trim(),
      });
    }
    try {
      window.localStorage.setItem(`${WINNER_DONE_KEY_PREFIX}${winnerEntry.teamCode}`, '1');
    } catch {
      // ignore
    }
    setGateCollapsed(true);
  };

  const handleDownload = async (member: WinnerMemberInfo) => {
    if (!gateUnlocked || !isWinnerCertIssued) return;
    setBusyRoll(member.rollNo);
    setActionError(null);
    setActionSuccess(null);
    try {
      await persistVerification(member);
      const { bytes, publicId } = await buildWinnerCertPdf(member);
      const blob = new Blob([bytes.slice().buffer], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${sanitizeFilename(winnerEntry.badge)}_${sanitizeFilename(member.name)}_${sanitizeFilename(member.rollNo)}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 15000);
      setActionSuccess(
        `Winner Certificate generated for ${member.name} (Verify ID: ${publicId}).`,
      );
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to generate winner certificate.',
      );
    } finally {
      setBusyRoll(null);
    }
  };

  const handlePreview = async (member: WinnerMemberInfo) => {
    if (!gateUnlocked || !isWinnerCertIssued) return;
    setBusyRoll(member.rollNo);
    setActionError(null);
    try {
      await persistVerification(member);
      const { bytes, publicId } = await buildWinnerCertPdf(member);
      const blob = new Blob([bytes.slice().buffer], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      setPreviewModal({
        title: `${member.name} — ${winnerEntry.badge} Certificate`,
        subtitle: `${winnerEntry.teamName} (${winnerEntry.teamCode}) · ${member.rollNo}`,
        pdfUrl: url,
        publicId,
      });
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to preview winner certificate.',
      );
    } finally {
      setBusyRoll(null);
    }
  };

  const rankColors =
    winnerEntry.place === 1
      ? 'border-amber-400/50 bg-gradient-to-br from-amber-500/15 to-black text-amber-300'
      : winnerEntry.place === 2
        ? 'border-slate-300/40 bg-gradient-to-br from-slate-400/15 to-black text-slate-200'
        : 'border-orange-400/50 bg-gradient-to-br from-orange-500/15 to-black text-orange-300';

  return (
    <div className="space-y-6">
      <div className="border-b border-[#222] pb-4">
        <h3 className="text-lg font-bold text-white">Winner Recognition &amp; Certificates</h3>
        <p className="text-xs text-[#888]">
          Official winning team portal column — visible exclusively to Official Top 3 Winning Teams.
        </p>
      </div>

      {/* Winner Award Card */}
      <div className={`rounded-2xl border p-5 sm:p-6 ${rankColors}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/15 bg-black/50">
              <Trophy className="h-6 w-6" />
            </div>
            <div>
              <span className="inline-block rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">
                {winnerEntry.badge} · {winnerEntry.label}
              </span>
              <h4 className="mt-1 text-xl font-extrabold text-white">
                {winnerEntry.teamName} ({winnerEntry.teamCode})
              </h4>
            </div>
          </div>
          <div className="rounded-xl border border-white/15 bg-black/50 px-4 py-2 text-right">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#aaa]">
              Final Score
            </p>
            <p className="font-mono text-lg font-bold text-white">
              {winnerEntry.score}/{winnerEntry.maxScore}
            </p>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-white/10 bg-black/45 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#888]">
            Winning Project
          </p>
          <p className="mt-1 text-base font-bold text-emerald-300">{winnerEntry.projectTitle}</p>
          <p className="mt-1 text-xs leading-relaxed text-[#bbb]">{winnerEntry.problemStatement}</p>
        </div>
      </div>

      {/* Winner Certificate Release / Gate / Downloads */}
      {loadingState ? (
        <div className="rounded-xl border border-[#222] bg-black p-6 text-center text-xs text-[#888]">
          Checking winner certificate release status...
        </div>
      ) : !isWinnerCertIssued ? (
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-200">
          <Lock className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
          <div>
            <p className="font-semibold text-amber-100">Winner Certificates Pending Release</p>
            <p className="mt-1 text-xs text-amber-200/90">
              Admin has not issued winner certificates for this team yet. Please contact the
              coordinator (+91 9032908217).
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Exact Same Mandatory Gate as Participation Certificates */}
          <section className="rounded-2xl border border-[#242424] bg-[#0b0b0b] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="flex items-center gap-2 text-base font-bold text-white">
                  <ShieldCheck className="h-4 w-4 text-emerald-400" />
                  Mandatory Step: Visit &amp; Follow Our Official Pages
                </h4>
                <p className="mt-1 text-xs text-[#888]">
                  Open both links below, tick both checkboxes, and write short feedback (up to 20
                  words) to unlock Winner Certificate downloads.
                </p>
              </div>
              {gateCollapsed ? (
                <button
                  type="button"
                  onClick={() => setGateCollapsed(false)}
                  className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 cursor-pointer"
                >
                  Verified &amp; Saved ✓ (Edit)
                </button>
              ) : (
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    gateUnlocked
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-[#1a1a1a] text-[#999]'
                  }`}
                >
                  {gateUnlocked ? 'All Steps Completed' : '3 Steps Required'}
                </span>
              )}
            </div>

            {!gateCollapsed && (
              <>
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  {/* LinkedIn */}
                  <div className="flex flex-col justify-between rounded-xl border border-[#242424] bg-[#050505] p-4">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-white">
                          1. TIIC MLRITM LinkedIn
                        </span>
                        {checkedLinkedIn && (
                          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                        )}
                      </div>
                      <p className="mt-1 text-xs text-[#888]">
                        Visit and follow TIIC MLRITM on LinkedIn to unlock confirmation.
                      </p>
                    </div>
                    <div className="mt-4 space-y-3">
                      <a
                        href={LINKEDIN_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setVisitedLinkedIn(true)}
                        className="flex w-full items-center justify-center gap-2 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-500/25"
                      >
                        Visit &amp; Follow LinkedIn
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                      <label
                        className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-xs ${
                          visitedLinkedIn
                            ? 'cursor-pointer border-[#2d2d2d] bg-[#111] text-white'
                            : 'cursor-not-allowed border-[#1a1a1a] bg-[#090909] text-[#555]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          disabled={!visitedLinkedIn}
                          checked={checkedLinkedIn}
                          onChange={(e) => setCheckedLinkedIn(e.target.checked)}
                          className="h-4 w-4 accent-emerald-500"
                        />
                        <span>
                          {visitedLinkedIn
                            ? 'I followed TIIC MLRITM on LinkedIn'
                            : 'Open LinkedIn link first to enable'}
                        </span>
                      </label>
                    </div>
                  </div>

                  {/* Instagram */}
                  <div className="flex flex-col justify-between rounded-xl border border-[#242424] bg-[#050505] p-4">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-white">
                          2. IIC MLRITM Instagram
                        </span>
                        {checkedInstagram && (
                          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                        )}
                      </div>
                      <p className="mt-1 text-xs text-[#888]">
                        Visit and follow IIC MLRITM on Instagram to unlock confirmation.
                      </p>
                    </div>
                    <div className="mt-4 space-y-3">
                      <a
                        href={INSTAGRAM_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setVisitedInstagram(true)}
                        className="flex w-full items-center justify-center gap-2 rounded-lg border border-pink-500/40 bg-pink-500/15 px-3 py-2 text-xs font-semibold text-pink-300 hover:bg-pink-500/25"
                      >
                        Visit &amp; Follow Instagram
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                      <label
                        className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-xs ${
                          visitedInstagram
                            ? 'cursor-pointer border-[#2d2d2d] bg-[#111] text-white'
                            : 'cursor-not-allowed border-[#1a1a1a] bg-[#090909] text-[#555]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          disabled={!visitedInstagram}
                          checked={checkedInstagram}
                          onChange={(e) => setCheckedInstagram(e.target.checked)}
                          className="h-4 w-4 accent-emerald-500"
                        />
                        <span>
                          {visitedInstagram
                            ? 'I followed IIC MLRITM on Instagram'
                            : 'Open Instagram link first to enable'}
                        </span>
                      </label>
                    </div>
                  </div>
                </div>

                {/* Mandatory Feedback */}
                <div className="mt-4 rounded-xl border border-[#242424] bg-[#050505] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="winner-cert-feedback"
                      className="flex items-center gap-2 text-sm font-bold text-white"
                    >
                      <MessageSquare className="h-4 w-4 text-amber-400" />
                      3. Event Feedback (Mandatory — up to 20 words)
                    </label>
                    <span
                      className={`font-mono text-xs ${
                        feedbackWordCount > 20
                          ? 'text-rose-400'
                          : feedbackValid
                            ? 'text-emerald-400'
                            : 'text-[#888]'
                      }`}
                    >
                      {feedbackWordCount} / 20 words
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#888]">
                    Share brief feedback about Prompt to Product (required, 1–20 words).
                  </p>
                  <textarea
                    id="winner-cert-feedback"
                    rows={2}
                    value={feedbackText}
                    onChange={(e) => setFeedbackText(e.target.value)}
                    placeholder="Write your feedback here (up to 20 words)..."
                    className="mt-3 w-full rounded-lg border border-[#2d2d2d] bg-[#0d0d0d] px-3 py-2 text-sm text-white placeholder:text-[#555] focus:border-emerald-500 focus:outline-none"
                  />
                  {feedbackWordCount > 20 && (
                    <p className="mt-1.5 text-xs text-rose-400">
                      Please keep your feedback within 20 words ({feedbackWordCount} words entered).
                    </p>
                  )}
                </div>
              </>
            )}
          </section>

          {/* Winner Members Certificate Download Table */}
          <section className="rounded-2xl border border-[#242424] bg-[#0b0b0b] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="flex items-center gap-2 text-base font-bold text-white">
                  <Award className="h-4 w-4 text-amber-400" />
                  Download Winner Certificates ({winnerEntry.members.length} Members)
                </h4>
                <p className="mt-1 text-xs text-[#888]">
                  {activeTemplate
                    ? 'Click Preview or Generate & Download to save each winner member’s verified PDF certificate.'
                    : 'Waiting for Admin to upload & publish the Winner Certificate template.'}
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-lg border border-[#2a2a2a] bg-[#111] px-2.5 py-1 text-xs text-[#aaa]">
                <Users className="h-3.5 w-3.5" />
                {winnerEntry.teamName}
              </span>
            </div>

            {actionError && (
              <div className="mt-4 flex items-start gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <span>{actionError}</span>
              </div>
            )}
            {actionSuccess && (
              <div className="mt-4 flex items-start gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-200">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <span>{actionSuccess}</span>
              </div>
            )}

            <div className="mt-4 divide-y divide-[#1a1a1a] rounded-xl border border-[#222] bg-[#050505]">
              {winnerEntry.members.map((m) => {
                const isBusy = busyRoll === m.rollNo;
                const canClick = gateUnlocked && Boolean(activeTemplate) && !isBusy;
                return (
                  <div
                    key={m.rollNo}
                    className="flex flex-wrap items-center justify-between gap-3 p-4"
                  >
                    <div>
                      <p className="text-sm font-bold text-white">
                        {m.name}{' '}
                        <span className="ml-1.5 rounded bg-[#181818] px-2 py-0.5 text-[10px] font-medium text-[#aaa]">
                          {m.role}
                        </span>
                      </p>
                      <p className="mt-0.5 font-mono text-xs text-[#888]">
                        {m.rollNo} · {m.branch} {m.section ? `(${m.section})` : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={!canClick}
                        onClick={() => void handlePreview(m)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                          canClick
                            ? 'cursor-pointer border-[#333] bg-[#141414] text-white hover:border-[#666]'
                            : 'cursor-not-allowed border-[#1e1e1e] bg-[#0d0d0d] text-[#555]'
                        }`}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Preview
                      </button>
                      <button
                        type="button"
                        disabled={!canClick}
                        onClick={() => void handleDownload(m)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                          canClick
                            ? 'cursor-pointer bg-amber-400 text-black hover:bg-amber-300'
                            : 'cursor-not-allowed bg-[#1b1b1b] text-[#555]'
                        }`}
                      >
                        <Download className="h-3.5 w-3.5" />
                        {isBusy ? 'Generating...' : 'Generate Winner Cert'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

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
