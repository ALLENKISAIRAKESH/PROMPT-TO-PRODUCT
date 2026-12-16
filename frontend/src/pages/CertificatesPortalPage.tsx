import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  Lock,
  Search,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { DotMatrixBackground } from '../components/ui/modern-login-signup';
import { CertificatePreviewModal } from '../features/certificates/CertificatePreviewModal';
import { renderCertificatePdf } from '../features/certificates/pdfRenderer';
import {
  fetchCertificatePortalConfig,
  fetchPresentTeamsRoster,
  fetchTemplateAsset,
  recordIssuedCertificate,
  type CertificatePortalConfig,
  type PresentTeamGroup,
  type PresentTeamMember,
} from '../features/certificates/presentCertificateRoster';

const TIIC_LINKEDIN_URL = 'https://www.linkedin.com/company/tiic-mlritm/posts/';
const TIIC_INSTAGRAM_URL = 'https://www.instagram.com/iic_mlritm?evlk=MTA4bzJ6M2w0MmdqdA==';

const LINKEDIN_VISITED_KEY = 'ptp_cert_portal_li_visited_v1';
const LINKEDIN_FOLLOWED_KEY = 'ptp_cert_portal_li_followed_v1';
const INSTAGRAM_VISITED_KEY = 'ptp_cert_portal_ig_visited_v1';
const INSTAGRAM_FOLLOWED_KEY = 'ptp_cert_portal_ig_followed_v1';

function readFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === 'true';
  } catch {
    return false;
  }
}

function writeFlag(key: string, val: boolean): void {
  try {
    localStorage.setItem(key, val ? 'true' : 'false');
  } catch {
    // ignore storage errors
  }
}

function normalizeTeamQuery(raw: string): string {
  const clean = raw.trim().toUpperCase();
  if (/^\d{4}$/.test(clean)) return `HS-${clean}`;
  return clean;
}

