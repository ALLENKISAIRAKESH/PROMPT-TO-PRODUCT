import { X, Download, ExternalLink } from 'lucide-react';

interface CertificatePreviewModalProps {
  title: string;
  subtitle?: string;
  pdfUrl: string | null;
  publicId?: string;
  onClose: () => void;
}

export function CertificatePreviewModal({
  title,
  subtitle,
  pdfUrl,
  publicId,
  onClose,
}: CertificatePreviewModalProps) {
  if (!pdfUrl) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="flex h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-[#2a2a2a] bg-[#0d0d0d] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#222] px-4 py-3">
          <div>
            <h3 className="text-sm font-semibold text-white">{title}</h3>
            {subtitle && <p className="text-xs text-[#888]">{subtitle}</p>}
          </div>
          <div className="flex items-center gap-2">
            <a
              href={pdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              download
              className="inline-flex items-center gap-1.5 rounded-md border border-[#333] bg-[#161616] px-3 py-1.5 text-xs font-medium text-white hover:border-[#555]"
            >
              <Download className="h-3.5 w-3.5" />
              Download
            </a>
            {publicId && (
              <a
                href={`/verify?id=${encodeURIComponent(publicId)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md border border-[#333] bg-[#161616] px-3 py-1.5 text-xs font-medium text-white hover:border-[#555]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Verify
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-md p-1.5 text-[#888] hover:bg-[#1a1a1a] hover:text-white cursor-pointer"
              aria-label="Close preview"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="flex-1 bg-[#141414]">
          <iframe
            src={pdfUrl}
            title={title}
            className="h-full w-full border-0"
          />
        </div>
      </div>
    </div>
  );
}
