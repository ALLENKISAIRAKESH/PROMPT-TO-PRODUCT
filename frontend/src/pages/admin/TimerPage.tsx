import {
  BellRing,
  CheckCircle2,
  Clock,
  Maximize2,
  Megaphone,
  Minimize2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Send,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ConfirmDialog } from '../../components/ui/dialog';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Progress,
  Textarea,
} from '../../components/ui/primitives';
import { useToast } from '../../components/ui/toast';
import { useHackathonTimer } from '../../contexts/TimerContext';
import { formatDateTime, formatDurationHMS } from '../../lib/utils';
import { timerService } from '../../services/timerService';
import type { CheckpointInterval } from '../../types/admin';

export function TimerPage() {
  const { timerState, remainingSeconds } = useHackathonTimer();
  const { toast } = useToast();
  const timerContainerRef = useRef<HTMLDivElement>(null);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [manualHours, setManualHours] = useState(() =>
    Math.floor(timerState.duration_seconds / 3600),
  );
  const [manualMinutes, setManualMinutes] = useState(() =>
    Math.floor((timerState.duration_seconds % 3600) / 60),
  );
  const [manualSeconds, setManualSeconds] = useState(() => timerState.duration_seconds % 60);
  const [customCheckpointMinutes, setCustomCheckpointMinutes] = useState(() =>
    timerState.checkpoint_interval_minutes,
  );
  const [manualCheckpointLabel, setManualCheckpointLabel] = useState('');
  const [manualCheckpointAtMin, setManualCheckpointAtMin] = useState(60);
  const [customStartTime, setCustomStartTime] = useState('');
  const [announcementText, setAnnouncementText] = useState(timerState.announcement);
  const [confirmAction, setConfirmAction] = useState<'start' | 'pause' | 'resume' | 'reset' | null>(
    null,
  );

  useEffect(() => {
    const handleFullscreenChange = () => {
      if (!document.fullscreenElement) {
        setIsFullscreen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen && !document.fullscreenElement) {
        setIsFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isFullscreen]);

  const toggleFullscreen = async () => {
    if (!isFullscreen) {
      setIsFullscreen(true);
      try {
        if (timerContainerRef.current && timerContainerRef.current.requestFullscreen) {
          await timerContainerRef.current.requestFullscreen();
        }
      } catch {
        // Fallback to fixed viewport overlay if native Fullscreen API is blocked
      }
    } else {
      setIsFullscreen(false);
      try {
        if (document.fullscreenElement) {
          await document.exitFullscreen();
        }
      } catch {
        // ignore
      }
    }
  };

  const elapsedSeconds = Math.max(0, timerState.duration_seconds - remainingSeconds);
  const progressPct =
    timerState.duration_seconds > 0
      ? Math.min(100, Math.round((elapsedSeconds / timerState.duration_seconds) * 100))
      : 0;

  const checkpoints = useMemo(() => {
    const intervalMins = Math.max(1, timerState.checkpoint_interval_minutes || 30);
    const intervalSec = intervalMins * 60;
    const total = Math.floor(timerState.duration_seconds / intervalSec);
    return Array.from({ length: total }, (_, idx) => {
      const targetElapsed = (idx + 1) * intervalSec;
      const reached = elapsedSeconds >= targetElapsed;
      const isNext =
        !reached && (idx === 0 || elapsedSeconds >= idx * intervalSec);
      return {
        index: idx + 1,
        atMinute: (idx + 1) * intervalMins,
        remainingAtCheckpoint: Math.max(0, timerState.duration_seconds - targetElapsed),
        reached,
        isNext,
      };
    });
  }, [timerState.checkpoint_interval_minutes, timerState.duration_seconds, elapsedSeconds]);

  const manualTotalSeconds = Math.max(
    10,
    (Math.max(0, Number(manualHours) || 0) * 3600) +
      (Math.max(0, Number(manualMinutes) || 0) * 60) +
      Math.max(0, Number(manualSeconds) || 0),
  );
  const manualCheckpoints = timerState.manual_checkpoints ?? [];

  const executeConfirmedAction = () => {
    const durationSec = manualTotalSeconds;
    if (confirmAction === 'start') {
      const startIso = customStartTime ? new Date(customStartTime).toISOString() : undefined;
      timerService.start(durationSec, startIso);
      toast({
        title: 'Hackathon timer started',
        description: 'Live countdown is now synced across all screens.',
        type: 'success',
      });
    } else if (confirmAction === 'pause') {
      timerService.pause();
      toast({ title: 'Timer paused', description: 'Countdown paused by admin.', type: 'warning' });
    } else if (confirmAction === 'resume') {
      timerService.resume();
      toast({ title: 'Timer resumed', description: 'Countdown is running again.', type: 'success' });
    } else if (confirmAction === 'reset') {
      timerService.reset(durationSec);
      toast({
        title: 'Timer reset',
        description: `Timer reset to ${formatDurationHMS(durationSec)}.`,
        type: 'info',
      });
    }
    setConfirmAction(null);
  };

  const handleBroadcast = (e: FormEvent) => {
    e.preventDefault();
    timerService.broadcastAnnouncement(announcementText);
    toast({
      title: 'Announcement broadcasted',
      description: announcementText.trim()
        ? 'Live banner updated for all participants.'
        : 'Announcement banner cleared.',
      type: 'success',
    });
  };

  const confirmMessages: Record<'start' | 'pause' | 'resume' | 'reset', { title: string; desc: string }> = {
    start: {
      title: 'Start Hackathon Timer?',
      desc: `This will start the ${formatDurationHMS(manualTotalSeconds)} countdown and sync across all participant portals via realtime.`,
    },
    pause: {
      title: 'Pause Hackathon Timer?',
      desc: 'Participants will see the countdown paused until you resume it.',
    },
    resume: {
      title: 'Resume Hackathon Timer?',
      desc: 'The countdown will continue from the remaining time.',
    },
    reset: {
      title: 'Reset Hackathon Timer?',
      desc: `This resets the timer back to ${formatDurationHMS(manualTotalSeconds)} and sets status to idle.`,
    },
  };

  return (
    <div className="space-y-6">
      {/* Main Countdown Display */}
      <div
        ref={timerContainerRef}
        className={
          isFullscreen
            ? 'fixed inset-0 z-50 flex flex-col justify-between bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-950 p-6 text-white sm:p-12'
            : ''
        }
      >
        <Card
          className={
            isFullscreen
              ? 'flex h-full flex-col justify-between border-indigo-500/30 bg-transparent text-white shadow-none'
              : 'overflow-hidden border-indigo-200/80 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white dark:border-indigo-500/30'
          }
        >
          <CardContent
            className={
              isFullscreen
                ? 'flex h-full flex-col justify-between p-4 sm:p-8'
                : 'p-6 sm:p-8'
            }
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Clock className="h-5 w-5 text-cyan-400" />
                <span className="text-xs font-semibold uppercase tracking-widest text-cyan-300">
                  Live Hackathon Clock • Realtime Synced
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <Badge
                  variant={
                    timerState.status === 'running'
                      ? 'success'
                      : timerState.status === 'paused'
                        ? 'warning'
                        : 'default'
                  }
                >
                  {timerState.status.toUpperCase()}
                </Badge>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void toggleFullscreen()}
                  className="border-white/20 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                  title={isFullscreen ? 'Exit Full Screen (Esc)' : 'Enlarge Timer to Full Screen'}
                >
                  {isFullscreen ? (
                    <>
                      <Minimize2 className="h-4 w-4" />
                      Exit Full Screen
                    </>
                  ) : (
                    <>
                      <Maximize2 className="h-4 w-4" />
                      Full Screen
                    </>
                  )}
                </Button>
              </div>
            </div>

            <div className={isFullscreen ? 'my-auto py-8 text-center' : 'my-6 text-center'}>
              <div
                className={`font-display font-bold tracking-wider tabular-nums ${
                  isFullscreen
                    ? 'text-[clamp(4rem,16vw,12rem)] leading-none'
                    : 'text-5xl sm:text-7xl'
                }`}
              >
                {formatDurationHMS(remainingSeconds)}
              </div>
              <p className={`mt-3 text-slate-300 ${isFullscreen ? 'text-base sm:text-lg' : 'text-xs'}`}>
                {progressPct}% elapsed • Checkpoint interval: every{' '}
                {timerState.checkpoint_interval_minutes} min
              </p>

              {isFullscreen && timerState.announcement.trim() && (
                <div className="mx-auto mt-6 flex max-w-2xl items-center justify-center gap-2.5 rounded-2xl border border-cyan-400/30 bg-cyan-500/10 px-5 py-3 text-sm text-cyan-100 sm:text-base">
                  <Megaphone className="h-5 w-5 shrink-0 text-cyan-300" />
                  <span>{timerState.announcement}</span>
                </div>
              )}
            </div>

            <div className="space-y-6">
              <Progress
                value={elapsedSeconds}
                max={timerState.duration_seconds}
                className={isFullscreen ? 'h-3.5 bg-white/10' : 'h-2.5 bg-white/10'}
                barClassName="bg-gradient-to-r from-cyan-400 to-indigo-400"
              />

              <div className="flex flex-wrap items-center justify-center gap-3">
                {timerState.status === 'idle' || timerState.status === 'ended' ? (
                  <Button variant="success" size="lg" onClick={() => setConfirmAction('start')}>
                    <Play className="h-4 w-4" />
                    Start Hackathon
                  </Button>
                ) : timerState.status === 'running' ? (
                  <Button variant="secondary" size="lg" onClick={() => setConfirmAction('pause')}>
                    <Pause className="h-4 w-4" />
                    Pause Timer
                  </Button>
                ) : (
                  <Button variant="success" size="lg" onClick={() => setConfirmAction('resume')}>
                    <Play className="h-4 w-4" />
                    Resume Timer
                  </Button>
                )}

                <Button
                  variant="danger"
                  size="lg"
                  onClick={() => setConfirmAction('reset')}
                >
                  <RotateCcw className="h-4 w-4" />
                  Reset Timer
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Configuration & Announcement */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Timer Configuration</CardTitle>
              <CardDescription>
                Default duration is 6 hours. Checkpoint intervals update participant screens live.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Set Timer Manually (Hours : Minutes : Seconds)
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1.5">
                      <Input
                        type="number"
                        min={0}
                        max={72}
                        step={1}
                        value={manualHours}
                        onChange={(e) => setManualHours(Math.max(0, Number(e.target.value)))}
                        className="w-20 text-center tabular-nums"
                        aria-label="Timer hours"
                      />
                      <span className="text-xs text-slate-500">h</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Input
                        type="number"
                        min={0}
                        max={59}
                        step={1}
                        value={manualMinutes}
                        onChange={(e) =>
                          setManualMinutes(Math.max(0, Math.min(59, Number(e.target.value))))
                        }
                        className="w-20 text-center tabular-nums"
                        aria-label="Timer minutes"
                      />
                      <span className="text-xs text-slate-500">m</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Input
                        type="number"
                        min={0}
                        max={59}
                        step={1}
                        value={manualSeconds}
                        onChange={(e) =>
                          setManualSeconds(Math.max(0, Math.min(59, Number(e.target.value))))
                        }
                        className="w-20 text-center tabular-nums"
                        aria-label="Timer seconds"
                      />
                      <span className="text-xs text-slate-500">s</span>
                    </div>
                    <Button
                      variant="outline"
                      onClick={() => {
                        timerService.setDurationSeconds(manualTotalSeconds);
                        toast({
                          title: 'Manual timer set',
                          description: `Timer duration set to ${formatDurationHMS(manualTotalSeconds)}.`,
                          type: 'success',
                        });
                      }}
                    >
                      Set Timer
                    </Button>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Scheduled Start Date &amp; Time (Auto-starts at exact time)
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <Input
                      type="datetime-local"
                      value={customStartTime}
                      onChange={(e) => setCustomStartTime(e.target.value)}
                      className="flex-1 min-w-[200px]"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setCustomStartTime('2026-12-16T10:00')}
                    >
                      Dec 16, 10:00 AM
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      disabled={!customStartTime}
                      onClick={() => {
                        if (!customStartTime) return;
                        const startIso = new Date(customStartTime).toISOString();
                        timerService.start(manualTotalSeconds, startIso);
                        toast({
                          title: 'Timer scheduled',
                          description: `Countdown will automatically start at ${new Date(
                            customStartTime,
                          ).toLocaleString()}.`,
                          type: 'success',
                        });
                      }}
                    >
                      Schedule Start
                    </Button>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Checkpoint Interval (Visible to Participants)
                </label>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {([15, 30, 45, 60] as CheckpointInterval[]).map((mins) => {
                    const active = timerState.checkpoint_interval_minutes === mins;
                    return (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => {
                          setCustomCheckpointMinutes(mins);
                          timerService.setCheckpointInterval(mins);
                          toast({
                            title: 'Checkpoint interval updated',
                            description: `Participants will see checkpoints every ${mins} minutes.`,
                            type: 'info',
                          });
                        }}
                        className={`rounded-xl border p-2.5 text-left transition cursor-pointer ${
                          active
                            ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300'
                            : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <p className="text-sm font-semibold">{mins} min</p>
                        <p className="text-[11px] opacity-75">
                          {Math.floor(timerState.duration_seconds / (mins * 60))} total
                        </p>
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Input
                    type="number"
                    min={1}
                    max={720}
                    step={1}
                    value={customCheckpointMinutes}
                    onChange={(e) => setCustomCheckpointMinutes(Number(e.target.value))}
                    className="w-36"
                    aria-label="Custom checkpoint interval in minutes"
                  />
                  <span className="text-xs text-slate-500 dark:text-slate-400">minutes</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const updated = timerService.setCheckpointInterval(customCheckpointMinutes);
                      setCustomCheckpointMinutes(updated.checkpoint_interval_minutes);
                      toast({
                        title: 'Checkpoint interval updated',
                        description: `Checkpoints set to every ${updated.checkpoint_interval_minutes} minutes.`,
                        type: 'success',
                      });
                    }}
                  >
                    Apply Custom
                  </Button>
                </div>
              </div>

              {/* Manual Checkpoints */}
              <div className="space-y-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Add Manual Checkpoint
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    value={manualCheckpointLabel}
                    onChange={(e) => setManualCheckpointLabel(e.target.value)}
                    placeholder="Checkpoint title (e.g. Mentor Review)"
                    className="flex-1"
                  />
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      min={0}
                      max={4320}
                      step={1}
                      value={manualCheckpointAtMin}
                      onChange={(e) => setManualCheckpointAtMin(Math.max(0, Number(e.target.value)))}
                      className="w-24 text-center tabular-nums"
                      aria-label="Manual checkpoint at minute"
                    />
                    <span className="text-xs text-slate-500">min</span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        if (!manualCheckpointLabel.trim()) {
                          toast({
                            title: 'Enter a checkpoint title',
                            description: 'Please name your manual checkpoint before adding.',
                            type: 'warning',
                          });
                          return;
                        }
                        timerService.addManualCheckpoint(manualCheckpointLabel, manualCheckpointAtMin);
                        toast({
                          title: 'Manual checkpoint added',
                          description: `${manualCheckpointLabel.trim()} at ${manualCheckpointAtMin}m.`,
                          type: 'success',
                        });
                        setManualCheckpointLabel('');
                      }}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Broadcast announcement */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Megaphone className="h-4 w-4 text-indigo-500" />
                Broadcast Live Announcement
              </CardTitle>
              <CardDescription>
                Push a short notice directly to every participant&apos;s timer banner
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleBroadcast} className="space-y-3">
                <Textarea
                  value={announcementText}
                  onChange={(e) => setAnnouncementText(e.target.value)}
                  placeholder="e.g. Mentor office hours are open at Table 4! Final submissions close at 6:00 PM."
                  rows={3}
                />
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-400">
                    Last sent: {formatDateTime(timerState.announcement_updated_at)}
                  </span>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setAnnouncementText('');
                        timerService.broadcastAnnouncement('');
                        toast({ title: 'Announcement cleared', type: 'info' });
                      }}
                    >
                      Clear
                    </Button>
                    <Button type="submit" size="sm">
                      <Send className="h-3.5 w-3.5" />
                      Broadcast
                    </Button>
                  </div>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>

        {/* Upcoming Checkpoints */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BellRing className="h-4 w-4 text-cyan-500" />
              Checkpoints Schedule ({manualCheckpoints.length + checkpoints.length})
            </CardTitle>
            <CardDescription>
              Manual checkpoints and interval milestones shown on participant dashboards
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
              {manualCheckpoints.map((mcp) => {
                const autoReached = elapsedSeconds >= mcp.at_minutes * 60;
                const isReached = mcp.reached || autoReached;
                return (
                  <div
                    key={mcp.id}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-sm ${
                      isReached
                        ? 'border-emerald-300/70 bg-emerald-50/50 dark:border-emerald-500/30 dark:bg-emerald-500/10'
                        : 'border-indigo-300/70 bg-indigo-50/40 dark:border-indigo-500/30 dark:bg-indigo-500/10'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => timerService.toggleManualCheckpoint(mcp.id)}
                        className="cursor-pointer"
                        title={isReached ? 'Mark as pending' : 'Mark as completed'}
                      >
                        {isReached ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                        ) : (
                          <Clock className="h-4 w-4 text-indigo-500" />
                        )}
                      </button>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-medium text-slate-900 dark:text-white">{mcp.label}</p>
                          <Badge variant="indigo">Manual</Badge>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          At {Math.floor(mcp.at_minutes / 60)}h {mcp.at_minutes % 60}m • Remaining:{' '}
                          {formatDurationHMS(Math.max(0, timerState.duration_seconds - mcp.at_minutes * 60))}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Badge variant={isReached ? 'success' : 'outline'}>
                        {isReached ? 'Completed' : 'Scheduled'}
                      </Badge>
                      <button
                        type="button"
                        onClick={() => timerService.removeManualCheckpoint(mcp.id)}
                        className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400 cursor-pointer"
                        title="Delete manual checkpoint"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}

              {checkpoints.map((cp) => (
                <div
                  key={cp.index}
                  className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-sm ${
                    cp.isNext
                      ? 'border-indigo-400 bg-indigo-50/70 dark:border-indigo-500/40 dark:bg-indigo-500/15'
                      : cp.reached
                        ? 'border-slate-200 bg-slate-50/60 opacity-65 dark:border-slate-800 dark:bg-slate-900/40'
                        : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    {cp.reached ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    ) : (
                      <Clock className="h-4 w-4 text-indigo-500" />
                    )}
                    <div>
                      <p className="font-medium text-slate-900 dark:text-white">
                        Checkpoint #{cp.index}{' '}
                        <span className="text-xs font-normal text-slate-500">
                          (at {Math.floor(cp.atMinute / 60)}h {cp.atMinute % 60}m)
                        </span>
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Remaining at milestone: {formatDurationHMS(cp.remainingAtCheckpoint)}
                      </p>
                    </div>
                  </div>
                  {cp.isNext ? (
                    <Badge variant="indigo">Up Next</Badge>
                  ) : cp.reached ? (
                    <Badge variant="success">Completed</Badge>
                  ) : (
                    <Badge variant="outline">Scheduled</Badge>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        onConfirm={executeConfirmedAction}
        title={confirmAction ? confirmMessages[confirmAction].title : ''}
        description={confirmAction ? confirmMessages[confirmAction].desc : ''}
        confirmLabel="Confirm"
        variant={confirmAction === 'reset' || confirmAction === 'pause' ? 'danger' : 'primary'}
      />
    </div>
  );
}
