import { AlertTriangle, ArrowLeft, CheckCircle2, Search, ShieldCheck, XCircle } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { verifyCredentialById, type VerifyResult } from '../services/certPortalService';

export function PublicVerifyPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialId = searchParams.get('id') || '';

  const [queryId, setQueryId] = useState(initialId);
  const [loading, setLoading] = useState(Boolean(initialId));
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runLookup = useCallback(async (idValue: string) => {
    const clean = idValue.trim();
    if (!clean) {
      setResult(null);
      setError('Enter a Certificate ID to verify (e.g. PTP2026-9948-247Y1A0501).');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await verifyCredentialById(clean);
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to verify certificate right now.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialId) {
      void runLookup(initialId);
    }
  }, [initialId, runLookup]);

  return (
    <div className="min-h-screen bg-[#050505] text-white">
      <header className="border-b border-white/10 bg-black/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-[#b5b5b5] transition hover:border-white/25 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Home
            </Link>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#4285F4]" />
              <span className="text-sm font-semibold text-white">
                Prompt to Product · Credential Verification
              </span>
            </div>
          </div>
          <Link
            to="/certificates"
            className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-[#d1d5db] hover:border-white/25 hover:text-white"
          >
            Download Certificates
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
        <div className="rounded-2xl border border-white/10 bg-[#0d0d0d] p-6 sm:p-8">
          <p className="font-mono text-[11px] tracking-[0.2em] text-[#4285F4] uppercase">
            Public Verification Ledger
          </p>
          <h1 className="mt-2 text-2xl font-bold text-white">Verify a Certificate</h1>
          <p className="mt-1.5 text-sm text-[#9ca3af]">
            Scan a participant&apos;s QR code or enter their Certificate ID to verify authenticity.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSearchParams({ id: queryId.trim() }, { replace: true });
              void runLookup(queryId);
            }}
            className="mt-5 flex flex-col gap-3 sm:flex-row"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6b7280]" />
              <input
                type="text"
                value={queryId}
                onChange={(e) => setQueryId(e.target.value)}
                placeholder="PTP2026-XXXX-ROLLNO"
                className="h-11 w-full rounded-xl border border-white/15 bg-[#141414] pr-4 pl-10 font-mono text-sm text-white placeholder-[#6b7280] focus:border-[#4285F4] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="h-11 cursor-pointer rounded-xl bg-white px-5 text-sm font-semibold text-black transition hover:bg-[#e5e5e5]"
            >
              Verify ID
            </button>
          </form>

          {error && (
            <div className="mt-5 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">
              {error}
            </div>
          )}

          {loading ? (
            <div className="mt-6 rounded-xl border border-white/10 bg-[#141414] p-6 text-center text-sm text-[#9ca3af]">
              Checking verification ledger...
            </div>
          ) : result ? (
            <div className="mt-6">
              {result.status === 'valid' && (
                <div className="rounded-xl border border-[#34A853]/40 bg-[#34A853]/10 p-5">
                  <div className="flex items-center gap-2.5 text-[#86efac]">
                    <CheckCircle2 className="h-6 w-6 shrink-0" />
                    <div>
                      <p className="text-xs font-semibold tracking-wider uppercase">
                        Credential Verified
                      </p>
                      <h2 className="text-lg font-bold text-white">{result.recipient_name}</h2>
                    </div>
                  </div>
                  <dl className="mt-4 grid grid-cols-1 gap-3 border-t border-white/10 pt-4 text-xs sm:grid-cols-2">
                    <div>
                      <dt className="text-[#9ca3af]">Certificate ID</dt>
                      <dd className="mt-0.5 font-mono font-semibold text-white">
                        {result.public_id}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#9ca3af]">Roll Number</dt>
                      <dd className="mt-0.5 font-mono text-white">{result.roll_no}</dd>
                    </div>
                    <div>
                      <dt className="text-[#9ca3af]">Team</dt>
                      <dd className="mt-0.5 text-white">
                        {result.team_name} ({result.team_code})
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#9ca3af]">Department</dt>
                      <dd className="mt-0.5 text-white">{result.dept || '—'}</dd>
                    </div>
                    <div>
                      <dt className="text-[#9ca3af]">Event &amp; Category</dt>
                      <dd className="mt-0.5 text-white">
                        {result.event_name} · {result.category}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#9ca3af]">Issue Date</dt>
                      <dd className="mt-0.5 text-white">{result.issue_date}</dd>
                    </div>
                  </dl>
                </div>
              )}

              {result.status === 'revoked' && (
                <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-5">
                  <div className="flex items-center gap-2.5 text-amber-300">
                    <AlertTriangle className="h-6 w-6 shrink-0" />
                    <div>
                      <p className="text-xs font-semibold tracking-wider uppercase">
                        Credential Revoked
                      </p>
                      <h2 className="text-lg font-bold text-white">
                        {result.recipient_name || result.public_id}
                      </h2>
                    </div>
                  </div>
                  <p className="mt-3 text-sm text-amber-100">
                    This credential ({result.public_id}) has been revoked by the organizers.
                    {result.revocation_reason ? ` Reason: ${result.revocation_reason}` : ''}
                  </p>
                </div>
              )}

              {result.status === 'not_found' && (
                <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-5">
                  <div className="flex items-center gap-2.5 text-red-300">
                    <XCircle className="h-6 w-6 shrink-0" />
                    <div>
                      <p className="text-xs font-semibold tracking-wider uppercase">
                        Not Found
                      </p>
                      <h2 className="text-base font-bold text-white">
                        No matching certificate found
                      </h2>
                    </div>
                  </div>
                  <p className="mt-2 text-xs text-red-200/80">
                    Double-check the Certificate ID or ensure the participant generated their
                    certificate through the official portal first.
                  </p>
                </div>
              )}
            </div>
          ) : null}
        </div>
      </main>
    </div>
  );
}
