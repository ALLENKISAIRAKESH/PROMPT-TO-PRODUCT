import type { SupabaseClient } from '@supabase/supabase-js';
import {
  backupServerUrl,
  backupSupabase,
  isBackupSupabaseConfigured,
  isPrimarySupabaseConfigured,
  primarySupabase,
} from '../lib/supabase';

// Ordered by foreign-key dependencies so upserts succeed cleanly
const SYNC_TABLES: { table: string; conflictKey: string }[] = [
  { table: 'participants', conflictKey: 'id' },
  { table: 'problem_statements', conflictKey: 'id' },
  { table: 'teams', conflictKey: 'id' },
  { table: 'problem_statement_selections', conflictKey: 'team_id' },
  { table: 'team_members', conflictKey: 'id' },
  { table: 'submissions', conflictKey: 'id' },
  { table: 'hackathon_timer', conflictKey: 'id' },
  { table: 'ptp_attendance_sessions', conflictKey: 'id' },
  { table: 'ptp_attendance_records', conflictKey: 'id' },
  { table: 'ptp_certificate_templates', conflictKey: 'id' },
  { table: 'ptp_certificate_rules', conflictKey: 'id' },
  { table: 'ptp_certificate_entitlements', conflictKey: 'id' },
  { table: 'ptp_certificates', conflictKey: 'id' },
  { table: 'ptp_verification_settings', conflictKey: 'event_id' },
  { table: 'ptp_seating_rooms', conflictKey: 'id' },
  { table: 'ptp_seating_allocations', conflictKey: 'team_id' },
];

export interface FailoverSyncResult {
  ok: boolean;
  direction: 'primary-to-backup' | 'backup-to-primary';
  syncedTables: number;
  totalRows: number;
  errors: string[];
  completedAt: string;
}

let lastSyncResult: FailoverSyncResult | null = null;
let syncInProgress = false;

async function syncDirection(
  source: SupabaseClient,
  target: SupabaseClient,
  direction: FailoverSyncResult['direction'],
): Promise<FailoverSyncResult> {
  if (syncInProgress) {
    return (
      lastSyncResult ?? {
        ok: false,
        direction,
        syncedTables: 0,
        totalRows: 0,
        errors: ['Synchronization already in progress.'],
        completedAt: new Date().toISOString(),
      }
    );
  }

  syncInProgress = true;
  const errors: string[] = [];
  let syncedTables = 0;
  let totalRows = 0;

  try {
    for (const { table, conflictKey } of SYNC_TABLES) {
      const { data, error: fetchErr } = await source.from(table).select('*');
      if (fetchErr) {
        // Skip optional tables that may not exist on older schemas
        if (!fetchErr.message.toLowerCase().includes('does not exist')) {
          errors.push(`${table} read: ${fetchErr.message}`);
        }
        continue;
      }

      const rows = (data ?? []) as Record<string, unknown>[];
      if (rows.length === 0) {
        syncedTables += 1;
        continue;
      }

      // Batch upserts in chunks of 200 rows
      let tableFailed = false;
      for (let i = 0; i < rows.length; i += 200) {
        const chunk = rows.slice(i, i + 200);
        const { error: upsertErr } = await target
          .from(table)
          .upsert(chunk, { onConflict: conflictKey, ignoreDuplicates: false });
        if (upsertErr) {
          errors.push(`${table} write: ${upsertErr.message}`);
          tableFailed = true;
          break;
        }
      }

      if (!tableFailed) {
        syncedTables += 1;
        totalRows += rows.length;
      }
    }

    lastSyncResult = {
      ok: errors.length === 0,
      direction,
      syncedTables,
      totalRows,
      errors,
      completedAt: new Date().toISOString(),
    };
    return lastSyncResult;
  } finally {
    syncInProgress = false;
  }
}

export const supabaseFailoverSync = {
  isReady(): boolean {
    return isPrimarySupabaseConfigured && isBackupSupabaseConfigured;
  },

  getLastSync(): FailoverSyncResult | null {
    return lastSyncResult;
  },

  async syncPrimaryToBackup(): Promise<FailoverSyncResult> {
    // Prefer server-side service_role sync on Render/local Backup Server to bypass client RLS limits
    try {
      const res = await fetch(`${backupServerUrl}/api/sync/primary-to-backup`, { method: 'POST' });
      const json = (await res.json()) as FailoverSyncResult;
      lastSyncResult = json;
      return json;
    } catch {
      // Fall back to client-side sync only if server is unreachable
    }
    if (!primarySupabase || !backupSupabase) {
      return {
        ok: false,
        direction: 'primary-to-backup',
        syncedTables: 0,
        totalRows: 0,
        errors: ['Configure both Primary and Backup Supabase credentials in .env first.'],
        completedAt: new Date().toISOString(),
      };
    }
    return syncDirection(primarySupabase, backupSupabase, 'primary-to-backup');
  },

  async syncBackupToPrimary(): Promise<FailoverSyncResult> {
    try {
      const res = await fetch(`${backupServerUrl}/api/sync/backup-to-primary`, { method: 'POST' });
      const json = (await res.json()) as FailoverSyncResult;
      lastSyncResult = json;
      return json;
    } catch {
      // Fall back to client-side sync only if server is unreachable
    }
    if (!primarySupabase || !backupSupabase) {
      return {
        ok: false,
        direction: 'backup-to-primary',
        syncedTables: 0,
        totalRows: 0,
        errors: ['Configure both Primary and Backup Supabase credentials in .env first.'],
        completedAt: new Date().toISOString(),
      };
    }
    return syncDirection(backupSupabase, primarySupabase, 'backup-to-primary');
  },
};
