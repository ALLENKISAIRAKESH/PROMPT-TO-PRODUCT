import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { ActivityFeedItem, ProblemStatementSelection } from '../types/admin';
import { getMockDb, subscribeMockDb } from './mockStore';
import { buildTeamViews } from './participantsService';

const LINE_COLORS = [
  '#6366f1',
  '#06b6d4',
  '#10b981',
  '#f59e0b',
  '#f43f5e',
  '#8b5cf6',
  '#ec4899',
  '#14b8a6',
];

export interface ProblemStatementProgressItem {
  id: string;
  code: string;
  title: string;
  domain: string;
  teams: number;
  maxTeams: number;
  percent: number;
  isFull: boolean;
}

export interface ProblemStatementChartMeta {
  id: string;
  code: string;
  title: string;
  color: string;
}

export interface DashboardMetrics {
  totalRegistrations: number;
  totalTeams: number;
  presentCount: number;
  attendancePercent: number;
  avgTeamsPerProblem: number;
  submissionsReceived: number;
  pendingSubmissions: number;
  registrationsSeries: { time: string; registrations: number; cumulative: number }[];
  attendanceSeries: { name: string; value: number; color: string }[];
  problemDistribution: { code: string; name: string; teams: number; maxTeams: number }[];
  problemProgress: ProblemStatementProgressItem[];
  problemStatementsMeta: ProblemStatementChartMeta[];
  problemSelections: ProblemStatementSelection[];
  submissionSeries: { name: string; count: number; fill: string }[];
  activities: ActivityFeedItem[];
}

function getBucketKey(date: Date, mode: 'hourly' | 'daily'): { key: string; label: string; sortMs: number } {
  const d = new Date(date);
  if (mode === 'hourly') {
    d.setMinutes(0, 0, 0);
    const label = d.toLocaleTimeString('en-US', { hour: 'numeric', hour12: true });
    const dayPrefix = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    return {
      key: d.toISOString(),
      label: `${dayPrefix} ${label}`,
      sortMs: d.getTime(),
    };
  }
  d.setHours(0, 0, 0, 0);
  return {
    key: d.toISOString().slice(0, 10),
    label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    sortMs: d.getTime(),
  };
}

export function buildProblemSelectionsSeries(
  selections: ProblemStatementSelection[],
  problems: ProblemStatementChartMeta[],
  bucketMode: 'hourly' | 'daily',
  countMode: 'cumulative' | 'interval',
): Record<string, string | number>[] {
  if (selections.length === 0 || problems.length === 0) return [];

  const bucketsMap = new Map<
    string,
    { label: string; sortMs: number; counts: Record<string, number> }
  >();

  for (const sel of selections) {
    const dt = new Date(sel.selected_at);
    if (Number.isNaN(dt.getTime())) continue;
    const { key, label, sortMs } = getBucketKey(dt, bucketMode);
    let bucket = bucketsMap.get(key);
    if (!bucket) {
      bucket = { label, sortMs, counts: {} };
      bucketsMap.set(key, bucket);
    }
    bucket.counts[sel.problem_statement_id] = (bucket.counts[sel.problem_statement_id] ?? 0) + 1;
  }

  const sortedBuckets = Array.from(bucketsMap.values()).sort((a, b) => a.sortMs - b.sortMs);
  const runningTotals: Record<string, number> = {};
  problems.forEach((p) => {
    runningTotals[p.id] = 0;
  });

  return sortedBuckets.map((b) => {
    const row: Record<string, string | number> = { time: b.label };
    for (const p of problems) {
      const intervalCount = b.counts[p.id] ?? 0;
      runningTotals[p.id] = (runningTotals[p.id] ?? 0) + intervalCount;
      row[p.id] = countMode === 'cumulative' ? runningTotals[p.id] : intervalCount;
    }
    return row;
  });
}

