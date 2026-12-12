import type { ProblemStatement, TeamView } from '../types/admin';
import { getMockDb, subscribeMockDb, updateMockDb } from './mockStore';
import { buildTeamViews } from './participantsService';

export interface ProblemStatementWithTeams extends ProblemStatement {
  selected_teams: TeamView[];
  selected_count: number;
}

export const problemsService = {
  list(): ProblemStatementWithTeams[] {
    const db = getMockDb();
    const teams = buildTeamViews();
    return db.problem_statements.map((ps) => {
      const selected_teams = teams.filter((t) => t.problem_statement_id === ps.id);
      return {
        ...ps,
        selected_teams,
        selected_count: selected_teams.length,
      };
    });
  },

  create(
    input: Omit<ProblemStatement, 'id' | 'created_at'>,
  ): ProblemStatement {
    const created: ProblemStatement = {
      ...input,
      id: `ps-${Date.now()}`,
      created_at: new Date().toISOString(),
    };
    updateMockDb((draft) => {
      draft.problem_statements.push(created);
    });
    return created;
  },

  update(
    id: string,
    patch: Partial<Omit<ProblemStatement, 'id' | 'created_at'>>,
  ): void {
    updateMockDb((draft) => {
      const idx = draft.problem_statements.findIndex((ps) => ps.id === id);
      if (idx >= 0) {
        draft.problem_statements[idx] = { ...draft.problem_statements[idx], ...patch };
      }
    });
  },

  remove(id: string): void {
    updateMockDb((draft) => {
      draft.problem_statements = draft.problem_statements.filter((ps) => ps.id !== id);
      draft.problem_statement_selections = draft.problem_statement_selections.filter(
        (sel) => sel.problem_statement_id !== id,
      );
      draft.teams.forEach((team) => {
        if (team.problem_statement_id === id) {
          team.problem_statement_id = null;
        }
      });
    });
  },

  togglePublish(id: string, isPublished: boolean): void {
    this.update(id, { is_published: isPublished });
  },

  toggleAllPublished(isPublished: boolean): void {
    updateMockDb((draft) => {
      draft.problem_statements = draft.problem_statements.map((ps) => ({
        ...ps,
        is_published: isPublished,
      }));
    });
  },

  subscribe(listener: () => void): () => void {
    return subscribeMockDb(listener);
  },
};
