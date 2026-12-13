import type { WinnersState } from '../types/admin';
import { getMockDb, subscribeMockDb, updateMockDb } from './mockStore';

export const winnersService = {
  getWinners(): WinnersState {
    return getMockDb().winners;
  },

  getUniqueTracks(): string[] {
    const domains = getMockDb().problem_statements.map((p) => p.domain);
    return Array.from(new Set(domains));
  },

  setOverallWinner(place: 'first_team_id' | 'second_team_id' | 'third_team_id', teamId: string | null): void {
    updateMockDb((draft) => {
      draft.winners.overall[place] = teamId;
    });
  },

  setTrackWinner(domain: string, teamId: string | null): void {
    updateMockDb((draft) => {
      draft.winners.track_winners[domain] = teamId;
    });
  },

  publishResults(published: boolean): WinnersState {
    let next!: WinnersState;
    updateMockDb((draft) => {
      draft.winners.published = published;
      draft.winners.published_at = published ? new Date().toISOString() : null;
      draft.settings.results_published = published;
      next = draft.winners;
    });
    return next;
  },

  subscribe(listener: () => void): () => void {
    return subscribeMockDb(listener);
  },
};
