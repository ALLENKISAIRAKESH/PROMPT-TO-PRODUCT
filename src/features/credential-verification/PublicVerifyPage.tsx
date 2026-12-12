import { AlertTriangle, CheckCircle2, Search, Shield, ShieldAlert, ShieldCheck, XCircle } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { certificatesApi } from '../certificates/certificatesApi';
import type { VerificationFieldSetting, VerifyCredentialResponse } from '../certificates/types';

const DEFAULT_FIELDS: VerificationFieldSetting[] = [
  { key: 'publicId', label: 'Certificate ID', visible: true, order: 1 },
  { key: 'recipientName', label: 'Recipient Name', visible: true, order: 2 },
  { key: 'category', label: 'Certificate Type', visible: true, order: 3 },
  { key: 'teamDisplay', label: 'Team Number & Name', visible: true, order: 4 },
  { key: 'issueDate', label: 'Issue Date', visible: true, order: 5 },
];

export function PublicVerifyPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialId = searchParams.get('id') || searchParams.get('verify') || '';

  const [inputId, setInputId] = useState(initialId);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<VerifyCredentialResponse | null>(null);

  const runLookup = useCallback(async (rawId: string) => {
    const clean = rawId.trim();
    if (!clean) return;
    setLoading(true);
    try {
      const res = await certificatesApi.verifyCredential(clean);
      setResult(res);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialId.trim()) {
      void runLookup(initialId);
    }
  }, [initialId, runLookup]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const clean = inputId.trim();
    if (!clean) return;
    setSearchParams({ id: clean });
    void runLookup(clean);
  };

  const branding = result?.branding;
  const issuerName = branding?.issuerName || 'Prompt to Product Verification';
  const safeLogoUrl =
    branding?.logoUrl && branding.logoUrl.startsWith('https://') ? branding.logoUrl : null;
  const heading = branding?.heading || 'Certificate Verification';
  const subtitle =
    branding?.subtitle ||
    'Verify any Prompt to Product certificate issued by MLRS / IIC using its unique Certificate ID or scanned QR link. No sign-in is required.';
  const validBadgeLabel = branding?.validBadgeLabel || 'VERIFIED';
  const validMessage =
    branding?.validMessage ||
    'This certificate is authentic and was issued for Prompt to Product 2026.';
  const revokedMessage =
    branding?.revokedMessage || 'This certificate has been revoked by the event organizers.';
  const notFoundMessage =
    branding?.notFoundMessage || 'No certificate matches this ID. Check the ID and try again.';
  const footerText =
    branding?.footerText || "MLRS Innovation & Startup Foundation · Institution's Innovation Council";

  const orderedFields = useMemo(() => {
    const list =
      Array.isArray(branding?.fields) && branding.fields.length > 0
        ? branding.fields
        : DEFAULT_FIELDS;
    return [...list].filter((f) => f.visible).sort((a, b) => a.order - b.order);
  }, [branding?.fields]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Bar */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between px-4">
          <div className="flex items-center gap-2 font-semibold text-slate-900">
            {safeLogoUrl ? (
              <img src={safeLogoUrl} alt={issuerName} className="h-6 w-6 rounded object-contain" />
            ) : (
              <Shield className="h-5 w-5 text-blue-600" />
            )}
            <span>{issuerName}</span>
          </div>
          <Link
            to="/admin/login"
            className="text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            Coordinator Login
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-xl flex-1 px-4 py-8 space-y-6">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
          <div className="space-y-1.5">
            <h1 className="text-xl font-bold tracking-tight text-slate-900">{heading}</h1>
            <p className="text-sm text-slate-600">{subtitle}</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={inputId}
                onChange={(e) => setInputId(e.target.value)}
                placeholder="PTP-PART-2026-..."
                aria-label="Certificate ID"
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !inputId.trim()}
              className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
            >
              {loading ? 'Verifying...' : 'Verify Certificate'}
            </button>
          </form>
        </section>

        {result?.status === 'valid' && result.publicFields && (
          <section className="overflow-hidden rounded-2xl border border-emerald-200 bg-white shadow-xs">
            <div className="flex items-start justify-between gap-3 border-b border-emerald-100 bg-emerald-50 p-5">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" />
                <div>
                  <p className="text-sm font-bold tracking-wide text-emerald-950">VERIFIED</p>
                  <p className="mt-0.5 text-sm text-emerald-900">{validMessage}</p>
                </div>
              </div>
              <span className="shrink-0 rounded-full border border-emerald-300 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                {validBadgeLabel}
              </span>
            </div>

            <dl className="divide-y divide-slate-100">
              {orderedFields.map((field) => {
                const value = result.publicFields?.[field.key];
                if (!value) return null;
                return (
                  <div key={field.key} className="px-5 py-3.5">
                    <dt className="text-xs font-medium text-slate-500">{field.label}</dt>
                    <dd
                      className={`mt-0.5 text-sm font-semibold text-slate-900 ${
                        field.key === 'publicId' ? 'font-mono' : ''
                      }`}
                    >
                      {value}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </section>
        )}

        {result?.status === 'revoked' && (
          <section className="rounded-2xl border border-rose-200 bg-rose-50 p-5 space-y-2">
            <div className="flex items-start gap-3">
              <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-rose-600" />
              <div>
                <p className="text-sm font-bold text-rose-950">REVOKED</p>
                <p className="mt-0.5 text-sm text-rose-900">{revokedMessage}</p>
                {result.publicId && (
                  <p className="mt-2 font-mono text-xs text-rose-800">ID: {result.publicId}</p>
                )}
                {result.revocationReason && (
                  <p className="mt-1 text-xs text-rose-800">
                    Reason: {result.revocationReason}
                  </p>
                )}
              </div>
            </div>
          </section>
        )}

        {result?.status === 'not_found' && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-start gap-3">
              <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-slate-500" />
              <div>
                <p className="text-sm font-bold text-slate-900">Not Found</p>
                <p className="mt-0.5 text-sm text-slate-600">{notFoundMessage}</p>
              </div>
            </div>
          </section>
        )}

        {result?.status === 'unavailable' && (
          <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <div>
                <p className="text-sm font-bold text-amber-950">Verification Unavailable</p>
                <p className="mt-0.5 text-sm text-amber-900">
                  The verification service is temporarily unreachable. Please retry in a moment.
                </p>
              </div>
            </div>
          </section>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500">
        <div className="mx-auto flex max-w-2xl items-center justify-center gap-1.5 px-4">
          <ShieldCheck className="h-3.5 w-3.5 text-slate-400" />
          <span>{footerText}</span>
        </div>
      </footer>
    </div>
  );
}
