import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Eye,
  Lock,
  RefreshCw,
  ShieldX,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { certificatesApi } from './certificatesApi';
import { CertificatePreviewModal } from './CertificatePreviewModal';
import type { MyCertificateItem } from './types';

const TIIC_LINKEDIN_URL = 'https://www.linkedin.com/company/tiic-mlritm/posts/';
const TIIC_INSTAGRAM_URL = 'https://www.instagram.com/iic_mlritm?evlk=MTA4bzJ6M2w0MmdqdA==';
const LINKEDIN_VISITED_KEY = 'ptp_tiic_linkedin_visited_v1';
const LINKEDIN_FOLLOWED_KEY = 'ptp_tiic_linkedin_followed_v1';
const INSTAGRAM_VISITED_KEY = 'ptp_iic_instagram_visited_v1';
const INSTAGRAM_FOLLOWED_KEY = 'ptp_iic_instagram_followed_v1';

function readStoredFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === 'true';
  } catch {
    return false;
  }
}

function writeStoredFlag(key: string, value: boolean): void {
  try {
    localStorage.setItem(key, value ? 'true' : 'false');
  } catch {
    // ignore storage errors
  }
}

interface ParticipantCertificatesPanelProps {
  hasSubmitted?: boolean;
}

export function ParticipantCertificatesPanel({ hasSubmitted }: ParticipantCertificatesPanelProps) {
  const configured = certificatesApi.isConfigured();
  const [items, setItems] = useState<MyCertificateItem[]>([]);
  const [isPublished, setIsPublished] = useState(false);
  const [remoteHasSubmitted, setRemoteHasSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [previewingId, setPreviewingId] = useState<string | null>(null);
  const [visitedLinkedIn, setVisitedLinkedIn] = useState<boolean>(() =>
    readStoredFlag(LINKEDIN_VISITED_KEY),
  );
  const [followedLinkedIn, setFollowedLinkedIn] = useState<boolean>(() =>
    readStoredFlag(LINKEDIN_FOLLOWED_KEY),
  );
  const [visitedInstagram, setVisitedInstagram] = useState<boolean>(() =>
    readStoredFlag(INSTAGRAM_VISITED_KEY),
  );
  const [followedInstagram, setFollowedInstagram] = useState<boolean>(() =>
    readStoredFlag(INSTAGRAM_FOLLOWED_KEY),
  );
  const socialUnlocked =
    visitedLinkedIn && followedLinkedIn && visitedInstagram && followedInstagram;

  const handleVisitLinkedIn = () => {
    setVisitedLinkedIn(true);
    writeStoredFlag(LINKEDIN_VISITED_KEY, true);
  };

  const handleToggleLinkedInFollowed = (checked: boolean) => {
    if (!visitedLinkedIn) return;
    setFollowedLinkedIn(checked);
    writeStoredFlag(LINKEDIN_FOLLOWED_KEY, checked);
  };

  const handleVisitInstagram = () => {
    setVisitedInstagram(true);
    writeStoredFlag(INSTAGRAM_VISITED_KEY, true);
  };

  const handleToggleInstagramFollowed = (checked: boolean) => {
    if (!visitedInstagram) return;
    setFollowedInstagram(checked);
    writeStoredFlag(INSTAGRAM_FOLLOWED_KEY, checked);
  };
  const [previewCert, setPreviewCert] = useState<{
    title: string;
    subtitle: string;
    pdfUrl: string;
    publicId: string;
  } | null>(null);

  const load = useCallback(async () => {
    if (!configured) return;
    setLoading(true);
    setError(null);
    try {
      const res = await certificatesApi.getMyTeamCertificates();
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setIsPublished(res.isPublished);
      setRemoteHasSubmitted(res.hasSubmitted);
      setItems(res.items);
    } finally {
      setLoading(false);
    }
  }, [configured]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleDownload = async (item: MyCertificateItem) => {
    if (!item.certificate || item.certificate.status !== 'issued') return;
    setDownloadingId(item.certificate.id);
    try {
      const signedUrl = await certificatesApi.getSignedCertificateDownloadUrl(
        item.certificate.storageKey,
      );
      if (!signedUrl) {
        setError('Unable to generate secure download link. Please try again.');
        return;
      }
      window.open(signedUrl, '_blank', 'noopener,noreferrer');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleView = async (item: MyCertificateItem) => {
    if (!item.certificate || item.certificate.status !== 'issued') return;
    setPreviewingId(item.certificate.id);
    try {
      const signedUrl = await certificatesApi.getSignedCertificateDownloadUrl(
        item.certificate.storageKey,
      );
      if (!signedUrl) {
        setError('Unable to open certificate preview. Please try again.');
        return;
      }
      setPreviewCert({
        title: item.recipientName
          ? `${item.recipientName} — ${item.category.replace('_', ' ')} Certificate`
          : `${item.category.replace('_', ' ')} Certificate`,
        subtitle: [item.rollNo, item.certificate.publicId].filter(Boolean).join(' · '),
        pdfUrl: signedUrl,
        publicId: item.certificate.publicId,
      });
    } finally {
      setPreviewingId(null);
    }
  };

  if (!configured) {
    return (
      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200">
        Connect staging Supabase in <code>.env</code> to view live certificate eligibility and
        issued PDF credentials.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b border-[#222] pb-3.5">
        <div>
          <h3 className="text-lg font-bold text-white">My Certificates</h3>
          <p className="text-xs text-[#888]">
            Official verifiable credentials for Prompt to Product (PTP-2026)
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#333] bg-[#121212] px-3 py-1.5 text-xs font-medium text-[#ccc] hover:border-[#555] hover:text-white cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
          {error}
        </div>
      )}

      {!loading && (!isPublished || !(hasSubmitted ?? remoteHasSubmitted)) ? (
        <div className="rounded-xl border border-[#222] bg-[#0b0b0b] p-6 text-center space-y-2">
          <Lock className="mx-auto h-6 w-6 text-[#666]" />
          <p className="text-sm font-semibold text-white">
            {!isPublished
              ? 'Certificates have not been published yet'
              : 'Project submission required to unlock certificates'}
          </p>
          <p className="text-xs text-[#888]">
            {!isPublished
              ? 'Once the organizers publish certificates, all eligible team member certificates will appear here.'
              : 'Submit your project in the Submission tab to unlock and view your team’s certificates.'}
          </p>
        </div>
      ) : items.length === 0 && !loading ? (
        <div className="rounded-xl border border-[#222] bg-[#0b0b0b] p-6 text-center text-xs text-[#888]">
          No certificates have been issued for your team yet. Check back after attendance and
          project submission are evaluated.
        </div>
      ) : (
        <div className="space-y-4">
          {items.some((i) => i.certificate?.status === 'issued') && (
            <div
              className={`rounded-xl border p-4 space-y-3 ${
                socialUnlocked
                  ? 'border-emerald-500/30 bg-emerald-500/10'
                  : 'border-sky-500/35 bg-sky-500/10'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center rounded-full border border-sky-400/30 bg-sky-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sky-300">
                    {socialUnlocked ? 'Completed' : 'Mandatory Step'}
                  </span>
                  <p className="text-sm font-semibold text-white">
                    Visit &amp; Follow TIIC MLRITM (LinkedIn &amp; Instagram) to Unlock Certificate Download
                  </p>
                </div>
                <p className="text-xs text-[#bbb]">
                  Visit and follow <strong>both</strong> official pages below, then check both confirmations to unlock View &amp; Download PDF.
                </p>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <div className="rounded-lg border border-white/10 bg-black/30 p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white">1. LinkedIn Page</span>
                    <a
                      href={TIIC_LINKEDIN_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={handleVisitLinkedIn}
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#0a66c2] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#004182] transition-colors"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Visit &amp; Follow LinkedIn
                    </a>
                  </div>
                  <label
                    className={`flex items-center gap-2 text-xs ${
                      visitedLinkedIn ? 'cursor-pointer text-white' : 'cursor-not-allowed text-[#777]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={followedLinkedIn}
                      disabled={!visitedLinkedIn}
                      onChange={(e) => handleToggleLinkedInFollowed(e.target.checked)}
                      className="h-4 w-4 rounded border-[#444] bg-[#141414] accent-emerald-500"
                    />
                    <span>
                      {visitedLinkedIn
                        ? 'I have visited and followed TIIC MLRITM on LinkedIn.'
                        : 'Click "Visit & Follow LinkedIn" first.'}
                    </span>
                  </label>
                </div>

                <div className="rounded-lg border border-white/10 bg-black/30 p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white">2. Instagram Page</span>
                    <a
                      href={TIIC_INSTAGRAM_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={handleVisitInstagram}
                      className="inline-flex items-center gap-1.5 rounded-md bg-gradient-to-r from-[#f58529] via-[#dd2a7b] to-[#8134af] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 transition-opacity"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Visit &amp; Follow Instagram
                    </a>
                  </div>
                  <label
                    className={`flex items-center gap-2 text-xs ${
                      visitedInstagram ? 'cursor-pointer text-white' : 'cursor-not-allowed text-[#777]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={followedInstagram}
                      disabled={!visitedInstagram}
                      onChange={(e) => handleToggleInstagramFollowed(e.target.checked)}
                      className="h-4 w-4 rounded border-[#444] bg-[#141414] accent-emerald-500"
                    />
                    <span>
                      {visitedInstagram
                        ? 'I have visited and followed IIC MLRITM on Instagram.'
                        : 'Click "Visit & Follow Instagram" first.'}
                    </span>
                  </label>
                </div>
              </div>
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2">
          {items.map((item) => {
            const cert = item.certificate;
            const job = item.latestJob;
            const isIssued = cert?.status === 'issued';
            const isRevoked = cert?.status === 'revoked';

            return (
              <div
                key={item.entitlementId}
                className="flex flex-col justify-between rounded-xl border border-[#222] bg-[#0b0b0b] p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#333] bg-[#141414] text-emerald-400">
                      <Award className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold capitalize text-white">
                        {item.recipientName
                          ? `${item.recipientName} — ${item.category.replace('_', ' ')}`
                          : `${item.category.replace('_', ' ')} Certificate`}
                      </p>
                      <p className="font-mono text-[11px] text-[#888]">
                        {[item.rollNo, item.memberRole, cert ? cert.publicId : 'Pending issuance']
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                  </div>

                  {isIssued && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" /> Issued
                    </span>
                  )}
                  {isRevoked && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/30 bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-rose-300">
                      <ShieldX className="h-3 w-3" /> Revoked
                    </span>
                  )}
                  {!cert && !item.eligible && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#333] bg-black px-2.5 py-0.5 text-[11px] font-semibold text-[#888]">
                      <Lock className="h-3 w-3" /> Locked
                    </span>
                  )}
                  {!cert && item.eligible && job && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
                      <Clock className="h-3 w-3" /> {job.status}
                    </span>
                  )}
                </div>

                {!item.eligible && item.eligibilityReasons.length > 0 && (
                  <div className="rounded-lg border border-[#222] bg-[#121212] p-3 text-xs text-[#aaa]">
                    <p className="mb-1 font-semibold text-white">Missing requirements:</p>
                    <ul className="list-disc pl-4 space-y-0.5">
                      {item.eligibilityReasons.map((r) => (
                        <li key={r}>{r}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {isRevoked && (
                  <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
                    <AlertTriangle className="mr-1.5 inline h-3.5 w-3.5 text-rose-400" />
                    Revoked: {cert.revocationReason || 'Contact event organizers.'}
                  </div>
                )}

                {!cert && job?.status === 'failed' && (
                  <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
                    Generation failed after retries. Please contact event support.
                  </div>
                )}

                {isIssued && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void handleView(item)}
                      disabled={!socialUnlocked || previewingId === cert.id}
                      title={
                        !socialUnlocked
                          ? 'Visit and follow TIIC MLRITM on LinkedIn & Instagram above to unlock'
                          : undefined
                      }
                      className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-xs font-semibold ${
                        !socialUnlocked
                          ? 'border-[#2a2a2a] bg-[#111] text-[#666] cursor-not-allowed'
                          : 'border-[#333] bg-[#141414] text-white hover:border-[#555] cursor-pointer'
                      }`}
                    >
                      {!socialUnlocked ? (
                        <Lock className="h-3.5 w-3.5" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" />
                      )}
                      {previewingId === cert.id ? 'Opening...' : 'View Certificate'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDownload(item)}
                      disabled={!socialUnlocked || downloadingId === cert.id}
                      title={
                        !socialUnlocked
                          ? 'Visit and follow TIIC MLRITM on LinkedIn & Instagram above to unlock'
                          : undefined
                      }
                      className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold ${
                        !socialUnlocked
                          ? 'bg-[#222] text-[#777] cursor-not-allowed'
                          : 'bg-[#ededed] text-black hover:bg-white cursor-pointer'
                      }`}
                    >
                      {!socialUnlocked ? (
                        <Lock className="h-3.5 w-3.5" />
                      ) : (
                        <Download className="h-3.5 w-3.5" />
                      )}
                      {downloadingId === cert.id
                        ? 'Preparing...'
                        : !socialUnlocked
                          ? 'Follow LinkedIn & IG to Download'
                          : 'Download PDF'}
                    </button>
                    <a
                      href={`/verify?id=${encodeURIComponent(cert.publicId)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#333] bg-[#141414] px-3 py-2 text-xs font-semibold text-white hover:border-[#555]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Verify Link
                    </a>
                  </div>
                )}
              </div>
            );
          })}
          </div>
        </div>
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
