import { AlertTriangle, CheckCircle2, Search, Shield, ShieldAlert, ShieldCheck, Users, XCircle } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { certificatesApi } from '../certificates/certificatesApi';
import type { VerificationFieldSetting, VerifyCredentialResponse } from '../certificates/types';
import { verifyCredentialById } from '../../services/certPortalService';

interface TeamVerifyMember {
  name: string;
  roll_no: string | null;
  branch: string | null;
  role: string;
}

interface TeamVerifyResponse {
  ok: boolean;
  error?: string;
  team_name?: string;
  team_code?: string;
  is_formed?: boolean;
  leader_name?: string;
  domain?: string | null;
  problem_code?: string | null;
  problem_title?: string | null;
  members?: TeamVerifyMember[];
}

const DEFAULT_FIELDS: VerificationFieldSetting[] = [
  { key: 'publicId', label: 'Certificate ID', visible: true, order: 1 },
  { key: 'recipientName', label: 'Recipient Name', visible: true, order: 2 },
  { key: 'category', label: 'Certificate Type', visible: true, order: 3 },
  { key: 'teamDisplay', label: 'Team Name', visible: true, order: 4 },
  { key: 'issueDate', label: 'Issue Date', visible: true, order: 5 },
];

export function PublicVerifyPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialId = searchParams.get('id') || searchParams.get('verify') || '';
  const initialTeam = searchParams.get('team') || '';

  const [inputId, setInputId] = useState(initialId);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<VerifyCredentialResponse | null>(null);
  const [teamResult, setTeamResult] = useState<TeamVerifyResponse | null>(null);

  const runLookup = useCallback(async (rawId: string) => {
    const clean = rawId.trim();
    if (!clean) return;
    setTeamResult(null);
    setLoading(true);
    try {
      const portalRes = await verifyCredentialById(clean);
      if (portalRes.status === 'valid' || portalRes.status === 'revoked') {
        const teamDisp = portalRes.team_name
          ? `${portalRes.team_name}${portalRes.team_code ? ` (${portalRes.team_code})` : ''}`
          : '';
        setResult({
          ok: true,
          status: portalRes.status,
          publicId: portalRes.public_id || clean,
          revokedAt: portalRes.revoked_at || null,
          revocationReason: portalRes.revocation_reason || null,
          publicFields: {
            publicId: portalRes.public_id || clean,
            recipientName: portalRes.recipient_name || '',
            category: portalRes.category || 'Participation',
            teamDisplay: teamDisp,
            issueDate: portalRes.issue_date || 'Dec 16, 2026',
            eventName: portalRes.event_name || 'Prompt to Product',
          },
          branding: {
            issuerName: portalRes.event_name || 'Prompt to Product',
            accentColor: '#34A853',
            validBadgeLabel: 'Verified Certificate',
            fields: [
              { key: 'publicId', label: 'Certificate ID', visible: true, order: 1 },
              { key: 'recipientName', label: 'Recipient Name', visible: true, order: 2 },
              { key: 'category', label: 'Certificate Type', visible: true, order: 3 },
              { key: 'teamDisplay', label: 'Team Name', visible: true, order: 4 },
              { key: 'issueDate', label: 'Issue Date', visible: true, order: 5 },
            ],
          },
        });
        return;
      }
      const res = await certificatesApi.verifyCredential(clean);
      setResult(res);
    } finally {
      setLoading(false);
    }
  }, []);

  const runTeamLookup = useCallback(async (rawTeamCode: string) => {
    const clean = rawTeamCode.trim().toUpperCase();
    if (!clean) return;
    setResult(null);
    setLoading(true);
    try {
      if (!isSupabaseConfigured || !supabase) {
        setTeamResult({ ok: false, error: 'Verification service is not configured.' });
        return;
      }
      const { data, error } = await supabase.rpc('ptp_verify_team', {
        p_team_code: clean,
      });
      if (error || !data) {
        setTeamResult({ ok: false, error: error?.message || 'Team not found.' });
        return;
      }
      setTeamResult(data as TeamVerifyResponse);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialTeam.trim()) {
      void runTeamLookup(initialTeam);
    } else if (initialId.trim()) {
      void runLookup(initialId);
    }
  }, [initialId, initialTeam, runLookup, runTeamLookup]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const clean = inputId.trim();
    if (!clean) return;
    setSearchParams({ id: clean });
    void runLookup(clean);
  };

  const branding = result?.branding;
  const issuerName = branding?.issuerName || 'Prompt to Product';
  const safeLogoUrl =
    branding?.logoUrl && branding.logoUrl.startsWith('https://') ? branding.logoUrl : null;
  const heading = branding?.heading || 'Certificate Verification';
  const subtitle =
    branding?.subtitle ||
    'Verify any Prompt to Product certificate using its unique Certificate ID or scanned QR link. No sign-in is required.';
  const validBadgeLabel = branding?.validBadgeLabel || 'VERIFIED';
  const validMessage =
    branding?.validMessage ||
    'This certificate is authentic and was issued for Prompt to Product 2026.';
  const revokedMessage =
    branding?.revokedMessage || 'This certificate has been revoked by the event organizers.';
  const notFoundMessage =
    branding?.notFoundMessage || 'No certificate matches this ID. Check the ID and try again.';
  const footerText = branding?.footerText || 'Prompt to Product';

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

        {teamResult?.ok && teamResult.team_name && (
          <section className="overflow-hidden rounded-2xl border border-emerald-200 bg-white shadow-xs">
            <div className="flex items-start justify-between gap-3 border-b border-emerald-100 bg-emerald-50 p-5">
              <div className="flex items-start gap-3">
                <Users className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" />
                <div>
                  <p className="text-sm font-bold tracking-wide text-emerald-950">VERIFIED TEAM</p>
                  <p className="mt-0.5 text-sm text-emerald-900">
                    Official Prompt to Product 2026 registered team pass.
                  </p>
                </div>
              </div>
              <span className="shrink-0 rounded-full border border-emerald-300 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                {teamResult.is_formed ? 'LOCKED' : 'DRAFT'}
              </span>
            </div>

            <dl className="divide-y divide-slate-100">
              <div className="px-5 py-3.5">
                <dt className="text-xs font-medium text-slate-500">Team Name</dt>
                <dd className="mt-0.5 text-base font-bold text-slate-900">{teamResult.team_name}</dd>
              </div>
              <div className="grid grid-cols-2 divide-x divide-slate-100">
                <div className="px-5 py-3.5">
                  <dt className="text-xs font-medium text-slate-500">Team Code</dt>
                  <dd className="mt-0.5 font-mono text-sm font-semibold text-slate-900">
                    {teamResult.team_code}
                  </dd>
                </div>
                <div className="px-5 py-3.5">
                  <dt className="text-xs font-medium text-slate-500">Team Lead</dt>
                  <dd className="mt-0.5 text-sm font-semibold text-slate-900">
                    {teamResult.leader_name || '—'}
                  </dd>
                </div>
              </div>
              {teamResult.problem_code && (
                <div className="px-5 py-3.5">
                  <dt className="text-xs font-medium text-slate-500">Problem Statement</dt>
                  <dd className="mt-0.5 text-sm font-semibold text-slate-900">
                    <span className="font-mono text-blue-700">{teamResult.problem_code}</span>{' '}
                    {teamResult.problem_title}
                  </dd>
                  {teamResult.domain && (
                    <p className="mt-0.5 text-xs text-slate-500">{teamResult.domain}</p>
                  )}
                </div>
              )}
              <div className="px-5 py-3.5">
                <dt className="mb-2 text-xs font-medium text-slate-500">
                  Team Members ({teamResult.members?.length ?? 0})
                </dt>
                <dd className="space-y-1.5">
                  {(teamResult.members ?? []).map((m, idx) => (
                    <div
                      key={`${m.roll_no ?? idx}-${m.name}`}
                      className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-slate-900">{m.name}</span>
                        {m.branch && <span className="ml-2 text-slate-500">{m.branch}</span>}
                      </div>
                      <span className="font-mono text-slate-600">{m.roll_no || '—'}</span>
                    </div>
                  ))}
                </dd>
              </div>
            </dl>
          </section>
        )}

        {teamResult && !teamResult.ok && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-slate-500" />
            <div>
              <p className="text-sm font-bold text-slate-900">TEAM NOT FOUND</p>
              <p className="mt-0.5 text-sm text-slate-600">
                {teamResult.error || 'No team matches this Team Code.'}
              </p>
            </div>
          </section>
        )}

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
