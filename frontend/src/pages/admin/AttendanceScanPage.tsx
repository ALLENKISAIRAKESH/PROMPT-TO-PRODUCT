import { Html5Qrcode } from 'html5-qrcode';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  Download,
  Info,
  QrCode,
  Search,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AdminAttendanceConsole } from '../../features/qr-attendance/AdminAttendanceConsole';
import { isSupabaseConfigured } from '../../lib/supabase';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
} from '../../components/ui/primitives';
import { useToast } from '../../components/ui/toast';
import { formatTimeOnly, getInitials } from '../../lib/utils';
import {
  attendanceService,
  type CheckedInEntry,
  type ScanOutcome,
} from '../../services/attendanceService';
import { participantsService } from '../../services/participantsService';
import type { ParticipantView } from '../../types/admin';

const SCANNER_REGION_ID = 'pixelhacks-qr-reader';

export function AttendanceScanPage() {
  if (isSupabaseConfigured) {
    return <AdminAttendanceConsole />;
  }

  const { toast } = useToast();
  const scannerRef = useRef<Html5Qrcode | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [qrInput, setQrInput] = useState('');
  const [scanOutcome, setScanOutcome] = useState<ScanOutcome | null>(null);
  const [markingSuccessName, setMarkingSuccessName] = useState<string | null>(null);

  const [manualQuery, setManualQuery] = useState('');
  const [participants, setParticipants] = useState<ParticipantView[]>([]);
  const [checkIns, setCheckIns] = useState<CheckedInEntry[]>([]);
  const [summary, setSummary] = useState(() => attendanceService.getSummary());

  const reload = async () => {
    setParticipants(await participantsService.listParticipants());
    setCheckIns(attendanceService.getLiveCheckIns());
    setSummary(attendanceService.getSummary());
  };

  useEffect(() => {
    void reload();
    const unsub = attendanceService.subscribe(() => {
      void reload();
    });
    return () => {
      unsub();
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => {});
      }
    };
  }, []);

  const handleDecodedCode = (raw: string) => {
    setMarkingSuccessName(null);
    const outcome = attendanceService.lookupByQrOrCode(raw);
    setScanOutcome(outcome);
    if (outcome.status === 'invalid') {
      toast({ title: 'Invalid QR code', description: outcome.message, type: 'error' });
    } else if (outcome.status === 'duplicate') {
      toast({
        title: 'Already checked in',
        description: `${outcome.participant.name} was marked present at ${formatTimeOnly(outcome.markedAt)}.`,
        type: 'warning',
      });
    }
  };

  const startCamera = async () => {
    setCameraError(null);
    try {
      const scanner = new Html5Qrcode(SCANNER_REGION_ID);
      scannerRef.current = scanner;
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 230, height: 230 } },
        (decodedText) => {
          handleDecodedCode(decodedText);
        },
        () => {
          // ignore frame-level decode misses
        },
      );
      setCameraActive(true);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Unable to access camera. You can still scan via code input or manual search.';
      setCameraError(msg);
      setCameraActive(false);
    }
  };

  const stopCamera = async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        scannerRef.current.clear();
      } catch {
        // ignore stop errors
      }
      scannerRef.current = null;
    }
    setCameraActive(false);
  };

  const handleConfirmMarkPresent = async (participant: ParticipantView, method: 'qr' | 'manual') => {
    const res = await attendanceService.markPresent(participant.id, method);
    if (res.alreadyPresent) {
      toast({
        title: 'Duplicate check-in',
        description: `${participant.name} is already marked present.`,
        type: 'warning',
      });
      return;
    }
    setMarkingSuccessName(participant.name);
    setScanOutcome({
      status: 'duplicate',
      participant: res.participant,
      markedAt: res.participant.checked_in_at ?? new Date().toISOString(),
    });
    toast({
      title: 'Attendance marked!',
      description: `${participant.name} checked in via ${method.toUpperCase()}.`,
      type: 'success',
    });
  };

  const manualMatches = useMemo(() => {
    const q = manualQuery.trim().toLowerCase();
    if (!q) return participants.filter((p) => p.attendance_status === 'absent').slice(0, 6);
    return participants
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.roll_no.toLowerCase().includes(q) ||
          p.qr_code.toLowerCase().includes(q),
      )
      .slice(0, 8);
  }, [participants, manualQuery]);

  return (
    <div className="space-y-6">
      {summary.attendanceOptional && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          <div className="flex items-center gap-2">
            <Info className="h-4 w-4 shrink-0" />
            <span>
              <strong>Attendance scanning is currently set to optional</strong>. You can still check
              in participants here.
            </span>
          </div>
        </div>
      )}

      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="success">{summary.present} Present</Badge>
          <Badge variant="warning">{Math.max(0, summary.total - summary.present)} Remaining</Badge>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onClick={() => {
              attendanceService.exportAttendanceExcel(participants, checkIns, 'excel');
              toast({
                title: 'Attendance exported (Excel)',
                description: `Exported ${participants.length} participant attendance records.`,
                type: 'success',
              });
            }}
          >
            <Download className="h-4 w-4" />
            Export Excel
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              attendanceService.exportAttendanceExcel(participants, checkIns, 'pdf');
              toast({
                title: 'Attendance exported (PDF)',
                description: `Exported ${participants.length} participant attendance records.`,
                type: 'success',
              });
            }}
          >
            <Download className="h-4 w-4" />
            Export PDF
          </Button>
        </div>
      </div>

      {/* Counter Banner */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Checked In</p>
              <p className="mt-1 font-display text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                {summary.present} / {summary.total}
              </p>
            </div>
            <UserCheck className="h-8 w-8 text-emerald-500/70" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Attendance Rate</p>
              <p className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white">
                {summary.total > 0 ? Math.round((summary.present / summary.total) * 100) : 0}%
              </p>
            </div>
            <QrCode className="h-8 w-8 text-indigo-500/70" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Remaining</p>
              <p className="mt-1 font-display text-2xl font-bold text-amber-600 dark:text-amber-400">
                {Math.max(0, summary.total - summary.present)}
              </p>
            </div>
            <AlertTriangle className="h-8 w-8 text-amber-500/70" />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Camera QR Scanner Panel */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <div>
                <CardTitle>Camera QR Scanner</CardTitle>
                <CardDescription>Scan a participant&apos;s ID card QR code</CardDescription>
              </div>
              {cameraActive ? (
                <Button variant="danger" size="sm" onClick={() => void stopCamera()}>
                  <CameraOff className="h-4 w-4" />
                  Stop Camera
                </Button>
              ) : (
                <Button size="sm" onClick={() => void startCamera()}>
                  <Camera className="h-4 w-4" />
                  Start Camera
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-950 dark:border-slate-800">
              <div id={SCANNER_REGION_ID} className="min-h-[240px] w-full" />
              {!cameraActive && (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-slate-400">
                  <QrCode className="mb-2 h-10 w-10 text-indigo-400" />
                  <p className="text-sm font-medium text-slate-200">Camera scanner paused</p>
                  <p className="mt-1 max-w-xs text-xs text-slate-400">
                    Click &ldquo;Start Camera&rdquo; on mobile or desktop, or simulate a scan below.
                  </p>
                </div>
              )}
            </div>

            {cameraError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                {cameraError}
              </div>
            )}

            {/* Direct QR code test / USB scanner input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleDecodedCode(qrInput);
              }}
              className="flex gap-2"
            >
              <Input
                value={qrInput}
                onChange={(e) => setQrInput(e.target.value)}
                placeholder="Enter or paste QR code (e.g. PX-QR-0018, PX-QR-0029)"
              />
              <Button type="submit" variant="secondary">
                Lookup
              </Button>
            </form>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
              <span>Quick simulate:</span>
              <button
                type="button"
                onClick={() => handleDecodedCode('PX-QR-0018')}
                className="rounded-md bg-slate-100 px-2 py-0.5 font-mono hover:bg-indigo-100 dark:bg-slate-800 dark:hover:bg-indigo-500/20 cursor-pointer"
              >
                PX-QR-0018 (Absent)
              </button>
              <button
                type="button"
                onClick={() => handleDecodedCode('PX-QR-0001')}
                className="rounded-md bg-slate-100 px-2 py-0.5 font-mono hover:bg-indigo-100 dark:bg-slate-800 dark:hover:bg-indigo-500/20 cursor-pointer"
              >
                PX-QR-0001 (Duplicate)
              </button>
              <button
                type="button"
                onClick={() => handleDecodedCode('PX-INVALID-999')}
                className="rounded-md bg-slate-100 px-2 py-0.5 font-mono hover:bg-rose-100 dark:bg-slate-800 dark:hover:bg-rose-500/20 cursor-pointer"
              >
                Invalid Code
              </button>
            </div>

            {/* Scan Result Card */}
            {scanOutcome && (
              <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
                {markingSuccessName && (
                  <div className="mb-3 flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    {markingSuccessName} marked present!
                  </div>
                )}

                {scanOutcome.status === 'invalid' ? (
                  <div className="flex items-start gap-3 text-rose-600 dark:text-rose-400">
                    <XCircle className="mt-0.5 h-5 w-5 shrink-0" />
                    <div>
                      <p className="text-sm font-semibold">Invalid ID Pass</p>
                      <p className="text-xs opacity-90">{scanOutcome.message}</p>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 font-display text-sm font-bold text-white">
                        {getInitials(scanOutcome.participant.name)}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-semibold text-slate-900 dark:text-white">
                            {scanOutcome.participant.name}
                          </h4>
                          <Badge
                            variant={scanOutcome.status === 'duplicate' ? 'warning' : 'indigo'}
                          >
                            {scanOutcome.status === 'duplicate' ? 'Already Checked In' : 'Verified'}
                          </Badge>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Team: {scanOutcome.participant.team_name ?? 'Unassigned'} •{' '}
                          {scanOutcome.participant.roll_no}
                        </p>
                        {scanOutcome.status === 'duplicate' && (
                          <p className="mt-0.5 text-[11px] text-amber-600 dark:text-amber-400">
                            Checked in at {formatTimeOnly(scanOutcome.markedAt)}
                          </p>
                        )}
                      </div>
                    </div>

                    {scanOutcome.status === 'ready' && (
                      <Button
                        variant="success"
                        onClick={() => void handleConfirmMarkPresent(scanOutcome.participant, 'qr')}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Mark Present
                      </Button>
                    )}
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Manual Fallback + Live Checked-In List */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Manual Check-In Fallback</CardTitle>
              <CardDescription>Search by participant name or roll number</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  value={manualQuery}
                  onChange={(e) => setManualQuery(e.target.value)}
                  placeholder="Search name, roll no (e.g. 1RV23)..."
                  className="pl-9"
                />
              </div>

              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {manualMatches.length === 0 ? (
                  <div className="p-4 text-center text-xs text-slate-500">
                    No matching participants found.
                  </div>
                ) : (
                  manualMatches.map((p) => (
                    <div key={p.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                          {p.name}
                        </p>
                        <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                          {p.roll_no} • {p.team_name ?? 'Unassigned'}
                        </p>
                      </div>
                      {p.attendance_status === 'present' ? (
                        <Badge variant="success">Present</Badge>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void handleConfirmMarkPresent(p, 'manual')}
                        >
                          Mark Present
                        </Button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Live Check-In Log ({checkIns.length})</CardTitle>
              <CardDescription>Most recent venue arrivals</CardDescription>
            </CardHeader>
            <CardContent>
              {checkIns.length === 0 ? (
                <EmptyState
                  icon={<UserCheck className="h-5 w-5" />}
                  title="No check-ins yet"
                  description="Scanned or manually checked-in participants will appear here."
                />
              ) : (
                <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto pr-1 dark:divide-slate-800">
                  {checkIns.map(({ record, participant }) => (
                    <div
                      key={record.id}
                      className="flex items-center justify-between gap-3 py-2.5 first:pt-0"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                          {participant.name}
                        </p>
                        <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                          {participant.team_name ?? 'Solo'} • {participant.roll_no}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Badge variant={record.method === 'qr' ? 'indigo' : 'default'}>
                          {record.method.toUpperCase()}
                        </Badge>
                        <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                          {formatTimeOnly(record.marked_at)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
