import { CheckCircle2, Clock, Lock, RefreshCw, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { QrCodeSvg } from '../../components/QrCodeSvg';
import type { HackerApplication, TeamDetails } from '../../types/auth';
import { attendanceApi } from './attendanceApi';
import type { ParticipantSessionStatus } from './types';

interface ParticipantAttendancePassProps {
  application: HackerApplication;
  team: TeamDetails | null;
}

export function ParticipantAttendancePass({
  application,
  team,
}: ParticipantAttendancePassProps) {
  const configured = attendanceApi.isConfigured();

  const [activeQrTab, setActiveQrTab] = useState<'checkin' | 'p1' | 'p2'>('checkin');
  const [selectedMemberRoll, setSelectedMemberRoll] = useState<string>(
    () => application.rollNo || team?.members[0]?.rollNo || '',
  );
  const memberQrCacheRef = useRef<Record<string, string>>({});
  const [payload, setPayload] = useState<string | null>(null);
  const [minting, setMinting] = useState(false);
  const [mintError, setMintError] = useState<string | null>(null);

  const [sessions, setSessions] = useState<ParticipantSessionStatus[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(false);

  const mintInFlightRef = useRef(false);

  const selectedMember =
    team?.members.find((m) => m.rollNo === selectedMemberRoll) ??
    team?.members[0] ??
    null;

  const matchedSession = sessions.find((s) => {
    const n = s.name.toLowerCase();
    if (activeQrTab === 'checkin') return n.includes('primary') || n.includes('check-in') && !n.includes('morning') && !n.includes('afternoon');
    if (activeQrTab === 'p1') return n.includes('morning') || n.includes('p1');
    return n.includes('afternoon') || n.includes('p2');
  });

  const nowMs = Date.now();
  const isTabWindowOpen = matchedSession
    ? matchedSession.sessionState === 'open' &&
      nowMs >= new Date(matchedSession.opensAt).getTime() &&
      nowMs <= new Date(matchedSession.closesAt).getTime()
    : true;

  const windowScheduleLabel =
    activeQrTab === 'checkin'
      ? '16 Dec 2026 · 9:00 AM – 12:00 PM'
      : activeQrTab === 'p1'
        ? '16 Dec 2026 · 11:00 AM – 12:25 PM'
        : '16 Dec 2026 · 1:00 PM – 3:30 PM';

  const selectedMemberRollKey = selectedMember?.rollNo ?? '';
  const selectedMemberEmailKey = selectedMember?.email ?? '';
  const teamCodeKey = team?.teamCode ?? '';

  const refreshPass = useCallback(async (forceRefresh = false) => {
    if (!configured || mintInFlightRef.current) return;

    const targetRoll = selectedMemberRollKey || application.rollNo || 'self';
    if (!forceRefresh && memberQrCacheRef.current[targetRoll]) {
      setPayload(memberQrCacheRef.current[targetRoll]);
      setMintError(null);
      return;
    }

    mintInFlightRef.current = true;
    setMinting(true);
    setMintError(null);

    try {
      const isSelf =
        !selectedMemberRollKey ||
        (selectedMemberEmailKey &&
          selectedMemberEmailKey.toLowerCase() === (application.email ?? '').toLowerCase()) ||
        (Boolean(application.rollNo) &&
          selectedMemberRollKey.toLowerCase() === (application.rollNo ?? '').toLowerCase());

      const res =
        teamCodeKey && !isSelf
          ? await attendanceApi.mintTeamMemberQr(teamCodeKey, selectedMemberRollKey)
          : await attendanceApi.mintAttendanceToken();

      if (!res.ok) {
        const friendly =
          res.error.includes('schema cache') || res.error.includes('ptp_mint_team_member_qr')
            ? 'Run the latest SQL migration in Supabase SQL Editor to enable individual member QR passes.'
            : res.error;
        setMintError(friendly);
        return;
      }
      memberQrCacheRef.current[targetRoll] = res.payload;
      setPayload(res.payload);
    } catch (err) {
      setMintError(
        err instanceof Error ? err.message : 'Network slow or interrupted. Tap Refresh to retry.',
      );
    } finally {
      setMinting(false);
      mintInFlightRef.current = false;
    }
  }, [
    configured,
    selectedMemberRollKey,
    selectedMemberEmailKey,
    application.rollNo,
    application.email,
    teamCodeKey,
  ]);

  const loadSessionStatus = useCallback(async () => {
    if (!configured) return;
    setLoadingSessions(true);
    try {
      const res = await attendanceApi.getMyAttendanceStatus();
      if (res.ok && Array.isArray(res.sessions)) {
        setSessions(res.sessions);
      }
    } catch {
      // Non-fatal on slow mobile connections
    } finally {
      setLoadingSessions(false);
    }
  }, [configured]);

  useEffect(() => {
    if (!configured) return;
    void refreshPass();
  }, [configured, refreshPass]);

  useEffect(() => {
    if (!configured) return;
    void loadSessionStatus();
  }, [configured, loadSessionStatus]);

  if (!configured) {
    return (
      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200">
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <div>
            <p className="font-semibold text-amber-100">Live Attendance Pass Unavailable</p>
            <p className="mt-1 text-amber-200/80">
              Supabase environment variables are not configured. Connect your staging Supabase
              project to mint rotating server-signed attendance QR passes.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-12">
      {/* Rotating QR Pass */}
      <div className="flex flex-col items-center justify-between rounded-xl border border-[#222] bg-[#0b0b0b] p-5 text-center lg:col-span-5">
        <div className="w-full">
          <div className="mb-3 grid grid-cols-3 gap-1 rounded-lg border border-[#222] bg-black p-1">
            {(
              [
                { id: 'checkin', label: 'Check-in QR' },
                { id: 'p1', label: 'P1 Attendance' },
                { id: 'p2', label: 'P2 Attendance' },
              ] as const
            ).map((tabItem) => (
              <button
                key={tabItem.id}
                type="button"
                onClick={() => setActiveQrTab(tabItem.id)}
                className={`rounded-md px-2 py-1.5 text-[11px] font-semibold transition cursor-pointer ${
                  activeQrTab === tabItem.id
                    ? 'bg-[#ededed] text-black'
                    : 'text-[#888] hover:text-white'
                }`}
              >
                {tabItem.label}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              {activeQrTab === 'checkin'
                ? 'Primary Check-in Pass'
                : activeQrTab === 'p1'
                  ? 'Phase 1 Attendance Pass'
                  : 'Phase 2 Attendance Pass'}
            </span>
            <span className="font-mono text-xs font-semibold text-emerald-300">
              {activeQrTab === 'checkin' && team ? team.teamCode : 'Active · No Expiry'}
            </span>
          </div>

          {activeQrTab !== 'checkin' && team && team.members.length > 0 && (
            <div className="mt-3 text-left">
              <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#888]">
                Select Participant
              </p>
              <div className="flex flex-wrap gap-1.5">
                {team.members.map((m) => {
                  const isActive = (selectedMember?.rollNo ?? '') === m.rollNo;
                  return (
                    <button
                      key={m.rollNo || m.name}
                      type="button"
                      onClick={() => setSelectedMemberRoll(m.rollNo)}
                      className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${
                        isActive
                          ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200'
                          : 'border-[#2a2a2a] bg-[#121212] text-[#aaa] hover:border-[#444] hover:text-white'
                      }`}
                    >
                      {m.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-4 text-left">
            <p className="truncate text-base font-bold text-white">
              {activeQrTab === 'checkin' && team
                ? team.teamName
                : selectedMember?.name ?? application.name}
            </p>
            <p className="text-xs text-[#888]">
              {activeQrTab === 'checkin' && team
                ? `Team Check-in (${team.teamCode}) · ${team.members.length} members`
                : `${selectedMember?.rollNo || application.rollNo || 'No Roll No'}${
                    team ? ` · ${team.teamName} (${team.teamCode})` : ''
                  }`}
            </p>
          </div>
        </div>

        <div className="my-5 flex flex-col items-center justify-center">
          {!isTabWindowOpen ? (
            <div className="flex h-[200px] w-[220px] flex-col items-center justify-center rounded-xl border border-amber-500/30 bg-[#121212] p-4 text-center">
              <Lock className="mb-2 h-7 w-7 text-amber-400" />
              <p className="text-xs font-semibold text-white">QR Not Active Yet</p>
              <p className="mt-1 text-[11px] text-[#999]">Valid only during:</p>
              <p className="mt-0.5 text-[11px] font-medium text-amber-300">{windowScheduleLabel}</p>
            </div>
          ) : activeQrTab === 'checkin' && team ? (
            <div className="rounded-xl border border-[#333] bg-white p-3 shadow-sm">
              <QrCodeSvg value={`PTP:TEAM:v1:${team.teamCode}`} size={176} />
            </div>
          ) : payload && !mintError ? (
            <div className="rounded-xl border border-[#333] bg-white p-3 shadow-sm">
              <QrCodeSvg value={payload} size={176} />
            </div>
          ) : (
            <div className="flex h-[200px] w-[200px] items-center justify-center rounded-xl border border-[#2a2a2a] bg-[#141414] p-4 text-xs text-[#888]">
              {minting ? 'Minting secure pass...' : mintError || 'Pass unavailable'}
            </div>
          )}
        </div>

        <div className="w-full space-y-2">
          {mintError && (
            <p className="rounded-md border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs text-rose-300">
              {mintError}
            </p>
          )}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => void refreshPass(true)}
              disabled={minting}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-[#333] bg-[#141414] px-3 py-2 text-xs font-semibold text-white transition hover:border-[#555] hover:bg-[#1c1c1c] disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${minting ? 'animate-spin' : ''}`} />
              Regenerate QR
            </button>
            <button
              type="button"
              onClick={() => void loadSessionStatus()}
              disabled={loadingSessions}
              className="inline-flex items-center justify-center rounded-md border border-[#333] bg-black px-3 py-2 text-xs font-medium text-[#aaa] transition hover:border-[#555] hover:text-white cursor-pointer"
            >
              Sync Status
            </button>
          </div>
          <p className="text-[11px] text-[#666]">
            Permanent attendance QR (no expiry). Present this QR at the check-in desk.
          </p>
        </div>
      </div>

      {/* Live Session Status */}
      <div className="rounded-xl border border-[#222] bg-[#0b0b0b] p-5 lg:col-span-7">
        <div className="mb-4 flex items-center justify-between border-b border-[#222] pb-3">
          <div>
            <h4 className="text-sm font-bold text-white">Event Attendance Sessions</h4>
            <p className="text-xs text-[#888]">
              Verified server-side check-ins for Prompt to Product (PTP-2026)
            </p>
          </div>
          <span className="rounded-md border border-[#333] bg-black px-2.5 py-1 text-xs font-semibold text-white">
            {sessions.filter((s) => s.checkedIn).length} / {sessions.length} Verified
          </span>
        </div>

        {sessions.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[#2a2a2a] p-6 text-center text-xs text-[#888]">
            {loadingSessions ? 'Loading attendance sessions...' : 'No attendance sessions configured yet.'}
          </div>
        ) : (
          <div className="space-y-2.5">
            {sessions.map((session) => {
              const targetTab: 'checkin' | 'p1' | 'p2' = /p1|phase\s*1|morning/i.test(
                session.name,
              )
                ? 'p1'
                : /p2|phase\s*2|afternoon/i.test(session.name)
                  ? 'p2'
                  : 'checkin';
              const isSelected = activeQrTab === targetTab;
              return (
              <button
                key={session.sessionId}
                type="button"
                onClick={() => setActiveQrTab(targetTab)}
                className={`flex w-full flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3 text-left transition cursor-pointer ${
                  isSelected
                    ? 'border-emerald-500/40 bg-[#151a17]'
                    : 'border-[#222] bg-[#121212] hover:border-[#333]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-full border ${
                      session.checkedIn
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                        : 'border-[#333] bg-black text-[#777]'
                    }`}
                  >
                    {session.checkedIn ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : (
                      <Clock className="h-4 w-4" />
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">{session.name}</p>
                    <p className="text-[11px] text-[#888]">
                      {new Date(session.opensAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}{' '}
                      –{' '}
                      {new Date(session.closesAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}{' '}
                      · Session {session.sessionState}
                    </p>
                  </div>
                </div>

                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${
                    session.checkedIn
                      ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                      : session.sessionState === 'open'
                        ? 'border-amber-500/30 bg-amber-500/15 text-amber-300'
                        : 'border-[#333] bg-black text-[#888]'
                  }`}
                >
                  {session.checkedIn
                    ? `Present${
                        session.markedAt
                          ? ` · ${new Date(session.markedAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}`
                          : ''
                      }`
                    : session.sessionState === 'open'
                      ? 'Open · Pending'
                      : session.sessionState}
                </span>
              </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
