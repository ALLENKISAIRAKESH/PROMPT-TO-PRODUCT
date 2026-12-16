import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { CheckpointInterval, HackathonTimerState } from '../types/admin';
import { getMockDb, subscribeMockDb, updateMockDb } from './mockStore';

export function computeRemainingSeconds(timer: HackathonTimerState, nowMs = Date.now()): number {
  if (timer.status === 'idle') {
    return timer.duration_seconds;
  }
  if (timer.status === 'ended') {
    return 0;
  }
  if (timer.status === 'paused') {
    return Math.max(0, timer.remaining_seconds_at_pause ?? timer.duration_seconds);
  }
  if (timer.status === 'running' && timer.start_time) {
    const elapsedSec = Math.max(
      0,
      Math.floor((nowMs - new Date(timer.start_time).getTime()) / 1000),
    );
    return Math.max(0, timer.duration_seconds - elapsedSec);
  }
  return timer.duration_seconds;
}

async function syncTimerToSupabase(nextState: HackathonTimerState): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const basePayload = {
    id: 'main',
    status: nextState.status,
    start_time: nextState.start_time,
    duration_seconds: nextState.duration_seconds,
    remaining_seconds_at_pause: nextState.remaining_seconds_at_pause,
    checkpoint_interval_minutes: nextState.checkpoint_interval_minutes,
    announcement: nextState.announcement,
    announcement_updated_at: nextState.announcement_updated_at,
    updated_at: nextState.updated_at,
  };
  const extendedPayload = {
    ...basePayload,
    attendance_frozen: Boolean(nextState.attendance_frozen),
    submissions_frozen: Boolean(nextState.submissions_frozen),
    committee_visible: nextState.committee_visible ?? true,
    admin_submissions_locked: Boolean(nextState.admin_submissions_locked),
    team_edit_locked: Boolean(nextState.team_edit_locked),
  };
  try {
    const { error } = await supabase.from('hackathon_timer').upsert({
      ...extendedPayload,
      registration_closed: Boolean(nextState.registration_closed),
    });
    if (error && error.message?.toLowerCase().includes('column')) {
      const { error: retryErr } = await supabase
        .from('hackathon_timer')
        .upsert(extendedPayload);
      if (retryErr && retryErr.message?.toLowerCase().includes('column')) {
        await supabase.from('hackathon_timer').upsert(basePayload);
      }
    }
  } catch {
    // Non-blocking when schema isn't provisioned yet
  }
}

