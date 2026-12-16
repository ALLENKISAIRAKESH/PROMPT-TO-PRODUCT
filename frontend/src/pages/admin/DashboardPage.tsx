import {
  ArrowLeftRight,
  Database,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  FolderGit2,
  Lightbulb,
  Lock,
  RefreshCw,
  ShieldAlert,
  Unlock,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Progress,
  Skeleton,
} from '../../components/ui/primitives';
import { useHackathonTimer } from '../../contexts/TimerContext';
import {
  checkSupabaseHealth,
  getSupabaseStatus,
  setActiveSupabaseMode,
  subscribeSupabaseStatus,
  triggerBackupServerPull,
  triggerBackupServerPush,
} from '../../lib/supabase';
import {
  dashboardService,
  type DashboardMetrics,
  type ProblemStatementProgressItem,
} from '../../services/dashboardService';
import { emergencyBackupService } from '../../services/emergencyBackupService';
import { supabaseFailoverSync, type FailoverSyncResult } from '../../services/supabaseFailoverSync';
import { timerService } from '../../services/timerService';

interface DomainProgressGroup {
  domain: string;
  teams: number;
  maxTeams: number;
  percent: number;
  isFull: boolean;
  problems: ProblemStatementProgressItem[];
}

function getProgressBarColor(percent: number, isFull: boolean): string {
  if (isFull) return 'bg-rose-500 dark:bg-rose-500';
  if (percent >= 80) return 'bg-amber-500 dark:bg-amber-500';
  return 'bg-indigo-500 dark:bg-indigo-500';
}

