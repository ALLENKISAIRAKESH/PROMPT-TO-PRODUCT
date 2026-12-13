import type { AdminAccount, EvaluationCriterion, HackathonSettings } from '../types/admin';
import { getMockDb, resetMockDb, subscribeMockDb, updateMockDb } from './mockStore';

export const settingsService = {
  getSettings(): HackathonSettings {
    return getMockDb().settings;
  },

  updateSettings(
    patch: Partial<
      Pick<
        HackathonSettings,
        | 'hackathon_name'
        | 'event_date'
        | 'venue'
        | 'min_team_size'
        | 'max_team_size'
        | 'registration_open'
        | 'attendance_optional'
        | 'results_published'
      >
    >,
  ): HackathonSettings {
    let updated!: HackathonSettings;
    updateMockDb((draft) => {
      draft.settings = {
        ...draft.settings,
        ...patch,
        updated_at: new Date().toISOString(),
      };
      updated = draft.settings;
    });
    return updated;
  },

  updateCriteria(criteria: EvaluationCriterion[]): void {
    updateMockDb((draft) => {
      draft.settings.evaluation_criteria = criteria;
      draft.settings.updated_at = new Date().toISOString();
    });
  },

  addAdminAccount(account: Omit<AdminAccount, 'id' | 'added_at'>): AdminAccount {
    const created: AdminAccount = {
      ...account,
      id: `adm-${Date.now()}`,
      added_at: new Date().toISOString(),
    };
    updateMockDb((draft) => {
      draft.settings.admin_accounts.push(created);
    });
    return created;
  },

  removeAdminAccount(id: string): void {
    updateMockDb((draft) => {
      draft.settings.admin_accounts = draft.settings.admin_accounts.filter((a) => a.id !== id);
    });
  },

  resetDemoData(): void {
    resetMockDb();
  },

  subscribe(listener: () => void): () => void {
    return subscribeMockDb(listener);
  },
};
