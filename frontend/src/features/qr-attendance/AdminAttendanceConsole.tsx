import { Html5Qrcode } from 'html5-qrcode';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  Download,
  History,
  Lock,
  Play,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
} from '../../components/ui/primitives';
import { useToast } from '../../components/ui/toast';
import { attendanceApi } from './attendanceApi';
import {
  downloadAttendanceSignSheetPdf,
  downloadSessionAttendancePdf,
} from './attendanceSignSheetPdf';
import { exportAttendancePdf, exportAttendanceXlsx, parseTeamQrPayload } from './attendanceUtils';
import type {
  AttendanceParticipantOption,
  AttendanceRecordRow,
  AttendanceSession,
  ResolveQrResponse,
} from './types';

const SCANNER_REGION_ID = 'ptp-qr-scanner-region';

export function AdminAttendanceConsole() {
  const { toast } = useToast();
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const scanLockRef = useRef(false);
  const markInFlightRef = useRef(false);

  const [sessions, setSessions] = useState<AttendanceSession[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string>('');
  const [records, setRecords] = useState<AttendanceRecordRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [downloadingSignSheet, setDownloadingSignSheet] = useState(false);

  // Camera & Scan state
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [autoMark, setAutoMark] = useState(false);
  const [manualPayload, setManualPayload] = useState('');
  const [pendingPayload, setPendingPayload] = useState<string | null>(null);
  const [resolvedPreview, setResolvedPreview] = useState<ResolveQrResponse | null>(null);
  const [resolvedTeamPreview, setResolvedTeamPreview] = useState<{
    teamId: string;
    teamName: string;
    teamCode: string;
    totalMembers: number;
    alreadyEnteredCount: number;
    allEntered: boolean;
  } | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [marking, setMarking] = useState(false);

  // Session creation state
  const [showCreateSession, setShowCreateSession] = useState(false);
  const [newSessionName, setNewSessionName] = useState('');
  const [newOpensAt, setNewOpensAt] = useState('');
  const [newClosesAt, setNewClosesAt] = useState('');

  // Manual lookup fallback state
  const [manualSearch, setManualSearch] = useState('');
  const [manualCandidates, setManualCandidates] = useState<AttendanceParticipantOption[]>([]);
  const [manualReason, setManualReason] = useState('');

  // History & Correction state
  const [historySearch, setHistorySearch] = useState('');
  const [correctingRow, setCorrectingRow] = useState<AttendanceRecordRow | null>(null);
  const [correctionReason, setCorrectionReason] = useState('');

  const selectedSession = useMemo(
    () => sessions.find((s) => s.id === selectedSessionId) ?? null,
    [sessions, selectedSessionId],
  );

  const lastScannedRef = useRef<{ text: string; at: number }>({ text: '', at: 0 });

  const stopCamera = useCallback(async () => {
    const instance = scannerRef.current;
    scannerRef.current = null;
    if (instance) {
      try {
        if (instance.isScanning) {
          await instance.stop();
        }
      } catch {
        // Ignore stop errors if already stopped
      }
      try {
        instance.clear();
      } catch {
        // Ignore DOM clear errors
      }
    }
    setCameraActive(false);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [sessionList, recordList] = await Promise.all([
        attendanceApi.listSessions(),
        attendanceApi.listRecords(),
      ]);
      setSessions(sessionList);
      setRecords(recordList);
      setSelectedSessionId((prev) => {
        if (prev && sessionList.some((s) => s.id === prev)) return prev;
        const openSession = sessionList.find((s) => s.state === 'open');
        return openSession?.id ?? sessionList[0]?.id ?? '';
      });
    } catch (err) {
      toast({
        title: 'Network hiccup loading attendance',
        description: err instanceof Error ? err.message : 'Tap Refresh to retry.',
        type: 'warning',
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadData();
    return () => {
      void stopCamera();
    };
  }, [loadData, stopCamera]);

  // Search participants for manual fallback
  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      void attendanceApi.searchParticipants(manualSearch).then((rows) => {
        if (active) setManualCandidates(rows);
      });
    }, 200);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [manualSearch]);

  const handleMarkQr = useCallback(
    async (payloadToMark: string) => {
      if (!selectedSessionId || markInFlightRef.current) return;
      markInFlightRef.current = true;
      setMarking(true);
      try {
        const res = await attendanceApi.markAttendance({
          sessionId: selectedSessionId,
          source: 'qr',
          payload: payloadToMark,
        });
        if (!res.ok) {
          setScanError(res.error);
          toast({ title: 'Attendance failed', description: res.error, type: 'error' });
          return;
        }
        if (res.status === 'already_marked') {
          toast({
            title: 'Already marked',
            description: `${res.participant.name} was already checked in for this session.`,
            type: 'warning',
          });
        } else {
          toast({
            title: 'Attendance marked',
            description: `${res.participant.name} (${res.participant.rollNo}) marked present.`,
            type: 'success',
          });
        }
        setResolvedPreview(null);
        setPendingPayload(null);
        setManualPayload('');
        await loadData();
      } finally {
        setMarking(false);
        markInFlightRef.current = false;
        scanLockRef.current = false;
      }
    },
    [selectedSessionId, toast, loadData],
  );

  const handleMarkTeamEntry = useCallback(
    async (payloadToMark: string) => {
      if (!selectedSessionId || markInFlightRef.current) return;
      markInFlightRef.current = true;
      setMarking(true);
      try {
        const res = await attendanceApi.markTeamEntryByQr(selectedSessionId, payloadToMark);
        if (!res.ok) {
          setScanError(res.error);
          toast({ title: 'Team entry failed', description: res.error, type: 'error' });
          return;
        }
        toast({
          title: 'Team Entry Completed',
          description: `${res.teamName} (${res.teamCode}) — ${res.markedCount} marked, ${res.alreadyMarkedCount} already entered.`,
          type: 'success',
        });
        setResolvedTeamPreview(null);
        setPendingPayload(null);
        setManualPayload('');
        await loadData();
      } finally {
        setMarking(false);
        markInFlightRef.current = false;
        scanLockRef.current = false;
      }
    },
    [selectedSessionId, toast, loadData],
  );

  const handleDecodedPayload = useCallback(
    async (raw: string) => {
      const trimmed = raw.trim();
      if (!trimmed || !selectedSessionId || scanLockRef.current) return;

      // Debounce identical QR scans within 2.5 seconds while camera stays live
      const now = Date.now();
      if (
        lastScannedRef.current.text === trimmed &&
        now - lastScannedRef.current.at < 2500
      ) {
        return;
      }
      lastScannedRef.current = { text: trimmed, at: now };

      scanLockRef.current = true;
      setScanError(null);
      setResolvedPreview(null);
      setResolvedTeamPreview(null);

      try {
        const teamParsed = parseTeamQrPayload(trimmed);
        if (teamParsed.valid) {
          const teamRes = await attendanceApi.resolveTeamQr(selectedSessionId, trimmed);
          if (!teamRes.ok) {
            setScanError(`${teamRes.code}: ${teamRes.error}`);
            toast({ title: 'Team scan rejected', description: teamRes.error, type: 'error' });
            scanLockRef.current = false;
            return;
          }
          setPendingPayload(trimmed);
          setResolvedTeamPreview(teamRes);
          if (teamRes.allEntered) {
            toast({
              title: 'Team already entered',
              description: `${teamRes.teamName} (${teamRes.teamCode}) already completed check-in.`,
              type: 'warning',
            });
            scanLockRef.current = false;
            return;
          }
          if (autoMark) {
            await handleMarkTeamEntry(trimmed);
          } else {
            scanLockRef.current = false;
          }
          return;
        }

        const res = await attendanceApi.resolveAttendanceQr(selectedSessionId, trimmed);
        if (!res.ok) {
          setScanError(`${res.code}: ${res.error}`);
          toast({ title: 'Scan rejected', description: res.error, type: 'error' });
          scanLockRef.current = false;
          return;
        }

        setPendingPayload(trimmed);
        setResolvedPreview(res);

        if (res.alreadyMarked) {
          toast({
            title: 'Already marked',
            description: `${res.displayName} is already checked in for this session.`,
            type: 'warning',
          });
          scanLockRef.current = false;
          return;
        }

        if (autoMark) {
          await handleMarkQr(trimmed);
        } else {
          scanLockRef.current = false;
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Network error while verifying QR.';
        setScanError(msg);
        toast({ title: 'Verification error', description: msg, type: 'error' });
        scanLockRef.current = false;
      }
    },
    [selectedSessionId, toast, autoMark, handleMarkQr, handleMarkTeamEntry],
  );

  const startCamera = async () => {
    if (!selectedSessionId) {
      toast({ title: 'Select a session', description: 'Choose an open session first.', type: 'warning' });
      return;
    }
    setCameraError(null);
    setScanError(null);
    await stopCamera();
    try {
      const scanner = new Html5Qrcode(SCANNER_REGION_ID);
      scannerRef.current = scanner;
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 230, height: 230 } },
        (decodedText) => {
          // Defer outside Html5Qrcode's internal frame callback to prevent DOM/state exceptions
          window.setTimeout(() => {
            void handleDecodedPayload(decodedText);
          }, 0);
        },
        () => {
          // Ignore per-frame decode misses
        },
      );
      setCameraActive(true);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Camera permission denied or unavailable. Use manual lookup with reason below.';
      setCameraError(msg);
      setCameraActive(false);
    }
  };

  const handleSessionStateChange = async (sessionId: string, action: 'open' | 'close') => {
    const res = await attendanceApi.manageSession({ action, sessionId });
    if (!res.ok) {
      toast({ title: 'Session update failed', description: res.error, type: 'error' });
      return;
    }
    toast({ title: `Session ${action === 'open' ? 'opened' : 'closed'}`, type: 'success' });
    await loadData();
  };

  const handleCreateSession = async () => {
    if (!newSessionName.trim() || !newOpensAt || !newClosesAt) {
      toast({ title: 'Missing fields', description: 'Provide name, open time, and close time.', type: 'warning' });
      return;
    }
    const res = await attendanceApi.manageSession({
      action: 'create',
      name: newSessionName.trim(),
      opensAt: new Date(newOpensAt).toISOString(),
      closesAt: new Date(newClosesAt).toISOString(),
    });
    if (!res.ok) {
      toast({ title: 'Create session failed', description: res.error, type: 'error' });
      return;
    }
    toast({ title: 'Session created', description: res.session.name, type: 'success' });
    setShowCreateSession(false);
    setNewSessionName('');
    await loadData();
  };

  const handleManualMark = async (participant: AttendanceParticipantOption) => {
    if (!selectedSessionId) return;
    if (manualReason.trim().length < 3) {
      toast({
        title: 'Reason required',
        description: 'Enter a brief reason (min 3 characters) for manual attendance.',
        type: 'warning',
      });
      return;
    }
    const res = await attendanceApi.markAttendance({
      sessionId: selectedSessionId,
      source: 'manual',
      participantId: participant.id,
      reason: manualReason.trim(),
    });
    if (!res.ok) {
      toast({ title: 'Manual mark failed', description: res.error, type: 'error' });
      return;
    }
    toast({
      title: res.status === 'already_marked' ? 'Already marked' : 'Manual attendance marked',
      description: `${participant.name} (${participant.roll_no})`,
      type: res.status === 'already_marked' ? 'warning' : 'success',
    });
    setManualReason('');
    await loadData();
  };

  const handleSubmitCorrection = async () => {
    if (!correctingRow) return;
    if (correctionReason.trim().length < 3) {
      toast({ title: 'Reason required', description: 'Correction reason is mandatory.', type: 'warning' });
      return;
    }
    const nextState = correctingRow.state === 'present' ? 'revoked' : 'present';
    const res = await attendanceApi.correctAttendance({
      recordId: correctingRow.id,
      newState: nextState,
      reason: correctionReason.trim(),
    });
    if (!res.ok) {
      toast({ title: 'Correction failed', description: res.error, type: 'error' });
      return;
    }
    toast({
      title: 'Attendance corrected',
      description: `${correctingRow.participant_name} marked ${nextState}.`,
      type: 'success',
    });
    setCorrectingRow(null);
    setCorrectionReason('');
    await loadData();
  };

  const sessionRecords = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return records.filter((r) => {
      if (selectedSessionId && r.session_id !== selectedSessionId) return false;
      if (!q) return true;
      return (
        r.participant_name.toLowerCase().includes(q) ||
        r.roll_no.toLowerCase().includes(q) ||
        (r.team_name ?? '').toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q)
      );
    });
  }, [records, selectedSessionId, historySearch]);

  const presentCount = useMemo(
    () => sessionRecords.filter((r) => r.state === 'present').length,
    [sessionRecords],
  );

  return (
    <div className="space-y-6">
      {/* Session Selector & Controls */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Attendance Sessions (PTP-2026)</CardTitle>
            <CardDescription>
              Select an open session to scan participant QR passes or manage session windows.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => void loadData()} disabled={loading}>
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowCreateSession((v) => !v)}
            >
              <Plus className="h-3.5 w-3.5" />
              New Session
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {showCreateSession && (
            <div className="grid gap-3 rounded-lg border border-slate-200 p-3 dark:border-[#222] sm:grid-cols-4">
              <Input
                placeholder="Session name (e.g. Evening Check-in)"
                value={newSessionName}
                onChange={(e) => setNewSessionName(e.target.value)}
              />
              <Input
                type="datetime-local"
                value={newOpensAt}
                onChange={(e) => setNewOpensAt(e.target.value)}
              />
              <Input
                type="datetime-local"
                value={newClosesAt}
                onChange={(e) => setNewClosesAt(e.target.value)}
              />
              <Button onClick={() => void handleCreateSession()}>Create Session</Button>
            </div>
          )}

          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {sessions.map((s) => {
              const active = s.id === selectedSessionId;
              return (
                <div
                  key={s.id}
                  onClick={() => setSelectedSessionId(s.id)}
                  className={`cursor-pointer rounded-xl border p-3.5 transition ${
                    active
                      ? 'border-emerald-500 bg-emerald-500/5'
                      : 'border-slate-200 hover:border-slate-300 dark:border-[#222] dark:hover:border-[#444]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-slate-900 dark:text-white">{s.name}</p>
                    <Badge
                      variant={
                        s.state === 'open' ? 'success' : s.state === 'closed' ? 'default' : 'outline'
                      }
                    >
                      {s.state}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-[#888]">
                    {new Date(s.opens_at).toLocaleString()} –{' '}
                    {new Date(s.closes_at).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                  <div className="mt-3 flex gap-2" onClick={(e) => e.stopPropagation()}>
                    {s.state !== 'open' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void handleSessionStateChange(s.id, 'open')}
                      >
                        <Play className="h-3 w-3" /> Open
                      </Button>
                    )}
                    {s.state === 'open' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void handleSessionStateChange(s.id, 'close')}
                      >
                        <Lock className="h-3 w-3" /> Close
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Scanner & Preview */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <QrCode className="h-5 w-5" />
              Camera QR Scanner
            </CardTitle>
            <CardDescription>
              {selectedSession
                ? `Active session: ${selectedSession.name} (${selectedSession.state})`
                : 'Select a session above'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-2">
                {!cameraActive ? (
                  <Button onClick={() => void startCamera()} disabled={!selectedSessionId}>
                    <Camera className="h-4 w-4" /> Start Camera
                  </Button>
                ) : (
                  <Button variant="outline" onClick={() => void stopCamera()}>
                    <CameraOff className="h-4 w-4" /> Stop Camera
                  </Button>
                )}
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-[#aaa] cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoMark}
                  onChange={(e) => setAutoMark(e.target.checked)}
                  className="accent-emerald-500"
                />
                Auto-mark on valid scan
              </label>
            </div>

            {cameraError && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                <AlertTriangle className="mr-1.5 inline h-4 w-4 text-amber-400" />
                {cameraError}
              </div>
            )}

            <div
              id={SCANNER_REGION_ID}
              className="min-h-[240px] w-full overflow-hidden rounded-xl border border-dashed border-slate-300 bg-black/40 dark:border-[#333]"
            />

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (manualPayload.trim()) void handleDecodedPayload(manualPayload);
              }}
              className="flex gap-2"
            >
              <Input
                placeholder="Or paste QR payload (PTP:ATT:v1:... or PTP:TEAM:v1:...)"
                value={manualPayload}
                onChange={(e) => setManualPayload(e.target.value)}
              />
              <Button type="submit" variant="outline">
                Resolve
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Scan Result Preview + Manual Lookup */}
        <div className="space-y-6 lg:col-span-6">
          <Card>
            <CardHeader>
              <CardTitle>Scan Verification Preview</CardTitle>
            </CardHeader>
            <CardContent>
              {scanError && (
                <div className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{scanError}</span>
                </div>
              )}

              {resolvedTeamPreview ? (
                <div className="space-y-4 rounded-xl border border-slate-200 p-4 dark:border-[#2a2a2a]">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-base font-bold text-slate-900 dark:text-white">
                        {resolvedTeamPreview.teamName}
                      </p>
                      <p className="text-xs font-mono text-emerald-400">
                        {resolvedTeamPreview.teamCode} · {resolvedTeamPreview.totalMembers} Members
                      </p>
                      <p className="mt-1 text-xs text-[#888]">
                        Primary Check-in: {resolvedTeamPreview.alreadyEnteredCount}/
                        {resolvedTeamPreview.totalMembers} entered
                      </p>
                    </div>
                    <Badge variant={resolvedTeamPreview.allEntered ? 'warning' : 'success'}>
                      {resolvedTeamPreview.allEntered ? 'Team Already Entered' : 'Team ID Valid'}
                    </Badge>
                  </div>

                  {!resolvedTeamPreview.allEntered && (
                    <div className="flex gap-2">
                      <Button
                        disabled={marking || !pendingPayload}
                        onClick={() => pendingPayload && void handleMarkTeamEntry(pendingPayload)}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        {marking ? 'Marking Team...' : 'Confirm Team Entry'}
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => {
                          setResolvedTeamPreview(null);
                          setPendingPayload(null);
                        }}
                      >
                        Cancel
                      </Button>
                    </div>
                  )}
                </div>
              ) : resolvedPreview ? (
                <div className="space-y-4 rounded-xl border border-slate-200 p-4 dark:border-[#2a2a2a]">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-base font-bold text-slate-900 dark:text-white">
                        {resolvedPreview.displayName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-[#888]">
                        {resolvedPreview.rollNo}
                        {resolvedPreview.branchSection ? ` · ${resolvedPreview.branchSection}` : ''}
                      </p>
                      {resolvedPreview.teamName && (
                        <p className="mt-1 text-xs text-emerald-400">
                          Team: {resolvedPreview.teamName} ({resolvedPreview.teamCode})
                        </p>
                      )}
                    </div>
                    <Badge variant={resolvedPreview.alreadyMarked ? 'warning' : 'success'}>
                      {resolvedPreview.alreadyMarked ? 'Already Marked' : 'Valid Pass'}
                    </Badge>
                  </div>

                  {resolvedPreview.alreadyMarked ? (
                    <p className="text-xs text-amber-400">
                      Checked in at{' '}
                      {resolvedPreview.markedAt
                        ? new Date(resolvedPreview.markedAt).toLocaleTimeString()
                        : 'earlier'}
                      .
                    </p>
                  ) : (
                    <div className="flex gap-2">
                      <Button
                        disabled={marking || !pendingPayload}
                        onClick={() => pendingPayload && void handleMarkQr(pendingPayload)}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        {marking ? 'Marking...' : 'Confirm Attendance'}
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => {
                          setResolvedPreview(null);
                          setPendingPayload(null);
                        }}
                      >
                        Cancel
                      </Button>
                    </div>
                  )}
                </div>
              ) : (
                !scanError && (
                  <p className="text-xs text-slate-500 dark:text-[#888]">
                    Scan a participant&apos;s live QR pass or Team ID QR to verify before marking.
                  </p>
                )
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <UserCheck className="h-4 w-4" />
                Manual Attendance Fallback (Audited)
              </CardTitle>
              <CardDescription>
                Use only when camera or participant device is unavailable. Reason is mandatory.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Input
                placeholder="Reason (e.g. Phone battery dead, verified college ID)"
                value={manualReason}
                onChange={(e) => setManualReason(e.target.value)}
              />
              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  className="pl-9"
                  placeholder="Search participant by name, roll no, or email..."
                  value={manualSearch}
                  onChange={(e) => setManualSearch(e.target.value)}
                />
              </div>
              <div className="max-h-44 space-y-1.5 overflow-y-auto">
                {manualCandidates.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-[#222]"
                  >
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-white">{p.name}</p>
                      <p className="text-slate-500 dark:text-[#888]">
                        {p.roll_no} · {p.email}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={!selectedSessionId || p.id_card_status === 'revoked'}
                      onClick={() => void handleManualMark(p)}
                    >
                      Mark Present
                    </Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Attendance History, Corrections & Export */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <History className="h-5 w-5" />
              Attendance History ({presentCount} present)
            </CardTitle>
            <CardDescription>
              Audited session check-ins. Corrections require a reason and never delete records.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              className="w-56"
              placeholder="Filter history..."
              value={historySearch}
              onChange={(e) => setHistorySearch(e.target.value)}
            />
            <Button
              variant="outline"
              size="sm"
              disabled={downloadingSignSheet}
              onClick={async () => {
                setDownloadingSignSheet(true);
                try {
                  const { rowCount, teamCount } = await downloadAttendanceSignSheetPdf();
                  toast({
                    title: 'Attendance Sign Sheet Downloaded',
                    description: `Generated PDF for ${rowCount} participants across ${teamCount} complete teams.`,
                    type: 'success',
                  });
                } catch (err) {
                  toast({
                    title: 'Sign Sheet Export Failed',
                    description: err instanceof Error ? err.message : 'Unable to generate PDF.',
                    type: 'error',
                  });
                } finally {
                  setDownloadingSignSheet(false);
                }
              }}
            >
              <Download className="h-3.5 w-3.5" />
              {downloadingSignSheet ? 'Generating...' : 'Sign Sheet (PDF)'}
            </Button>
            {[
              {
                label: 'Check-in',
                matcher: (name: string) =>
                  /check-?in|primary/i.test(name) && !/p1|p2|morning|afternoon/i.test(name),
                slug: 'checkin',
              },
              {
                label: 'P1',
                matcher: (name: string) => /p1|phase\s*1|morning/i.test(name),
                slug: 'p1',
              },
              {
                label: 'P2',
                matcher: (name: string) => /p2|phase\s*2|afternoon/i.test(name),
                slug: 'p2',
              },
            ].map((item) => {
              const targetSession = sessions.find((s) => item.matcher(s.name));
              const targetRows = targetSession
                ? records.filter((r) => r.session_id === targetSession.id)
                : [];
              return (
                <div key={item.slug} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 dark:border-slate-800">
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    {item.label}:
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      exportAttendanceXlsx(targetRows, `ptp-attendance-${item.slug}.xlsx`)
                    }
                  >
                    <Download className="h-3.5 w-3.5" /> Excel
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={async () => {
                      const subtitleMap: Record<
                        string,
                        'Check-in Attendance' | 'Morning Attendance' | 'Afternoon Attendance'
                      > = {
                        checkin: 'Check-in Attendance',
                        p1: 'Morning Attendance',
                        p2: 'Afternoon Attendance',
                      };
                      const subtitle = subtitleMap[item.slug];
                      if (subtitle) {
                        try {
                          const count = await downloadSessionAttendancePdf(targetRows, {
                            subtitle,
                            fileName: `ptp-attendance-${item.slug}.pdf`,
                            sessionLabel: item.label,
                          });
                          toast({
                            title: `${item.label} Attendance PDF Downloaded`,
                            description: `Exported ${count} present ${item.label} records.`,
                            type: 'success',
                          });
                        } catch (err) {
                          toast({
                            title: `${item.label} Export Failed`,
                            description:
                              err instanceof Error ? err.message : 'Unable to generate PDF.',
                            type: 'error',
                          });
                        }
                        return;
                      }
                      exportAttendancePdf(targetRows, `ptp-attendance-${item.slug}.pdf`);
                    }}
                  >
                    <Download className="h-3.5 w-3.5" /> PDF
                  </Button>
                </div>
              );
            })}
          </div>
        </CardHeader>
        <CardContent>
          {correctingRow && (
            <div className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 space-y-3">
              <p className="text-xs font-semibold text-amber-200">
                Audited Correction for {correctingRow.participant_name} ({correctingRow.roll_no}) —
                Current: {correctingRow.state.toUpperCase()} → New:{' '}
                {correctingRow.state === 'present' ? 'REVOKED' : 'PRESENT'}
              </p>
              <div className="flex flex-wrap gap-2">
                <Input
                  className="flex-1 min-w-[240px]"
                  placeholder="Mandatory correction reason..."
                  value={correctionReason}
                  onChange={(e) => setCorrectionReason(e.target.value)}
                />
                <Button size="sm" onClick={() => void handleSubmitCorrection()}>
                  Save Correction
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setCorrectingRow(null);
                    setCorrectionReason('');
                  }}
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-[#222] dark:text-[#888]">
                  <th className="py-2 pr-3">Participant</th>
                  <th className="py-2 pr-3">Roll No</th>
                  <th className="py-2 pr-3">Team</th>
                  <th className="py-2 pr-3">Source</th>
                  <th className="py-2 pr-3">State</th>
                  <th className="py-2 pr-3">Marked At</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1a1a1a]">
                {sessionRecords.map((row) => (
                  <tr key={row.id}>
                    <td className="py-2.5 pr-3 font-medium text-slate-900 dark:text-white">
                      {row.participant_name}
                    </td>
                    <td className="py-2.5 pr-3">{row.roll_no}</td>
                    <td className="py-2.5 pr-3">{row.team_name ?? '—'}</td>
                    <td className="py-2.5 pr-3 uppercase">{row.source}</td>
                    <td className="py-2.5 pr-3">
                      <Badge variant={row.state === 'present' ? 'success' : 'danger'}>
                        {row.state}
                      </Badge>
                    </td>
                    <td className="py-2.5 pr-3">
                      {new Date(row.marked_at).toLocaleString()}
                    </td>
                    <td className="py-2.5 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setCorrectingRow(row);
                          setCorrectionReason('');
                        }}
                      >
                        {row.state === 'present' ? 'Revoke' : 'Restore'}
                      </Button>
                    </td>
                  </tr>
                ))}
                {sessionRecords.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-500 dark:text-[#888]">
                      No attendance records for this session yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
