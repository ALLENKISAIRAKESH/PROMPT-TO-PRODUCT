import { backupServerUrl, isSupabaseConfigured, supabase } from '../lib/supabase';
import type { AdminAccount, EvaluationCriterion, HackathonSettings } from '../types/admin';
import { getMockDb, resetMockDb, subscribeMockDb, updateMockDb } from './mockStore';

let lastSettingsFetchAt = 0;

export const settingsService = {
  getSettings(): HackathonSettings {
    return getMockDb().settings;
  },

  async fetchRemoteSettings(force = false): Promise<HackathonSettings> {
    if (!isSupabaseConfigured || !supabase) return getMockDb().settings;
    if (!force && Date.now() - lastSettingsFetchAt < 5000) {
      return getMockDb().settings;
    }
    lastSettingsFetchAt = Date.now();
    try {
      const { data, error } = await supabase
        .from('ptp_verification_settings')
        .select('published_config')
        .eq('event_id', 'PTP-2026-SETTINGS')
        .maybeSingle();
      if (!error && data && data.published_config) {
        const cfg = data.published_config as {
          min_team_size?: number;
          max_team_size?: number;
        };
        const minSize = Number(cfg.min_team_size);
        const maxSize = Number(cfg.max_team_size);
        const cur = getMockDb().settings;
        if (
          Number.isFinite(minSize) &&
          Number.isFinite(maxSize) &&
          minSize >= 1 &&
          maxSize >= minSize &&
          (cur.min_team_size !== minSize || cur.max_team_size !== maxSize)
        ) {
          updateMockDb((draft) => {
            draft.settings = {
              ...draft.settings,
              min_team_size: minSize,
              max_team_size: maxSize,
              updated_at: new Date().toISOString(),
            };
          });
        }
      }
    } catch {
      // Ignore transient network errors
    }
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

    if (patch.min_team_size !== undefined || patch.max_team_size !== undefined) {
      const payload = {
        min_team_size: updated.min_team_size,
        max_team_size: updated.max_team_size,
      };
      void fetch(`${backupServerUrl}/api/admin/event-settings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }).catch(() => {
        if (isSupabaseConfigured && supabase) {
          void supabase.from('ptp_verification_settings').upsert(
            {
              event_id: 'PTP-2026-SETTINGS',
              version: 1,
              published_config: payload,
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'event_id' },
          );
        }
      });
    }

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