export const dashboardService = {
  getMetrics(): DashboardMetrics {
    const db = getMockDb();
    const teams = buildTeamViews();
    const totalRegistrations = teams.reduce((sum, t) => sum + t.member_count, 0);
    const totalTeams = teams.length;
    const presentIds = new Set(db.attendance.map((a) => a.participant_id));
    const presentCount = presentIds.size;
    const absentCount = Math.max(0, totalRegistrations - presentCount);
    const attendancePercent =
      totalRegistrations > 0 ? Math.round((presentCount / totalRegistrations) * 100) : 0;

    const submissionsReceived = db.submissions.length;
    const pendingSubmissions = Math.max(0, totalTeams - submissionsReceived);

    const problemDistribution = db.problem_statements.map((ps) => ({
      code: ps.code,
      name: ps.title.length > 22 ? `${ps.title.slice(0, 20)}…` : ps.title,
      teams: teams.filter((t) => t.problem_statement_id === ps.id).length,
      maxTeams: ps.max_teams,
    }));

    const problemProgress: ProblemStatementProgressItem[] = db.problem_statements
      .map((ps) => {
        const selectedCount = teams.filter((t) => t.problem_statement_id === ps.id).length;
        const maxTeams = Math.max(1, ps.max_teams);
        const percent = Math.min(100, Math.round((selectedCount / maxTeams) * 100));
        return {
          id: ps.id,
          code: ps.code,
          title: ps.title,
          domain: ps.domain,
          teams: selectedCount,
          maxTeams: ps.max_teams,
          percent,
          isFull: selectedCount >= ps.max_teams,
        };
      })
      .sort((a, b) => {
        if (b.teams !== a.teams) return b.teams - a.teams;
        if (b.percent !== a.percent) return b.percent - a.percent;
        return a.code.localeCompare(b.code);
      });

    const problemStatementsMeta: ProblemStatementChartMeta[] = db.problem_statements.map(
      (ps, idx) => ({
        id: ps.id,
        code: ps.code,
        title: ps.title,
        color: LINE_COLORS[idx % LINE_COLORS.length],
      }),
    );

    const recordedSelectionTeamIds = new Set(
      db.problem_statement_selections.map((sel) => sel.team_id),
    );
    const fallbackSelections: ProblemStatementSelection[] = teams
      .filter((t) => t.problem_statement_id && !recordedSelectionTeamIds.has(t.id))
      .map((t) => ({
        id: `pss-fallback-${t.id}`,
        team_id: t.id,
        problem_statement_id: t.problem_statement_id!,
        selected_at: t.created_at,
      }));
    const problemSelections: ProblemStatementSelection[] = [
      ...db.problem_statement_selections,
      ...fallbackSelections,
    ];

    const totalAssignedToProblems = problemDistribution.reduce((acc, p) => acc + p.teams, 0);
    const avgTeamsPerProblem =
      db.problem_statements.length > 0
        ? Number((totalAssignedToProblems / db.problem_statements.length).toFixed(1))
        : 0;

    // Build registrations over time buckets
    const buckets = [
      { label: 'T-6h', minAgoStart: 450, minAgoEnd: 360 },
      { label: 'T-5h', minAgoStart: 360, minAgoEnd: 300 },
      { label: 'T-4h', minAgoStart: 300, minAgoEnd: 240 },
      { label: 'T-3h', minAgoStart: 240, minAgoEnd: 180 },
      { label: 'T-2h', minAgoStart: 180, minAgoEnd: 120 },
      { label: 'T-1h', minAgoStart: 120, minAgoEnd: 60 },
      { label: 'Now', minAgoStart: 60, minAgoEnd: -10 },
    ];
    const now = Date.now();
    let runningTotal = 0;
    const registrationsSeries = buckets.map((b) => {
      const count = db.participants.filter((p) => {
        const diffMin = (now - new Date(p.created_at).getTime()) / 60_000;
        return diffMin <= b.minAgoStart && diffMin > b.minAgoEnd;
      }).length;
      runningTotal += count;
      return {
        time: b.label,
        registrations: count,
        cumulative: runningTotal,
      };
    });

    const attendanceSeries = [
      { name: 'Present', value: presentCount, color: '#10b981' },
      { name: 'Absent', value: absentCount, color: '#f43f5e' },
    ];

    const submissionSeries = [
      { name: 'Submitted', count: submissionsReceived, fill: '#6366f1' },
      { name: 'Pending', count: pendingSubmissions, fill: '#f59e0b' },
    ];

    return {
      totalRegistrations,
      totalTeams,
      presentCount,
      attendancePercent,
      avgTeamsPerProblem,
      submissionsReceived,
      pendingSubmissions,
      registrationsSeries,
      attendanceSeries,
      problemDistribution,
      problemProgress,
      problemStatementsMeta,
      problemSelections,
      submissionSeries,
      activities: db.activities,
    };
  },

  subscribeRealtime(listener: () => void): () => void {
    const unsubMock = subscribeMockDb(listener);
    let unsubSupabase: (() => void) | null = null;

    if (isSupabaseConfigured && supabase) {
      const channel = supabase
        .channel('pixelhacks_dashboard_feed')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'participants' }, listener)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'teams' }, listener)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'problem_statements' }, listener)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'problem_statement_selections' },
          listener,
        )
        .on('postgres_changes', { event: '*', schema: 'public', table: 'submissions' }, listener)
        .subscribe();

      unsubSupabase = () => {
        void supabase?.removeChannel(channel);
      };
    }

    return () => {
      unsubMock();
      unsubSupabase?.();
    };
  },
};
