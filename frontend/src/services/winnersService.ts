import type { WinnersState } from '../types/admin';
import { getMockDb, subscribeMockDb, updateMockDb } from './mockStore';
import { supabaseSync } from './supabaseSync';

export const winnersService = {
  getWinners(): WinnersState {
    return getMockDb().winners;
  },

  getUniqueTracks(): string[] {
    const domains = getMockDb().problem_statements.map((p) => p.domain);
    return Array.from(new Set(domains));
  },

  setOverallWinner(place: 'first_team_id' | 'second_team_id' | 'third_team_id', teamId: string | null): void {
    let next!: WinnersState;
    updateMockDb((draft) => {
      draft.winners.overall[place] = teamId;
      next = draft.winners;
    });
    void supabaseSync.saveWinnersToSupabase(next);
  },

  setTrackWinner(domain: string, teamId: string | null): void {
    let next!: WinnersState;
    updateMockDb((draft) => {
      draft.winners.track_winners[domain] = teamId;
      next = draft.winners;
    });
    void supabaseSync.saveWinnersToSupabase(next);
  },

  async publishResults(published: boolean): Promise<{ state: WinnersState; synced: boolean; error?: string }> {
    let next!: WinnersState;
    updateMockDb((draft) => {
      draft.winners.published = published;
      draft.winners.published_at = published ? new Date().toISOString() : null;
      draft.settings.results_published = published;
      next = draft.winners;
    });
    const res = await supabaseSync.saveWinnersToSupabase(next);
    return { state: next, synced: res.ok, error: res.error };
  },

  subscribe(listener: () => void): () => void {
    return subscribeMockDb(listener);
  },
};
