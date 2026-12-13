import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

const backupUrl = import.meta.env.VITE_BACKUP_SUPABASE_URL as string | undefined;
const backupAnonKey = import.meta.env.VITE_BACKUP_SUPABASE_ANON_KEY as string | undefined;

function isValidConfig(url?: string, key?: string): boolean {
  return Boolean(
    url &&
      key &&
      !url.includes('your-project-ref') &&
      !url.includes('your-backup-project-ref') &&
      !key.includes('your-anon-key') &&
      !key.includes('your-backup-anon-key'),
  );
}

export const isPrimarySupabaseConfigured = isValidConfig(supabaseUrl, supabaseAnonKey);
export const isBackupSupabaseConfigured = isValidConfig(backupUrl, backupAnonKey);
export const isSupabaseConfigured = isPrimarySupabaseConfigured || isBackupSupabaseConfigured;

export const primarySupabase: SupabaseClient | null = isPrimarySupabaseConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: 'ptp-primary-auth',
      },
    })
  : null;

export const backupSupabase: SupabaseClient | null = isBackupSupabaseConfigured
  ? createClient(backupUrl!, backupAnonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: 'ptp-backup-auth',
      },
    })
  : null;

export type SupabaseConnectionMode = 'primary' | 'backup';

const MODE_STORAGE_KEY = 'ptp_supabase_active_mode';

function loadInitialMode(): SupabaseConnectionMode {
  if (!primarySupabase && backupSupabase) return 'backup';
  try {
    const saved = localStorage.getItem(MODE_STORAGE_KEY);
    if (saved === 'backup' && backupSupabase) return 'backup';
  } catch {
    // Ignore storage errors
  }
  return 'primary';
}

let activeMode: SupabaseConnectionMode = loadInitialMode();
let primaryHealthy = Boolean(primarySupabase);
let backupHealthy = Boolean(backupSupabase);
let lastHealthCheckAt: string | null = null;
const statusListeners = new Set<() => void>();

function notifyStatusListeners() {
  statusListeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // Ignore listener errors
    }
  });
}

export function getActiveSupabaseMode(): SupabaseConnectionMode {
  return activeMode;
}

export function getSupabaseStatus() {
  return {
    activeMode,
    primaryConfigured: isPrimarySupabaseConfigured,
    backupConfigured: isBackupSupabaseConfigured,
    primaryHealthy,
    backupHealthy,
    lastHealthCheckAt,
  };
}

export function subscribeSupabaseStatus(listener: () => void): () => void {
  statusListeners.add(listener);
  return () => statusListeners.delete(listener);
}

export function setActiveSupabaseMode(mode: SupabaseConnectionMode): void {
  if (mode === 'backup' && !backupSupabase) return;
  if (mode === 'primary' && !primarySupabase) return;
  activeMode = mode;
  try {
    localStorage.setItem(MODE_STORAGE_KEY, mode);
  } catch {
    // Ignore storage errors
  }
  notifyStatusListeners();
}

export function getActiveClient(): SupabaseClient | null {
  if (activeMode === 'backup' && backupSupabase) return backupSupabase;
  return primarySupabase ?? backupSupabase;
}

async function pingClient(client: SupabaseClient | null): Promise<boolean> {
  if (!client) return false;
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 5000);
    const { error } = await client
      .from('hackathon_timer')
      .select('id')
      .limit(1)
      .abortSignal(controller.signal);
    window.clearTimeout(timer);
    // Any non-network response (even empty table) means Supabase is reachable
    if (!error) return true;
    const msg = error.message?.toLowerCase() ?? '';
    return !msg.includes('fetch') && !msg.includes('network') && !msg.includes('abort');
  } catch {
    return false;
  }
}

export async function checkSupabaseHealth(): Promise<{
  primaryHealthy: boolean;
  backupHealthy: boolean;
  activeMode: SupabaseConnectionMode;
}> {
  const [pOk, bOk] = await Promise.all([
    pingClient(primarySupabase),
    pingClient(backupSupabase),
  ]);
  primaryHealthy = pOk;
  backupHealthy = bOk;
  lastHealthCheckAt = new Date().toISOString();

  // Automatic failover if primary is down and backup is healthy
  if (!primaryHealthy && backupHealthy && activeMode === 'primary') {
    setActiveSupabaseMode('backup');
  } else {
    notifyStatusListeners();
  }

  return { primaryHealthy, backupHealthy, activeMode };
}

// Failover-aware Proxy so all existing imports of `supabase` automatically switch to Backup on failure
export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? (new Proxy({} as SupabaseClient, {
      get(_target, prop) {
        const client = getActiveClient();
        if (!client) return undefined;
        const value = Reflect.get(client, prop, client);
        if (typeof value === 'function') {
          return value.bind(client);
        }
        return value;
      },
    }) as SupabaseClient)
  : null;

// Periodic background health check when Backup Supabase is configured
if (typeof window !== 'undefined' && isPrimarySupabaseConfigured && isBackupSupabaseConfigured) {
  window.setInterval(() => {
    void checkSupabaseHealth();
  }, 30_000);
}
