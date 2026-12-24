import type { Evaluation, EvaluationCriterion, Judge, LeaderboardRow } from '../types/admin';
import { getMockDb, pushActivity, subscribeMockDb, updateMockDb } from './mockStore';
import { buildTeamViews } from './participantsService';
import { supabaseSync } from './supabaseSync';

export const evaluationService = {
  getJudges(): Judge[] {
    return getMockDb().judges;
  },

  addJudge(input: { name: string; email?: string; expertise?: string }): Judge {
    const colors = ['#6366f1', '#06b6d4', '#10b981', '#f59e0b', '#ec4899'];
    const created: Judge = {
      id: `judge-${Date.now()}`,
      name: input.name.trim(),
      email: (input.email ?? '').trim() || `${input.name.trim().toLowerCase().replace(/\s+/g, '.')}@judge.local`,
      expertise: (input.expertise ?? '').trim() || 'General',
      avatar_color: colors[getMockDb().judges.length % colors.length],
    };
    updateMockDb((draft) => {
      draft.judges.push(created);
    });
    void supabaseSync.saveJudgeToSupabase(created);
    return created;
  },

  getCriteria(): EvaluationCriterion[] {
    return getMockDb().settings.evaluation_criteria;
  },

  getEvaluationsForTeam(teamId: string): Evaluation[] {
    return getMockDb().evaluations.filter((ev) => ev.team_id === teamId);
  },

  saveEvaluation(input: {
    team_id: string;
    judge_id: string;
    scores: Record<string, number>;
    comments: string;
  }): Evaluation {
    const criteria = this.getCriteria();
    const total_score = criteria.reduce((sum, c) => sum + (Number(input.scores[c.id]) || 0), 0);
    let saved!: Evaluation;

    updateMockDb((draft) => {
      const existingIdx = draft.evaluations.findIndex(
        (ev) => ev.team_id === input.team_id && ev.judge_id === input.judge_id,
      );
      const judge = draft.judges.find((j) => j.id === input.judge_id);
      const team = draft.teams.find((t) => t.id === input.team_id);

      const record: Evaluation = {
        id: existingIdx >= 0 ? draft.evaluations[existingIdx].id : `ev-${Date.now()}`,
        team_id: input.team_id,
        judge_id: input.judge_id,
        scores: { ...input.scores },
        total_score,
        comments: input.comments.trim(),
        evaluated_at: new Date().toISOString(),
      };

      if (existingIdx >= 0) {
        draft.evaluations[existingIdx] = record;
      } else {
        draft.evaluations.push(record);
      }

      const maxTotal = criteria.reduce((sum, c) => sum + c.max_score, 0) || criteria.length * 10;
      pushActivity(draft, {
        type: 'evaluation',
        title: 'Judge evaluation saved',
        description: `${judge?.name ?? 'Judge'} scored ${team?.name ?? 'Team'} (${total_score}/${maxTotal})`,
      });
      saved = record;
    });

    void supabaseSync.saveEvaluationToSupabase(saved);
    return saved;
  },

  getLeaderboard(problemIdFilter?: string): LeaderboardRow[] {
    const db = getMockDb();
    const teams = buildTeamViews().filter((t) =>
      problemIdFilter && problemIdFilter !== 'all'
        ? t.problem_statement_id === problemIdFilter
        : true,
    );
    const criteria = db.settings.evaluation_criteria;

    const rows: LeaderboardRow[] = teams.map((team) => {
      const evs = db.evaluations.filter((e) => e.team_id === team.id);
      const judge_count = evs.length;
      const average_score =
        judge_count > 0
          ? Number((evs.reduce((acc, e) => acc + e.total_score, 0) / judge_count).toFixed(2))
          : 0;

      const criterion_averages: Record<string, number> = {};
      for (const c of criteria) {
        criterion_averages[c.id] =
          judge_count > 0
            ? Number(
              (evs.reduce((acc, e) => acc + (e.scores[c.id] ?? 0), 0) / judge_count).toFixed(1),
            )
            : 0;
      }

      return {
        team,
        submission: team.submission,
        evaluations: evs,
        judge_count,
        average_score,
        criterion_averages,
      };
    });

    return rows.sort((a, b) => {
      if (b.average_score !== a.average_score) return b.average_score - a.average_score;
      return b.judge_count - a.judge_count;
    });
  },

  subscribe(listener: () => void): () => void {
    return subscribeMockDb(listener);
  },
};