export const timerService = {
  async fetchFromSupabase(): Promise<void> {
    if (!isSupabaseConfigured || !supabase) return;
    try {
      const { data, error } = await supabase
        .from('hackathon_timer')
        .select('*')
        .eq('id', 'main')
        .maybeSingle();
      if (!error && data) {
        updateMockDb((draft) => {
          draft.hackathon_timer = {
            ...draft.hackathon_timer,
            ...(data as Partial<HackathonTimerState>),
          };
        });
      }
    } catch {
      // Ignore transient network errors
    }
  },

  getState(): HackathonTimerState {
    return getMockDb().hackathon_timer;
  },

  start(durationSeconds?: number, startTimeIso?: string): HackathonTimerState {
    let result!: HackathonTimerState;
    updateMockDb((draft) => {
      const duration = durationSeconds ?? draft.hackathon_timer.duration_seconds;
      const startIso = startTimeIso ?? new Date().toISOString();
      draft.hackathon_timer = {
        ...draft.hackathon_timer,
        status: 'running',
        start_time: startIso,
        duration_seconds: duration,
        remaining_seconds_at_pause: null,
        updated_at: new Date().toISOString(),
      };
      result = draft.hackathon_timer;
    });
    void syncTimerToSupabase(result);
    return result;
  },

  pause(): HackathonTimerState {
    let result!: HackathonTimerState;
    updateMockDb((draft) => {
      const remaining = computeRemainingSeconds(draft.hackathon_timer);
      draft.hackathon_timer = {
        ...draft.hackathon_timer,
        status: 'paused',
        remaining_seconds_at_pause: remaining,
        updated_at: new Date().toISOString(),
      };
      result = draft.hackathon_timer;
    });
    void syncTimerToSupabase(result);
    return result;
  },

  resume(): HackathonTimerState {
    let result!: HackathonTimerState;
    updateMockDb((draft) => {
      const remaining =
        draft.hackathon_timer.remaining_seconds_at_pause ?? draft.hackathon_timer.duration_seconds;
      const elapsedAlready = Math.max(0, draft.hackathon_timer.duration_seconds - remaining);
      const effectiveStart = new Date(Date.now() - elapsedAlready * 1000).toISOString();
      draft.hackathon_timer = {
        ...draft.hackathon_timer,
        status: 'running',
        start_time: effectiveStart,
        remaining_seconds_at_pause: null,
        updated_at: new Date().toISOString(),
      };
      result = draft.hackathon_timer;
    });
    void syncTimerToSupabase(result);
    return result;
  },

  reset(durationSeconds = 6 * 3600): HackathonTimerState {
    let result!: HackathonTimerState;
    updateMockDb((draft) => {
      draft.hackathon_timer = {
        ...draft.hackathon_timer,
        status: 'idle',
        start_time: null,
        duration_seconds: durationSeconds,
        remaining_seconds_at_pause: null,
        updated_at: new Date().toISOString(),
      };
      result = draft.hackathon_timer;
    });
    void syncTimerToSupabase(result);
    return result;
  },

  setDurationHours(hours: number): HackathonTimerState {
    return this.setDurationSeconds(Math.max(10, Math.round(hours * 3600)));
  },

  setDurationSeconds(seconds: number): HackathonTimerState {
    const durationSeconds = Math.max(10, Math.round(seconds));
    let result!: HackathonTimerState;
    updateMockDb((draft) => {
      draft.hackathon_timer = {
        ...draft.hackathon_timer,
        duration_seconds: durationSeconds,
        remaining_seconds_at_pause:
          draft.hackathon_timer.status === 'paused' ? durationSeconds : null,
        updated_at: new Date().toISOString(),
      };
      result = draft.hackathon_timer;
    });
    void syncTimerToSupabase(result);
    return result;
  },

  addManualCheckpoint(label: string, atMinutes: number): HackathonTimerState {
    const cleanLabel = label.trim();
    const safeMinutes = Math.max(0, Math.round(Number(atMinutes) || 0));
    let result!: HackathonTimerState;
    updateMockDb((draft) => {
      const existing = draft.hackathon_timer.manual_checkpoints ?? [];
      draft.hackathon_timer = {
        ...draft.hackathon_timer,
        manual_checkpoints: [
          ...existing,
          {
            id: `mcp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            label: cleanLabel || `Checkpoint @ ${safeMinutes}m`,
            at_minutes: safeMinutes,
            reached: false,
          },
        ].sort((a, b) => a.at_minutes - b.at_minutes),
        updated_at: new Date().toISOString(),
      };
      result = draft.hackathon_timer;
    });
    void syncTimerToSupabase(result);
    return result;
  },

  toggleManualCheckpoint(id: string): HackathonTimerState {
    let result!: HackathonTimerState;
    updateMockDb((draft) => {
      const existing = draft.hackathon_timer.manual_checkpoints ?? [];
      draft.hackathon_timer = {
        ...draft.hackathon_timer,
        manual_checkpoints: existing.map((cp) =>
          cp.id === id ? { ...cp, reached: !cp.reached } : cp,
        ),
        updated_at: new Date().toISOString(),
      };
      result = draft.hackathon_timer;
    });
    void syncTimerToSupabase(result);
    return result;
  },

  removeManualCheckpoint(id: string): HackathonTimerState {
    let result!: HackathonTimerState;
    updateMockDb((draft) => {
      const existing = draft.hackathon_timer.manual_checkpoints ?? [];
      draft.hackathon_timer = {
        ...draft.hackathon_timer,
        manual_checkpoints: existing.filter((cp) => cp.id !== id),
        updated_at: new Date().toISOString(),
      };
      result = draft.hackathon_timer;
    });
    void syncTimerToSupabase(result);
    return result;
  },

  setCheckpointInterval(minutes: CheckpointInterval): HackathonTimerState {
    const safeMinutes = Math.max(1, Math.min(720, Math.round(Number(minutes) || 30)));
    let result!: HackathonTimerState;
    updateMockDb((draft) => {
      draft.hackathon_timer = {
        ...draft.hackathon_timer,
        checkpoint_interval_minutes: safeMinutes,
        updated_at: new Date().toISOString(),
      };
      result = draft.hackathon_timer;
    });
    void syncTimerToSupabase(result);
    return result;
  },

  broadcastAnnouncement(message: string): HackathonTimerState {
    let result!: HackathonTimerState;
    updateMockDb((draft) => {
      draft.hackathon_timer = {
        ...draft.hackathon_timer,
        announcement: message.trim(),
        announcement_updated_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      result = draft.hackathon_timer;
    });
    void syncTimerToSupabase(result);
    return result;
  },

  setWindowFreeze(patch: {
    attendance_frozen?: boolean;
    submissions_frozen?: boolean;
    committee_visible?: boolean;
    admin_submissions_locked?: boolean;
    team_edit_locked?: boolean;
    registration_closed?: boolean;
  }): HackathonTimerState {
    let result!: HackathonTimerState;
    updateMockDb((draft) => {
      draft.hackathon_timer = {
        ...draft.hackathon_timer,
        ...patch,
        updated_at: new Date().toISOString(),
      };
      result = draft.hackathon_timer;
    });
    void syncTimerToSupabase(result);
    return result;
  },

  subscribe(listener: (state: HackathonTimerState) => void): () => void {
    const unsubMock = subscribeMockDb(() => listener(getMockDb().hackathon_timer));
    let unsubSupabase: (() => void) | null = null;

    if (isSupabaseConfigured && supabase) {
      const channel = supabase
        .channel('pixelhacks_timer_sync')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'hackathon_timer' },
          (payload) => {
            if (payload.new && typeof payload.new === 'object') {
              const incoming = payload.new as HackathonTimerState;
              updateMockDb((draft) => {
                draft.hackathon_timer = incoming;
              });
            }
          },
        )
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
