import {
  backupServerUrl,
  getActiveSupabaseMode,
  isSupabaseConfigured,
  supabase,
} from '../lib/supabase';
import { supabaseFailoverSync } from './supabaseFailoverSync';
import type {
  AttendanceRecord,
  Evaluation,
  EvaluationCriterion,
  HackathonTimerState,
  Judge,
  Participant,
  ProblemStatement as AdminProblemStatement,
  Submission,
  Team,
  TeamMember,
  WinnersState,
} from '../types/admin';
import type { ProblemStatement as UserProblemStatement, ProjectSubmission } from '../types/auth';
import { getMockDb, updateMockDb } from './mockStore';
import {
  fetchEvaluationsBundle,
  fetchWinnersPortalState,
  saveEvaluationsPortalBundle,
  saveWinnersPortalState,
} from './winnersPortalService';

let lastSyncMs = 0;
let lastCleanupMs = 0;
let hydrateInFlight = false;
let pendingForceHydrate = false;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function toUuidOrNull(value?: string | null): string | null {
  return value && UUID_RE.test(value) ? value : null;
}

export const supabaseSync = {
  async hydrateAdminStore(force = false): Promise<void> {
    if (!isSupabaseConfigured || !supabase) return;
    if (hydrateInFlight) {
      if (force) pendingForceHydrate = true;
      return;
    }
    if (!force && Date.now() - lastSyncMs < 4000) return;
    hydrateInFlight = true;
    lastSyncMs = Date.now();

    try {
      // Keep Backup Supabase synchronized every 10 minutes in the background (avoids 60s full-DB copy load)
      if (getActiveSupabaseMode() === 'primary' && supabaseFailoverSync.isReady()) {
        const lastBackup = supabaseFailoverSync.getLastSync();
        const elapsed = lastBackup ? Date.now() - new Date(lastBackup.completedAt).getTime() : Infinity;
        if (elapsed > 10 * 60_000) {
          void supabaseFailoverSync.syncPrimaryToBackup();
        }
      }

      // Purge any teamless users older than 4 hours at most once every 5 minutes
      if (Date.now() - lastCleanupMs > 5 * 60_000) {
        lastCleanupMs = Date.now();
        try {
          await supabase.rpc('ptp_cleanup_stale_teamless_users');
        } catch {
          // Non-blocking if migration hasn't been applied yet
        }
      }

    const [
      participantsRes,
      teamsRes,
      teamMembersRes,
      problemsRes,
      attendanceRes,
      ptpAttRecordsRes,
      submissionsRes,
      judgesRes,
      evaluationsRes,
      timerRes,
      settingsRes,
      winnersRes,
      certEvalBundle,
      certWinnersBundle,
    ] = await Promise.all([
      supabase.from('participants').select('*').order('created_at', { ascending: false }),
      supabase.from('teams').select('*').order('created_at', { ascending: false }),
      supabase.from('team_members').select('*').order('joined_at', { ascending: true }),
      supabase.from('problem_statements').select('*').order('code', { ascending: true }),
      supabase.from('attendance').select('*').order('marked_at', { ascending: false }),
      supabase
        .from('ptp_attendance_records')
        .select('id, participant_id, marked_at, source, marked_by_email, state')
        .eq('state', 'present')
        .order('marked_at', { ascending: false }),
      supabase.from('submissions').select('*').order('submitted_at', { ascending: false }),
      supabase.from('judges').select('*'),
      supabase.from('evaluations').select('*'),
      supabase.from('hackathon_timer').select('*').eq('id', 'main').maybeSingle(),
      supabase.from('settings').select('evaluation_criteria, results_published').eq('id', 'main').maybeSingle(),
      supabase.from('winners').select('*').eq('id', 'main').maybeSingle(),
      fetchEvaluationsBundle(),
      fetchWinnersPortalState(),
    ]);

    updateMockDb((draft) => {
      if (!teamsRes.error && teamsRes.data) {
        draft.teams = teamsRes.data as Team[];
        draft.problem_statement_selections = draft.teams
          .filter((t) => Boolean(t.problem_statement_id))
          .map((t) => ({
            id: `pss-${t.id}`,
            team_id: t.id,
            problem_statement_id: t.problem_statement_id!,
            selected_at: t.created_at,
          }));
      }
      if (!teamMembersRes.error && teamMembersRes.data) {
        const validTeamIds = new Set(draft.teams.map((t) => t.id));
        draft.team_members = (teamMembersRes.data as TeamMember[]).filter((tm) =>
          validTeamIds.has(tm.team_id),
        );
      }
      if (!participantsRes.error && participantsRes.data) {
        const activeParticipantIds = new Set(draft.team_members.map((tm) => tm.participant_id));
        draft.participants = (participantsRes.data as Participant[]).filter(
          (p) =>
            (p as Participant & { role?: string }).role !== 'admin' &&
            activeParticipantIds.has(p.id),
        );
      }
      if (!problemsRes.error && problemsRes.data) {
        draft.problem_statements = problemsRes.data as AdminProblemStatement[];
      }
      if (!ptpAttRecordsRes.error && ptpAttRecordsRes.data && ptpAttRecordsRes.data.length > 0) {
        const byParticipant = new Map<string, AttendanceRecord>();
        for (const r of ptpAttRecordsRes.data as {
          id: string;
          participant_id: string;
          marked_at: string;
          source?: string;
          marked_by_email?: string;
        }[]) {
          if (!byParticipant.has(r.participant_id)) {
            byParticipant.set(r.participant_id, {
              id: r.id,
              participant_id: r.participant_id,
              marked_at: r.marked_at,
              method: r.source === 'manual' ? 'manual' : 'qr',
              marked_by: r.marked_by_email || 'admin',
            });
          }
        }
        draft.attendance = Array.from(byParticipant.values());
      } else if (!attendanceRes.error && attendanceRes.data) {
        draft.attendance = attendanceRes.data as AttendanceRecord[];
      }
      const primarySubs = !submissionsRes.error && submissionsRes.data ? (submissionsRes.data as Submission[]) : [];
      if (primarySubs.length > 0) {
        draft.submissions = primarySubs;
      } else if (certEvalBundle && certEvalBundle.submissions.length > 0) {
        draft.submissions = certEvalBundle.submissions;
      }

      const primaryJudges = !judgesRes.error && judgesRes.data ? (judgesRes.data as Judge[]) : [];
      if (primaryJudges.length > 0) {
        draft.judges = primaryJudges;
      } else if (certEvalBundle && certEvalBundle.judges.length > 0) {
        draft.judges = certEvalBundle.judges;
      }

      const primaryEvals = !evaluationsRes.error && evaluationsRes.data ? (evaluationsRes.data as Evaluation[]) : [];
      if (primaryEvals.length > 0) {
        draft.evaluations = primaryEvals;
      } else if (certEvalBundle && certEvalBundle.evaluations.length > 0) {
        draft.evaluations = certEvalBundle.evaluations;
      }

      const primaryCriteria = !settingsRes.error && Array.isArray(settingsRes.data?.evaluation_criteria)
        ? (settingsRes.data.evaluation_criteria as EvaluationCriterion[])
        : [];
      if (primaryCriteria.length > 0) {
        draft.settings.evaluation_criteria = primaryCriteria;
      } else if (certEvalBundle && certEvalBundle.criteria.length > 0) {
        draft.settings.evaluation_criteria = certEvalBundle.criteria;
      }

      if (certWinnersBundle) {
        draft.winners = {
          overall: certWinnersBundle.overall,
          track_winners: certWinnersBundle.track_winners ?? {},
          published: Boolean(certWinnersBundle.published),
          published_at: certWinnersBundle.published_at ?? null,
        };
        draft.settings.results_published = Boolean(certWinnersBundle.published);
      } else if (!winnersRes.error && winnersRes.data) {
        const w = winnersRes.data as Partial<WinnersState>;
        draft.winners = {
          overall: w.overall ?? draft.winners.overall,
          track_winners: w.track_winners ?? {},
          published: Boolean(w.published),
          published_at: w.published_at ?? null,
        };
        draft.settings.results_published = Boolean(w.published);
      }
      if (!timerRes.error && timerRes.data) {
        draft.hackathon_timer = {
          ...draft.hackathon_timer,
          ...(timerRes.data as Partial<HackathonTimerState>),
        };
      }
    });
    } finally {
      hydrateInFlight = false;
      if (pendingForceHydrate) {
        pendingForceHydrate = false;
        void this.hydrateAdminStore(true);
      }
    }
  },

  async fetchPublishedProblems(teamCode?: string): Promise<{
    problems: UserProblemStatement[];
    teamCounts: Record<string, number>;
    myTeamPsId?: string | null;
    myTeamSynced?: boolean;
  } | null> {
    if (!isSupabaseConfigured || !supabase) return null;

    const psQuery = supabase
      .from('problem_statements')
      .select('*')
      .eq('is_published', true)
      .order('code', { ascending: true });

    const rpcCountsQuery = supabase.rpc('ptp_get_ps_slot_counts');
    const myTeamQuery = teamCode
      ? supabase.from('teams').select('problem_statement_id').eq('code', teamCode).maybeSingle()
      : Promise.resolve({ data: null, error: null });

    const [{ data: psRows, error: psErr }, rpcRes, myTeamRes] = await Promise.all([
      psQuery,
      rpcCountsQuery,
      myTeamQuery,
    ]);

    if (psErr || !psRows) return null;

    let teamCounts: Record<string, number> = {};
    if (!rpcRes.error && Array.isArray(rpcRes.data)) {
      for (const row of rpcRes.data as { ps_id?: string; team_count?: number }[]) {
        if (row.ps_id) {
          teamCounts[row.ps_id] = Number(row.team_count ?? 0);
        }
      }
    } else {
      // Fallback 1: Server-side service_role endpoint on Render backend (bypasses teams RLS)
      let gotServerCounts = false;
      try {
        const controller = new AbortController();
        const t = window.setTimeout(() => controller.abort(), 3500);
        const res = await fetch(`${backupServerUrl}/api/problems/counts`, {
          signal: controller.signal,
        });
        window.clearTimeout(t);
        if (res.ok) {
          const json = (await res.json()) as {
            ok?: boolean;
            teamCounts?: Record<string, number>;
          };
          if (json.ok && json.teamCounts) {
            teamCounts = json.teamCounts;
            gotServerCounts = true;
          }
        }
      } catch {
        // Ignore and fall back to direct table query
      }

      if (!gotServerCounts) {
        const { data: teamRows } = await supabase
          .from('teams')
          .select('problem_statement_id')
          .not('problem_statement_id', 'is', null);
        for (const row of teamRows ?? []) {
          const psId = (row as { problem_statement_id?: string | null }).problem_statement_id;
          if (psId) {
            teamCounts[psId] = (teamCounts[psId] ?? 0) + 1;
          }
        }
      }
    }

    const myTeamSynced = Boolean(teamCode && !myTeamRes.error && myTeamRes.data);
    const myTeamPsId = myTeamSynced
      ? ((myTeamRes.data as { problem_statement_id?: string | null }).problem_statement_id ?? null)
      : undefined;

    const problems: UserProblemStatement[] = (psRows as AdminProblemStatement[]).map((ps) => ({
      id: ps.id,
      code: ps.code,
      title: ps.title,
      domain: ps.domain,
      difficulty: 'Intermediate',
      description: ps.description,
      deliverable: 'Working prototype, GitHub repository, and demo video.',
      maxTeams: ps.max_teams,
    }));

    return { problems, teamCounts, myTeamPsId, myTeamSynced };
  },

  async selectProblemForTeam(
    teamCode: string,
    problemId: string,
  ): Promise<{ ok: boolean; error?: string }> {
    if (!isSupabaseConfigured || !supabase) return { ok: true };
    if (!UUID_RE.test(problemId)) return { ok: true };
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session?.user) return { ok: true };

    const { data: teamRow, error: teamErr } = await supabase
      .from('teams')
      .select('id')
      .eq('code', teamCode)
      .maybeSingle();

    if (teamErr || !teamRow) {
      return { ok: false, error: 'Team not found in database. Please lock your team first.' };
    }

    const { data, error } = await supabase.rpc('select_problem_statement', {
      p_team_id: teamRow.id,
      p_ps_id: problemId,
    });

    if (error) return { ok: false, error: error.message };
    return (data as { ok: boolean; error?: string }) ?? { ok: true };
  },

  async clearProblemForTeam(teamCode: string): Promise<void> {
    if (!isSupabaseConfigured || !supabase) return;
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session?.user) return;
    const { data: teamRow } = await supabase
      .from('teams')
      .select('id')
      .eq('code', teamCode)
      .maybeSingle();
    await supabase.from('teams').update({ problem_statement_id: null }).eq('code', teamCode);
    if (teamRow?.id) {
      await supabase.from('problem_statement_selections').delete().eq('team_id', teamRow.id);
    }
  },

  async saveSubmission(
    teamCode: string,
    submission: ProjectSubmission,
  ): Promise<{ ok: boolean; error?: string }> {
    if (!isSupabaseConfigured || !supabase) return { ok: true };
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session?.user) return { ok: true };

    const { data: teamRow } = await supabase
      .from('teams')
      .select('id, problem_statement_id')
      .eq('code', teamCode)
      .maybeSingle();

    if (!teamRow) {
      return { ok: false, error: 'Team not found in database. Lock your team first.' };
    }

    const formattedSummary =
      submission.toolsUsed || submission.toolUtilization
        ? [
            `Tools Used: ${submission.toolsUsed ?? ''}`,
            `Tool Utilization: ${submission.toolUtilization ?? ''}`,
            submission.liveDeploymentUrl ? `Live Deployment: ${submission.liveDeploymentUrl}` : '',
          ]
            .filter(Boolean)
            .join('\n')
        : submission.summary;

    const { error } = await supabase.from('submissions').upsert(
      {
        team_id: teamRow.id,
        problem_statement_id:
          toUuidOrNull(submission.problemStatementId) ?? toUuidOrNull(teamRow.problem_statement_id),
        project_title: submission.projectTitle,
        tagline: formattedSummary,
        github_url: submission.githubUrl,
        screenshot_url: submission.presentationUrl ?? '',
        video_url: submission.evidenceUrl ?? submission.demoUrl ?? '',
        submitted_at: new Date().toISOString(),
        is_late: false,
      },
      { onConflict: 'team_id' },
    );

    if (error) return { ok: false, error: error.message };
    return { ok: true };
  },

  async fetchMySubmission(teamCode: string): Promise<ProjectSubmission | null> {
    if (!isSupabaseConfigured || !supabase) return null;
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session?.user) return null;

    const { data: teamRow } = await supabase
      .from('teams')
      .select('id, name, code')
      .eq('code', teamCode)
      .maybeSingle();

    if (!teamRow) return null;

    const { data: sub } = await supabase
      .from('submissions')
      .select('*')
      .eq('team_id', teamRow.id)
      .maybeSingle();

    if (!sub) return null;

    const rawTagline = String(sub.tagline ?? '');
    const toolsMatch = rawTagline.match(/^Tools Used:\s*(.*)$/m);
    const utilMatch = rawTagline.match(/^Tool Utilization:\s*(.*)$/m);
    const liveMatch = rawTagline.match(/^Live Deployment:\s*(.*)$/m);

    return {
      projectTitle: sub.project_title,
      problemStatementId: sub.problem_statement_id ?? undefined,
      teamName: teamRow.name,
      teamCode: teamRow.code,
      githubUrl: sub.github_url,
      demoUrl: liveMatch?.[1]?.trim() ?? sub.video_url ?? '',
      liveDeploymentUrl: liveMatch?.[1]?.trim() || undefined,
      presentationUrl: sub.screenshot_url || undefined,
      evidenceUrl: sub.video_url || undefined,
      toolsUsed: toolsMatch?.[1]?.trim() || undefined,
      toolUtilization: utilMatch?.[1]?.trim() || undefined,
      summary: rawTagline,
      submittedAt: new Date(sub.submitted_at).toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      }),
    };
  },

  async isLeaderCheckedIn(): Promise<{ checkedIn: boolean; markedAt?: string }> {
    if (!isSupabaseConfigured || !supabase) return { checkedIn: false };
    const { data: sessionData } = await supabase.auth.getSession();
    const userId = sessionData.session?.user?.id;
    if (!userId) return { checkedIn: false };

    const { data: me } = await supabase
      .from('participants')
      .select('id')
      .eq('auth_user_id', userId)
      .maybeSingle();

    if (!me) return { checkedIn: false };

    const { data: att } = await supabase
      .from('attendance')
      .select('marked_at')
      .eq('participant_id', me.id)
      .maybeSingle();

    if (!att) return { checkedIn: false };

    return {
      checkedIn: true,
      markedAt: new Date(att.marked_at).toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
      }),
    };
  },

  async saveJudgeToSupabase(judge: Judge): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { data: sessionData } = await supabase.auth.getSession();
      if (sessionData.session?.user) {
        await supabase.from('judges').upsert(
          {
            id: toUuidOrNull(judge.id) ?? undefined,
            name: judge.name,
            email: judge.email,
            expertise: judge.expertise,
            avatar_color: judge.avatar_color,
          },
          { onConflict: 'email' },
        );
      }
    }
    const db = getMockDb();
    await saveEvaluationsPortalBundle({
      criteria: db.settings.evaluation_criteria,
      judges: db.judges,
      submissions: db.submissions,
      evaluations: db.evaluations,
    });
  },

  async saveEvaluationToSupabase(evaluation: Evaluation): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { data: sessionData } = await supabase.auth.getSession();
      if (sessionData.session?.user && toUuidOrNull(evaluation.team_id) && toUuidOrNull(evaluation.judge_id)) {
        await supabase.from('evaluations').upsert(
          {
            team_id: evaluation.team_id,
            judge_id: evaluation.judge_id,
            scores: evaluation.scores,
            total_score: evaluation.total_score,
            comments: evaluation.comments,
            evaluated_at: evaluation.evaluated_at,
          },
          { onConflict: 'team_id,judge_id' },
        );
      }
    }
    const db = getMockDb();
    await saveEvaluationsPortalBundle({
      criteria: db.settings.evaluation_criteria,
      judges: db.judges,
      submissions: db.submissions,
      evaluations: db.evaluations,
    });
  },

  async saveWinnersToSupabase(winners: WinnersState): Promise<{ ok: boolean; error?: string }> {
    if (isSupabaseConfigured && supabase) {
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        if (sessionData.session?.user) {
          await supabase.from('winners').upsert(
            {
              id: 'main',
              overall: winners.overall,
              track_winners: winners.track_winners,
              published: winners.published,
              published_at: winners.published_at,
            },
            { onConflict: 'id' },
          );
        }
      } catch {
        // Primary Supabase may be over quota; continue syncing to free-quota Winners Cloud
      }
    }

    const existing = await fetchWinnersPortalState();
    const db = getMockDb();
    const buildSlot = (place: 1 | 2 | 3, teamId: string | null) => {
      const prev = existing?.podium.find((p) => p.place === place);
      const t = teamId ? db.teams.find((x) => x.id === teamId) : null;
      if (!t || (prev && prev.teamId === t.id)) return prev ?? null;
      const sub = db.submissions.find((s) => s.team_id === t.id);
      const evs = db.evaluations.filter((e) => e.team_id === t.id);
      const avg = evs.length > 0 ? Math.round(evs.reduce((a, e) => a + e.total_score, 0) / evs.length) : 0;
      const ps = t.problem_statement_id ? db.problem_statements.find((p) => p.id === t.problem_statement_id) : null;
      const memberRows = db.team_members
        .filter((tm) => tm.team_id === t.id)
        .map((tm) => {
          const p = db.participants.find((part) => part.id === tm.participant_id) as
            | (Participant & { section?: string })
            | undefined;
          return p
            ? {
                name: p.name,
                rollNo: p.roll_no,
                role: tm.role === 'leader' ? 'Team Lead' : 'Member',
                branch: p.branch ?? '',
                section: p.section ?? '',
                email: p.email,
                phone: p.phone ?? '',
              }
            : null;
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x));
      return {
        place,
        badge: place === 1 ? '1st Place' : place === 2 ? '2nd Place' : '3rd Place',
        label: place === 1 ? 'Grand Winner' : place === 2 ? 'First Runner-Up' : 'Second Runner-Up',
        teamId: t.id,
        teamCode: t.code,
        teamName: t.name,
        room: prev?.room ?? '',
        score: prev?.teamId === t.id ? prev.score : avg,
        maxScore: 100,
        projectTitle: sub?.project_title ?? prev?.projectTitle ?? t.name,
        problemStatement: ps ? `${ps.code} — ${ps.title}` : prev?.problemStatement ?? '',
        technologies: prev?.technologies ?? '',
        githubUrl: sub?.github_url ?? prev?.githubUrl ?? '',
        demoUrl: prev?.demoUrl ?? '',
        pptUrl: sub?.screenshot_url ?? prev?.pptUrl ?? '',
        screenshotsUrl: sub?.video_url ?? prev?.screenshotsUrl ?? '',
        members: memberRows.length > 0 ? memberRows : prev?.members ?? [],
      };
    };

    const nextPodium = ([1, 2, 3] as const)
      .map((place) => {
        const key = place === 1 ? 'first_team_id' : place === 2 ? 'second_team_id' : 'third_team_id';
        return buildSlot(place, winners.overall[key]);
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    return saveWinnersPortalState({
      published: winners.published,
      published_at: winners.published_at,
      overall: winners.overall,
      track_winners: winners.track_winners,
      podium: nextPodium.length > 0 ? nextPodium : existing?.podium ?? [],
    });
  },
};
