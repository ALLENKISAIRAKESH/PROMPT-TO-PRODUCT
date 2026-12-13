import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { ProblemStatement, TeamView } from '../types/admin';
import { getMockDb, subscribeMockDb, updateMockDb } from './mockStore';
import { buildTeamViews } from './participantsService';

async function syncProblemUpsert(ps: ProblemStatement): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  await supabase.from('problem_statements').upsert(
    {
      id: ps.id,
      code: ps.code,
      title: ps.title,
      description: ps.description,
      domain: ps.domain,
      max_teams: ps.max_teams,
      is_published: ps.is_published,
      created_at: ps.created_at,
    },
    { onConflict: 'code' },
  );
}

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

  async create(
    input: Omit<ProblemStatement, 'id' | 'created_at'>,
  ): Promise<ProblemStatement> {
    const id =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `ps-${Date.now()}`;
    const created: ProblemStatement = {
      ...input,
      id,
      created_at: new Date().toISOString(),
    };
    updateMockDb((draft) => {
      draft.problem_statements.push(created);
    });
    await syncProblemUpsert(created);
    return created;
  },

  async importBatch(items: Omit<ProblemStatement, 'id' | 'created_at'>[]): Promise<{
    created: number;
    updated: number;
  }> {
    let createdCount = 0;
    let updatedCount = 0;
    const toSync: ProblemStatement[] = [];

    updateMockDb((draft) => {
      for (const item of items) {
        const existingIdx = draft.problem_statements.findIndex(
          (ps) => ps.code.toUpperCase() === item.code.toUpperCase(),
        );
        if (existingIdx >= 0) {
          draft.problem_statements[existingIdx] = {
            ...draft.problem_statements[existingIdx],
            ...item,
          };
          toSync.push(draft.problem_statements[existingIdx]);
          updatedCount += 1;
        } else {
          const row: ProblemStatement = {
            ...item,
            id:
              typeof crypto !== 'undefined' && crypto.randomUUID
                ? crypto.randomUUID()
                : `ps-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            created_at: new Date().toISOString(),
          };
          draft.problem_statements.push(row);
          toSync.push(row);
          createdCount += 1;
        }
      }
    });

    if (isSupabaseConfigured && supabase && toSync.length > 0) {
      const { data: syncedRows } = await supabase
        .from('problem_statements')
        .upsert(
          toSync.map((ps) => ({
            id: ps.id,
            code: ps.code,
            title: ps.title,
            description: ps.description,
            domain: ps.domain,
            max_teams: ps.max_teams,
            is_published: ps.is_published,
            created_at: ps.created_at,
          })),
          { onConflict: 'code' },
        )
        .select('*');

      if (syncedRows && syncedRows.length > 0) {
        updateMockDb((draft) => {
          for (const dbRow of syncedRows as ProblemStatement[]) {
            const idx = draft.problem_statements.findIndex(
              (p) => p.code.toUpperCase() === dbRow.code.toUpperCase(),
            );
            if (idx >= 0) {
              draft.problem_statements[idx] = dbRow;
            }
          }
        });
      }
    }

    return { created: createdCount, updated: updatedCount };
  },

  async update(
    id: string,
    patch: Partial<Omit<ProblemStatement, 'id' | 'created_at'>>,
  ): Promise<void> {
    let updatedRow: ProblemStatement | undefined;
    updateMockDb((draft) => {
      const idx = draft.problem_statements.findIndex((ps) => ps.id === id);
      if (idx >= 0) {
        draft.problem_statements[idx] = { ...draft.problem_statements[idx], ...patch };
        updatedRow = draft.problem_statements[idx];
      }
    });
    if (updatedRow && isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('problem_statements')
        .update({
          title: updatedRow.title,
          description: updatedRow.description,
          domain: updatedRow.domain,
          max_teams: updatedRow.max_teams,
          is_published: updatedRow.is_published,
        })
        .eq('code', updatedRow.code);
      if (error) {
        throw new Error(error.message);
      }
    }
  },

  async remove(id: string): Promise<void> {
    let targetCode: string | null = null;
    updateMockDb((draft) => {
      const target = draft.problem_statements.find((ps) => ps.id === id);
      targetCode = target?.code ?? null;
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
    if (isSupabaseConfigured && supabase) {
      const query = targetCode
        ? supabase.from('problem_statements').delete().eq('code', targetCode)
        : supabase.from('problem_statements').delete().eq('id', id);
      const { error } = await query;
      if (error) {
        throw new Error(error.message);
      }
    }
  },

  async removeAll(): Promise<void> {
    updateMockDb((draft) => {
      draft.problem_statements = [];
      draft.problem_statement_selections = [];
      draft.teams.forEach((team) => {
        team.problem_statement_id = null;
      });
    });
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('problem_statements')
        .delete()
        .not('id', 'is', null);
      if (error) {
        throw new Error(error.message);
      }
    }
  },

  async togglePublish(id: string, isPublished: boolean): Promise<void> {
    await this.update(id, { is_published: isPublished });
  },

  async toggleAllPublished(isPublished: boolean): Promise<void> {
    let updated: ProblemStatement[] = [];
    updateMockDb((draft) => {
      draft.problem_statements = draft.problem_statements.map((ps) => ({
        ...ps,
        is_published: isPublished,
      }));
      updated = draft.problem_statements;
    });
    if (isSupabaseConfigured && supabase && updated.length > 0) {
      const { error } = await supabase
        .from('problem_statements')
        .update({ is_published: isPublished })
        .in(
          'code',
          updated.map((p) => p.code),
        );
      if (error) {
        throw new Error(error.message);
      }
    }
  },

  subscribe(listener: () => void): () => void {
    return subscribeMockDb(listener);
  },
};