export function CertificatesPortalPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTeamParam = searchParams.get('team') ?? '';

  const [teamCodeInput, setTeamCodeInput] = useState(initialTeamParam);
  const [loading, setLoading] = useState(true);
  const [config, setConfig] = useState<CertificatePortalConfig | null>(null);
  const [teams, setTeams] = useState<PresentTeamGroup[]>([]);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [selectedTeam, setSelectedTeam] = useState<PresentTeamGroup | null>(null);

  const [visitedLinkedIn, setVisitedLinkedIn] = useState(() => readFlag(LINKEDIN_VISITED_KEY));
  const [followedLinkedIn, setFollowedLinkedIn] = useState(() => readFlag(LINKEDIN_FOLLOWED_KEY));
  const [visitedInstagram, setVisitedInstagram] = useState(() => readFlag(INSTAGRAM_VISITED_KEY));
  const [followedInstagram, setFollowedInstagram] = useState(() => readFlag(INSTAGRAM_FOLLOWED_KEY));

  const [generatingRoll, setGeneratingRoll] = useState<string | null>(null);
  const [previewingRoll, setPreviewingRoll] = useState<string | null>(null);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [previewCert, setPreviewCert] = useState<{
    title: string;
    subtitle: string;
    pdfUrl: string;
    publicId: string;
  } | null>(null);

  const socialVerified =
    visitedLinkedIn && followedLinkedIn && visitedInstagram && followedInstagram;

  const findAndSelectTeam = (
    rawCode: string,
    teamList: PresentTeamGroup[],
    portalCfg: CertificatePortalConfig,
  ) => {
    const normalized = normalizeTeamQuery(rawCode);
    if (!normalized) {
      setSelectedTeam(null);
      setLookupError(null);
      return;
    }

    const matched = teamList.find(
      (t) =>
        t.teamCode.toUpperCase() === normalized ||
        t.teamName.trim().toLowerCase() === rawCode.trim().toLowerCase(),
    );

    if (!matched) {
      setSelectedTeam(null);
      setLookupError(
        `No eligible present participants found for "${rawCode.trim()}". Only teams with participants marked present in the official attendance sheets can generate certificates.`,
      );
      return;
    }

    const enabledSet = new Set(portalCfg.enabledTeamCodes.map((c) => c.toUpperCase()));
    if (!enabledSet.has(matched.teamCode.toUpperCase())) {
      setSelectedTeam(null);
      setLookupError(
        `Certificates for "${matched.teamName}" (${matched.teamCode}) have not been enabled by the organizers yet. Please check back shortly.`,
      );
      return;
    }

    setLookupError(null);
    setSelectedTeam(matched);
  };

  useEffect(() => {
    let active = true;
    void (async () => {
      setLoading(true);
      try {
        const [cfg, roster] = await Promise.all([
          fetchCertificatePortalConfig(),
          fetchPresentTeamsRoster(),
        ]);
        if (!active) return;
        setConfig(cfg);
        setTeams(roster);
        if (initialTeamParam.trim()) {
          findAndSelectTeam(initialTeamParam, roster, cfg);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [initialTeamParam]);

  const handleLookupSubmit = (e: FormEvent) => {
    e.preventDefault();
    const normalized = normalizeTeamQuery(teamCodeInput);
    if (!normalized || !config) return;
    setSearchParams({ team: normalized });
    findAndSelectTeam(normalized, teams, config);
  };

  const handleVisitLinkedIn = () => {
    setVisitedLinkedIn(true);
    writeFlag(LINKEDIN_VISITED_KEY, true);
  };

  const handleVisitInstagram = () => {
    setVisitedInstagram(true);
    writeFlag(INSTAGRAM_VISITED_KEY, true);
  };

  const renderMemberPdf = async (
    team: PresentTeamGroup,
    member: PresentTeamMember,
    mode: 'download' | 'preview',
  ) => {
    if (!socialVerified || !member.isEligiblePresent) return;
    setGenerateError(null);
    if (mode === 'download') setGeneratingRoll(member.rollNo);
    else setPreviewingRoll(member.rollNo);

    try {
      const { template, bytes } = await fetchTemplateAsset(config?.templateId);
      const rawPublicId = `PTP-PART-2026-${member.rollNo.replace(/[^A-Z0-9]/g, '')}`;
      const snapshotValues = {
        recipientName: member.name,
        teamDisplay: `${team.teamCode} — ${team.teamName}`,
        publicId: rawPublicId,
        issueDate: config?.issueDate || 'Dec 16, 2026',
        eventName: config?.eventName || 'Prompt to Product',
        category: config?.category || 'Participation',
      };

      const persistedId = await recordIssuedCertificate({
        participantId: member.participantId,
        templateId: template.id,
        publicId: rawPublicId,
        snapshotJson: {
          ...snapshotValues,
          teamName: team.teamName,
          teamCode: team.teamCode,
          rollNo: member.rollNo,
        },
      });
      snapshotValues.publicId = persistedId;

      const pdfBytes = await renderCertificatePdf({
        templateBytes: bytes,
        mimeType: template.mime_type,
        fields: template.layout_json,
        values: snapshotValues,
        verifyUrl: `${window.location.origin}/verify?id=${encodeURIComponent(persistedId)}`,
        draftWatermark: false,
      });

      const blob = new Blob([pdfBytes.slice().buffer], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);

      if (mode === 'preview') {
        setPreviewCert({
          title: `${member.name} — Certificate`,
          subtitle: `${member.rollNo} · ${team.teamName} (${team.teamCode})`,
          pdfUrl: url,
          publicId: persistedId,
        });
      } else {
        const a = document.createElement('a');
        a.href = url;
        const safeName = member.name.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
        a.download = `${member.rollNo}_${safeName || 'Certificate'}.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
      }
    } catch (err) {
      setGenerateError(
        err instanceof Error ? err.message : 'Unable to generate certificate right now.',
      );
    } finally {
      setGeneratingRoll(null);
      setPreviewingRoll(null);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-black text-white">
      <div className="pointer-events-none fixed inset-0 z-0 opacity-60">
        <DotMatrixBackground />
      </div>

      <div className="relative z-10 mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12 space-y-8">
        {/* Top nav */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-black/70 px-3.5 py-2 text-xs font-medium text-neutral-300 backdrop-blur transition hover:border-white/30 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Home
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-300">
            <Award className="h-3.5 w-3.5" />
            Prompt to Product 2026 · Official Certificates
          </span>
        </div>

        {/* Hero & Team Code Input */}
        <div className="rounded-2xl border border-white/15 bg-[#0a0a0a]/90 p-6 shadow-2xl backdrop-blur sm:p-8 space-y-6">
          <div className="space-y-2 text-center">
            <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-4xl">
              Download Your Hackathon Certificate
            </h1>
            <p className="mx-auto max-w-xl text-xs leading-relaxed text-neutral-400 sm:text-sm">
              Enter your Team ID (e.g. <span className="font-mono text-white">HS-9948</span>) to
              verify attendance, complete the mandatory social follow steps, and generate your
              official certificate PDF.
            </p>
          </div>

          <form
            onSubmit={handleLookupSubmit}
            className="mx-auto flex max-w-md flex-col gap-2.5 sm:flex-row"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-neutral-500" />
              <input
                type="text"
                required
                value={teamCodeInput}
                onChange={(e) => setTeamCodeInput(e.target.value)}
                placeholder="Enter Team Code (e.g. HS-9948)"
                className="h-10 w-full rounded-lg border border-white/20 bg-black pl-10 pr-4 font-mono text-sm text-white placeholder:font-sans placeholder:text-neutral-500 focus:border-sky-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-white px-5 text-sm font-semibold text-black transition hover:bg-neutral-200 disabled:opacity-50 cursor-pointer"
            >
              {loading ? 'Loading...' : 'Find Team'}
            </button>
          </form>

          {lookupError && (
            <div className="mx-auto max-w-xl rounded-xl border border-amber-500/35 bg-amber-500/10 p-4 text-center text-xs text-amber-200">
              {lookupError}
            </div>
          )}
        </div>

        {/* Selected Team + Mandatory LinkedIn/Instagram Frame + Generate Certificates */}
        {selectedTeam && (
          <div className="space-y-6">
            {/* Team Summary */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/15 bg-[#0b0b0b]/95 p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-bold text-white">{selectedTeam.teamName}</h2>
                    <span className="rounded-md border border-indigo-400/30 bg-indigo-500/15 px-2 py-0.5 font-mono text-xs font-semibold text-indigo-300">
                      {selectedTeam.teamCode}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-400">
                    {selectedTeam.eligibleMembers.length} present member
                    {selectedTeam.eligibleMembers.length === 1 ? '' : 's'} eligible for
                    certificate generation
                  </p>
                </div>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                  socialVerified
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                    : 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                }`}
              >
                {socialVerified ? (
                  <>
                    <ShieldCheck className="h-3.5 w-3.5" /> Unlocked
                  </>
                ) : (
                  <>
                    <Lock className="h-3.5 w-3.5" /> Locked — Follow Both Pages
                  </>
                )}
              </span>
            </div>

            {/* Mandatory LinkedIn & Instagram Frame */}
            <div
              className={`rounded-2xl border p-5 space-y-4 ${
                socialVerified
                  ? 'border-emerald-500/35 bg-emerald-500/10'
                  : 'border-sky-500/40 bg-sky-500/10'
              }`}
            >
              <div className="space-y-1">
                <span className="inline-flex items-center rounded-full border border-sky-400/30 bg-sky-500/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sky-300">
                  {socialVerified ? 'Completed' : 'Mandatory Verification'}
                </span>
                <h3 className="text-base font-bold text-white">
                  Open &amp; Follow Both Official Pages to Enable Certificate Generation
                </h3>
                <p className="text-xs text-neutral-300">
                  You must open each link below first. Once opened, check both &ldquo;I have
                  followed&rdquo; boxes to enable your certificate download buttons.
                </p>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {/* LinkedIn */}
                <div className="rounded-xl border border-white/15 bg-black/50 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-sky-300">
                      1. LinkedIn (TIIC MLRITM)
                    </span>
                    <a
                      href={TIIC_LINKEDIN_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={handleVisitLinkedIn}
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#0a66c2] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#004182]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Visit &amp; Follow LinkedIn
                    </a>
                  </div>
                  <label
                    className={`flex items-center gap-2.5 text-xs ${
                      visitedLinkedIn
                        ? 'cursor-pointer text-white'
                        : 'cursor-not-allowed text-neutral-500'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={followedLinkedIn}
                      disabled={!visitedLinkedIn}
                      onChange={(e) => {
                        if (!visitedLinkedIn) return;
                        setFollowedLinkedIn(e.target.checked);
                        writeFlag(LINKEDIN_FOLLOWED_KEY, e.target.checked);
                      }}
                      className="h-4 w-4 rounded accent-emerald-500"
                    />
                    <span>
                      {visitedLinkedIn
                        ? 'I have visited and followed TIIC MLRITM on LinkedIn.'
                        : 'Open LinkedIn link above first to unlock checkbox.'}
                    </span>
                  </label>
                </div>

                {/* Instagram */}
                <div className="rounded-xl border border-white/15 bg-black/50 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-pink-300">
                      2. Instagram (IIC MLRITM)
                    </span>
                    <a
                      href={TIIC_INSTAGRAM_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={handleVisitInstagram}
                      className="inline-flex items-center gap-1.5 rounded-md bg-gradient-to-r from-[#f58529] via-[#dd2a7b] to-[#8134af] px-3 py-1.5 text-xs font-semibold text-white transition hover:opacity-90"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Visit &amp; Follow Instagram
                    </a>
                  </div>
                  <label
                    className={`flex items-center gap-2.5 text-xs ${
                      visitedInstagram
                        ? 'cursor-pointer text-white'
                        : 'cursor-not-allowed text-neutral-500'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={followedInstagram}
                      disabled={!visitedInstagram}
                      onChange={(e) => {
                        if (!visitedInstagram) return;
                        setFollowedInstagram(e.target.checked);
                        writeFlag(INSTAGRAM_FOLLOWED_KEY, e.target.checked);
                      }}
                      className="h-4 w-4 rounded accent-emerald-500"
                    />
                    <span>
                      {visitedInstagram
                        ? 'I have visited and followed IIC MLRITM on Instagram.'
                        : 'Open Instagram link above first to unlock checkbox.'}
                    </span>
                  </label>
                </div>
              </div>
            </div>

            {generateError && (
              <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3.5 text-xs text-rose-300">
                {generateError}
              </div>
            )}

            {/* Eligible Present Members List */}
            <div className="rounded-2xl border border-white/15 bg-[#0b0b0b]/95 p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <h3 className="text-sm font-bold text-white">
                  Eligible Team Members ({selectedTeam.eligibleMembers.length})
                </h3>
                <span className="text-[11px] text-neutral-400">
                  Verified against Official Present Lists
                </span>
              </div>

              <div className="divide-y divide-white/10">
                {selectedTeam.eligibleMembers.map((member) => (
                  <div
                    key={member.rollNo}
                    className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-white">{member.name}</p>
                        {member.isLeader && (
                          <span className="rounded border border-indigo-400/30 bg-indigo-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-300">
                            Leader
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" /> Present
                        </span>
                      </div>
                      <p className="mt-0.5 font-mono text-xs text-neutral-400">
                        {member.rollNo} · {member.dept}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={!socialVerified || previewingRoll === member.rollNo}
                        onClick={() => void renderMemberPdf(selectedTeam, member, 'preview')}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-black px-3 py-2 text-xs font-medium text-neutral-200 transition hover:border-white/40 hover:text-white disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        {previewingRoll === member.rollNo ? 'Loading...' : 'Preview'}
                      </button>
                      <button
                        type="button"
                        disabled={!socialVerified || generatingRoll === member.rollNo}
                        onClick={() => void renderMemberPdf(selectedTeam, member, 'download')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-black transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" />
                        {generatingRoll === member.rollNo
                          ? 'Generating...'
                          : 'Generate Certificate'}
                      </button>
                    </div>
                  </div>
                ))}

                {selectedTeam.ineligibleMembers.map((member) => (
                  <div
                    key={member.rollNo}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 opacity-60"
                  >
                    <div>
                      <p className="text-sm font-medium text-neutral-300">{member.name}</p>
                      <p className="font-mono text-xs text-neutral-500">
                        {member.rollNo} · {member.dept}
                      </p>
                    </div>
                    <span className="rounded-full border border-neutral-700 bg-neutral-900 px-2.5 py-1 text-[11px] text-neutral-400">
                      Not in Present List — No Certificate
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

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