export function DashboardPage() {
  const navigate = useNavigate();
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [exportingFormat, setExportingFormat] = useState<'excel' | 'pdf' | null>(null);
  const [dbStatus, setDbStatus] = useState(() => getSupabaseStatus());
  const [syncingDirection, setSyncingDirection] = useState<string | null>(null);
  const [lastSyncInfo, setLastSyncInfo] = useState<FailoverSyncResult | null>(() =>
    supabaseFailoverSync.getLastSync(),
  );
  const { timerState } = useHackathonTimer();
  const attendanceFrozen = Boolean(timerState.attendance_frozen);
  const submissionsFrozen = Boolean(timerState.submissions_frozen);
  const committeeVisible = timerState.committee_visible ?? true;
  const teamEditLocked = Boolean(timerState.team_edit_locked);
  const registrationClosed = Boolean(timerState.registration_closed);

  useEffect(() => {
    const unsub = subscribeSupabaseStatus(() => setDbStatus(getSupabaseStatus()));
    return unsub;
  }, []);

  useEffect(() => {
    setMetrics(dashboardService.getMetrics());
    const unsub = dashboardService.subscribeRealtime(() => {
      setMetrics(dashboardService.getMetrics());
    });
    return unsub;
  }, []);

  const domainGroups = useMemo<DomainProgressGroup[]>(() => {
    if (!metrics) return [];
    const grouped = new Map<string, ProblemStatementProgressItem[]>();
    for (const ps of metrics.problemProgress) {
      const key = ps.domain?.trim() || 'General';
      const list = grouped.get(key) ?? [];
      list.push(ps);
      grouped.set(key, list);
    }

    return Array.from(grouped.entries())
      .map(([domain, problems]) => {
        const teams = problems.reduce((sum, p) => sum + p.teams, 0);
        const maxTeams = problems.reduce((sum, p) => sum + p.maxTeams, 0);
        const percent = maxTeams > 0 ? Math.min(100, Math.round((teams / maxTeams) * 100)) : 0;
        return {
          domain,
          teams,
          maxTeams,
          percent,
          isFull: maxTeams > 0 && teams >= maxTeams,
          problems,
        };
      })
      .sort((a, b) => {
        if (b.teams !== a.teams) return b.teams - a.teams;
        if (b.percent !== a.percent) return b.percent - a.percent;
        return a.domain.localeCompare(b.domain);
      });
  }, [metrics]);

  if (!metrics) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Skeleton key={idx} className="h-28 w-full" />
          ))}
        </div>
        <div className="grid gap-6 md:grid-cols-2">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  const statCards = [
    {
      label: 'Total Registrations',
      value: metrics.totalRegistrations,
      sub: 'Individual hackers registered',
      icon: UserPlus,
      accent: 'text-indigo-600 bg-indigo-50 dark:text-indigo-400 dark:bg-indigo-500/15',
    },
    {
      label: 'Total Teams',
      value: metrics.totalTeams,
      sub: 'Target 4–6 members per team',
      icon: Users,
      accent: 'text-cyan-600 bg-cyan-50 dark:text-cyan-400 dark:bg-cyan-500/15',
    },
    {
      label: 'Participants Present',
      value: metrics.presentCount,
      sub: `Out of ${metrics.totalRegistrations} registered`,
      icon: UserCheck,
      accent: 'text-emerald-600 bg-emerald-50 dark:text-emerald-400 dark:bg-emerald-500/15',
    },
    {
      label: 'Submissions Received',
      value: `${metrics.submissionsReceived} / ${metrics.totalTeams}`,
      sub: `${metrics.pendingSubmissions} teams pending`,
      icon: FolderGit2,
      accent: 'text-violet-600 bg-violet-50 dark:text-violet-400 dark:bg-violet-500/15',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Row 1: Four stat cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.label}>
              <CardContent className="flex items-center justify-between p-5">
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {stat.label}
                  </p>
                  <p className="mt-1.5 font-display text-2xl font-bold tracking-tight tabular-nums text-slate-900 dark:text-white">
                    {stat.value}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{stat.sub}</p>
                </div>
                <div className={`flex h-11 w-11 items-center justify-center rounded-2xl ${stat.accent}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Window Freeze & Section Visibility Controls */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Card>
          <CardContent className="flex items-center justify-between gap-3 p-5">
            <div>
              <div className="flex items-center gap-2">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  Registrations
                </p>
                <Badge variant={registrationClosed ? 'danger' : 'success'}>
                  {registrationClosed ? 'Closed' : 'Open'}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {registrationClosed
                  ? 'New registrations blocked; existing leaders can sign in.'
                  : 'New Team Leaders can register on the landing page.'}
              </p>
            </div>
            <Button
              size="sm"
              className="shrink-0"
              variant={registrationClosed ? 'outline' : 'danger'}
              onClick={() =>
                timerService.setWindowFreeze({ registration_closed: !registrationClosed })
              }
            >
              {registrationClosed ? (
                <>
                  <Unlock className="h-3.5 w-3.5" /> Open
                </>
              ) : (
                <>
                  <Lock className="h-3.5 w-3.5" /> Close
                </>
              )}
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between gap-4 p-5">
            <div>
              <div className="flex items-center gap-2">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  Attendance Window
                </p>
                <Badge variant={attendanceFrozen ? 'danger' : 'success'}>
                  {attendanceFrozen ? 'Frozen' : 'Open'}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {attendanceFrozen
                  ? 'Participants see full-screen Attendance Locked.'
                  : 'Participants can view and present attendance QR passes.'}
              </p>
            </div>
            <Button
              size="sm"
              variant={attendanceFrozen ? 'outline' : 'danger'}
              onClick={() =>
                timerService.setWindowFreeze({ attendance_frozen: !attendanceFrozen })
              }
            >
              {attendanceFrozen ? (
                <>
                  <Unlock className="h-3.5 w-3.5" /> Unfreeze
                </>
              ) : (
                <>
                  <Lock className="h-3.5 w-3.5" /> Freeze Attendance
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between gap-4 p-5">
            <div>
              <div className="flex items-center gap-2">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  Submission Window
                </p>
                <Badge variant={submissionsFrozen ? 'danger' : 'success'}>
                  {submissionsFrozen ? 'Frozen' : 'Open'}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {submissionsFrozen
                  ? 'Participants see full-screen Submission Locked.'
                  : 'Teams can create and edit project submissions.'}
              </p>
            </div>
            <Button
              size="sm"
              variant={submissionsFrozen ? 'outline' : 'danger'}
              onClick={() =>
                timerService.setWindowFreeze({ submissions_frozen: !submissionsFrozen })
              }
            >
              {submissionsFrozen ? (
                <>
                  <Unlock className="h-3.5 w-3.5" /> Unfreeze
                </>
              ) : (
                <>
                  <Lock className="h-3.5 w-3.5" /> Freeze Submission
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between gap-4 p-5">
            <div>
              <div className="flex items-center gap-2">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  Committee Section
                </p>
                <Badge variant={committeeVisible ? 'success' : 'default'}>
                  {committeeVisible ? 'Visible' : 'Hidden'}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {committeeVisible
                  ? 'Developed & Committee cards are shown on the landing page.'
                  : 'Developed & Committee section is hidden on the landing page.'}
              </p>
            </div>
            <Button
              size="sm"
              variant={committeeVisible ? 'outline' : 'primary'}
              onClick={() =>
                timerService.setWindowFreeze({ committee_visible: !committeeVisible })
              }
            >
              {committeeVisible ? (
                <>
                  <EyeOff className="h-3.5 w-3.5" /> Hide
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5" /> Show
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between gap-4 p-5">
            <div>
              <div className="flex items-center gap-2">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  Team Editing
                </p>
                <Badge variant={teamEditLocked ? 'danger' : 'success'}>
                  {teamEditLocked ? 'Locked' : 'Open'}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {teamEditLocked
                  ? 'Team Leaders cannot edit locked teams or rosters.'
                  : 'Team Leaders can edit their team details and roster.'}
              </p>
            </div>
            <Button
              size="sm"
              variant={teamEditLocked ? 'outline' : 'danger'}
              onClick={() =>
                timerService.setWindowFreeze({ team_edit_locked: !teamEditLocked })
              }
            >
              {teamEditLocked ? (
                <>
                  <Unlock className="h-3.5 w-3.5" /> Unlock
                </>
              ) : (
                <>
                  <Lock className="h-3.5 w-3.5" /> Lock Edit Team
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Emergency Database Backup */}
      <Card>
        <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-500">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Emergency Database Backup
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Download a complete snapshot of Teams, Participants, Attendance, Submissions,
                Problem Statements, and Certificates directly from the database.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              size="sm"
              variant="outline"
              disabled={exportingFormat !== null}
              onClick={async () => {
                setExportingFormat('excel');
                try {
                  await emergencyBackupService.downloadExcel();
                } finally {
                  setExportingFormat(null);
                }
              }}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              {exportingFormat === 'excel' ? 'Exporting...' : 'Download Excel (.xlsx)'}
            </Button>
            <Button
              size="sm"
              variant="primary"
              disabled={exportingFormat !== null}
              onClick={async () => {
                setExportingFormat('pdf');
                try {
                  await emergencyBackupService.downloadPdf();
                } finally {
                  setExportingFormat(null);
                }
              }}
            >
              <FileText className="h-3.5 w-3.5" />
              {exportingFormat === 'pdf' ? 'Exporting...' : 'Download PDF (.pdf)'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Primary + Backup Supabase Failover & Synchronization */}
      <Card>
        <CardContent className="space-y-4 p-5">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-200/80 pb-4 sm:flex-row sm:items-center dark:border-slate-800">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-500">
                <ArrowLeftRight className="h-5 w-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Database Failover &amp; Synchronization
                  </p>
                  <Badge
                    variant={
                      dbStatus.activeMode === 'primary'
                        ? 'success'
                        : dbStatus.activeMode === 'backup'
                          ? 'warning'
                          : 'danger'
                    }
                  >
                    Active:{' '}
                    {dbStatus.activeMode === 'primary'
                      ? 'Primary Supabase'
                      : dbStatus.activeMode === 'backup'
                        ? 'Backup Supabase'
                        : 'Backup Server'}
                  </Badge>
                </div>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Only one backend serves live traffic at a time. Standby nodes stay synced and
                  take over automatically on failure.
                </p>
              </div>
            </div>
            <Button
              size="sm"
              variant="outline"
              className="self-start sm:self-auto"
              onClick={() => void checkSupabaseHealth()}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Check Health
            </Button>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            {/* Node 1: Primary Supabase */}
            <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/40 p-3.5 dark:border-slate-800 dark:bg-slate-950/40">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900 dark:text-white">
                  1. Primary Supabase
                </span>
                <Badge
                  variant={
                    dbStatus.activeMode === 'primary'
                      ? 'success'
                      : dbStatus.primaryHealthy
                        ? 'default'
                        : 'danger'
                  }
                >
                  {dbStatus.activeMode === 'primary'
                    ? 'Active'
                    : dbStatus.primaryHealthy
                      ? 'Standby'
                      : 'Offline'}
                </Badge>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Main live PostgreSQL &amp; Auth database.
              </p>
              {dbStatus.activeMode !== 'primary' && (
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => setActiveSupabaseMode('primary', false)}
                >
                  Restore Primary
                </Button>
              )}
            </div>

            {/* Node 2: Backup Supabase */}
            <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/40 p-3.5 dark:border-slate-800 dark:bg-slate-950/40">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900 dark:text-white">
                  2. Backup Supabase
                </span>
                <Badge
                  variant={
                    dbStatus.activeMode === 'backup'
                      ? 'warning'
                      : !dbStatus.backupConfigured
                        ? 'default'
                        : dbStatus.backupHealthy
                          ? 'default'
                          : 'danger'
                  }
                >
                  {dbStatus.activeMode === 'backup'
                    ? 'Active'
                    : !dbStatus.backupConfigured
                      ? 'Not Set'
                      : dbStatus.backupHealthy
                        ? 'Standby'
                        : 'Offline'}
                </Badge>
              </div>
              {dbStatus.backupConfigured ? (
                <div className="flex flex-wrap gap-1.5">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={syncingDirection !== null}
                    onClick={async () => {
                      setSyncingDirection('p2b');
                      try {
                        setLastSyncInfo(await supabaseFailoverSync.syncPrimaryToBackup());
                      } finally {
                        setSyncingDirection(null);
                      }
                    }}
                  >
                    {syncingDirection === 'p2b' ? 'Syncing...' : 'Sync Primary → Backup'}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={syncingDirection !== null}
                    onClick={async () => {
                      setSyncingDirection('b2p');
                      try {
                        setLastSyncInfo(await supabaseFailoverSync.syncBackupToPrimary());
                      } finally {
                        setSyncingDirection(null);
                      }
                    }}
                  >
                    {syncingDirection === 'b2p' ? 'Syncing...' : 'Sync Backup → Primary'}
                  </Button>
                  {dbStatus.activeMode !== 'backup' && (
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => setActiveSupabaseMode('backup', true)}
                    >
                      <ShieldAlert className="h-3.5 w-3.5" />
                      Switch to Backup
                    </Button>
                  )}
                </div>
              ) : (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Add backup Supabase keys in environment to enable.
                </p>
              )}
            </div>

            {/* Node 3: Render Backup Server */}
            <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/40 p-3.5 dark:border-slate-800 dark:bg-slate-950/40">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900 dark:text-white">
                  3. Backup Server
                </span>
                <Badge
                  variant={
                    dbStatus.activeMode === 'backup-server'
                      ? 'danger'
                      : dbStatus.backupServerHealthy
                        ? 'default'
                        : 'danger'
                  }
                >
                  {dbStatus.activeMode === 'backup-server'
                    ? 'Active'
                    : dbStatus.backupServerHealthy
                      ? 'Standby (Synced)'
                      : 'Offline'}
                </Badge>
              </div>
              {dbStatus.backupServerHealthy ? (
                <div className="flex flex-wrap gap-1.5">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={syncingDirection !== null}
                    onClick={async () => {
                      setSyncingDirection('server-pull');
                      try {
                        const r = await triggerBackupServerPull();
                        setLastSyncInfo({
                          ok: r.ok,
                          direction: 'primary-to-backup',
                          syncedTables: 13,
                          totalRows: r.pulledRows ?? 0,
                          errors: r.error ? [r.error] : [],
                          completedAt: new Date().toISOString(),
                        });
                      } finally {
                        setSyncingDirection(null);
                      }
                    }}
                  >
                    {syncingDirection === 'server-pull' ? 'Mirroring...' : 'Mirror Now'}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={syncingDirection !== null}
                    onClick={async () => {
                      setSyncingDirection('server-push');
                      try {
                        const r = await triggerBackupServerPush();
                        setLastSyncInfo({
                          ok: r.ok,
                          direction: 'backup-to-primary',
                          syncedTables: 13,
                          totalRows: r.pushedRows ?? 0,
                          errors: r.error ? [r.error] : [],
                          completedAt: new Date().toISOString(),
                        });
                      } finally {
                        setSyncingDirection(null);
                      }
                    }}
                  >
                    {syncingDirection === 'server-push' ? 'Pushing...' : 'Push → Supabase'}
                  </Button>
                  {dbStatus.activeMode !== 'backup-server' && (
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => setActiveSupabaseMode('backup-server', true)}
                    >
                      <ShieldAlert className="h-3.5 w-3.5" />
                      Use Backup Server
                    </Button>
                  )}
                </div>
              ) : (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Backup server unreachable ({dbStatus.backupServerUrl}).
                </p>
              )}
            </div>
          </div>

          {lastSyncInfo && (
            <div
              className={`rounded-lg border px-3 py-2 text-xs break-words ${
                lastSyncInfo.ok
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
              }`}
            >
              Last sync ({lastSyncInfo.direction}): {lastSyncInfo.syncedTables} tables,{' '}
              {lastSyncInfo.totalRows} rows at{' '}
              {new Date(lastSyncInfo.completedAt).toLocaleTimeString()}.
              {lastSyncInfo.errors.length > 0 && ` Errors: ${lastSyncInfo.errors.join('; ')}`}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Row 2: Domain & Individual Problem Statement Progress */}
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-2">
          <div>
            <CardTitle>Domain & Problem Statement Progress</CardTitle>
            <CardDescription>
              Capacity filled per domain with individual problem statement breakdown
            </CardDescription>
          </div>
          <Badge variant="success">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
            Realtime
          </Badge>
        </CardHeader>
        <CardContent>
          {domainGroups.length === 0 ? (
            <EmptyState
              icon={<Lightbulb className="h-5 w-5" />}
              title="No problem statements yet"
              description="Create problem statements to track domain and statement capacity."
            />
          ) : (
            <div className="grid gap-5 md:grid-cols-2">
              {domainGroups.map((group) => (
                <div
                  key={group.domain}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-slate-50/40 p-4 dark:border-slate-800 dark:bg-slate-950/40"
                >
                  {/* Domain Progress Header */}
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                            {group.domain}
                          </h3>
                          {group.isFull && <Badge variant="danger">Full</Badge>}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {group.problems.length}{' '}
                          {group.problems.length === 1 ? 'problem statement' : 'problem statements'}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <span className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                          {group.teams} / {group.maxTeams}
                        </span>
                        <span className="ml-1.5 text-xs font-medium tabular-nums text-slate-500 dark:text-slate-400">
                          ({group.percent}%)
                        </span>
                      </div>
                    </div>

                    <Progress
                      value={group.teams}
                      max={Math.max(1, group.maxTeams)}
                      className="mt-3 h-2.5"
                      barClassName={getProgressBarColor(group.percent, group.isFull)}
                    />
                  </div>

                  {/* Individual Problem Statements inside this Domain */}
                  <div className="mt-4 space-y-2.5 border-t border-slate-200/80 pt-3.5 dark:border-slate-800">
                    {group.problems.map((ps) => (
                      <button
                        key={ps.id}
                        type="button"
                        onClick={() => navigate('/admin/problems')}
                        className="w-full rounded-xl border border-slate-200/80 bg-white p-2.5 text-left transition hover:border-indigo-400 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900/70 dark:hover:border-indigo-500/60 dark:hover:bg-slate-800/50 cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                                {ps.code}
                              </span>
                              {ps.isFull && <Badge variant="danger">Full</Badge>}
                            </div>
                            <p className="mt-0.5 truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                              {ps.title}
                            </p>
                          </div>
                          <div className="shrink-0 text-right">
                            <span className="text-xs font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                              {ps.teams} / {ps.maxTeams}
                            </span>
                            <span className="ml-1 text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                              ({ps.percent}%)
                            </span>
                          </div>
                        </div>
                        <Progress
                          value={ps.teams}
                          max={Math.max(1, ps.maxTeams)}
                          className="mt-2 h-1.5"
                          barClassName={getProgressBarColor(ps.percent, ps.isFull)}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
