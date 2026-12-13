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
                      disabled={previewingId === cert.id}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-[#333] bg-[#141414] px-3 py-2 text-xs font-semibold text-white hover:border-[#555] cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      {previewingId === cert.id ? 'Opening...' : 'View Certificate'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDownload(item)}
                      disabled={downloadingId === cert.id}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-[#ededed] px-3 py-2 text-xs font-semibold text-black hover:bg-white cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      {downloadingId === cert.id ? 'Preparing...' : 'Download PDF'}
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
