import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

const backupUrl = import.meta.env.VITE_BACKUP_SUPABASE_URL as string | undefined;
const backupAnonKey = import.meta.env.VITE_BACKUP_SUPABASE_ANON_KEY as string | undefined;

export const backupServerUrl =
  (import.meta.env.VITE_BACKUP_SERVER_URL as string | undefined)?.replace(/\/+$/, '') ||
  'http://localhost:4000';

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

export const backupServerClient: SupabaseClient = createClient(
  backupServerUrl,
  'backup-server-local-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey: 'ptp-backup-server-auth',
    },
  },
);

export type SupabaseConnectionMode = 'primary' | 'backup' | 'backup-server';

const MODE_STORAGE_KEY = 'ptp_supabase_active_mode_v2';
const MANUAL_MODE_STORAGE_KEY = 'ptp_supabase_manual_mode_v2';

function loadInitialMode(): SupabaseConnectionMode {
  if (!primarySupabase && backupSupabase) return 'backup';
  try {
    // Clear legacy v1 keys so browsers stuck on old manual failover modes reset cleanly to Primary
    localStorage.removeItem('ptp_supabase_active_mode');
    localStorage.removeItem('ptp_supabase_manual_mode');
    const isManual = localStorage.getItem(MANUAL_MODE_STORAGE_KEY) === 'true';
    const saved = localStorage.getItem(MODE_STORAGE_KEY);
    if (isManual && saved === 'backup' && backupSupabase) return 'backup';
    if (isManual && saved === 'backup-server') return 'backup-server';
  } catch {
    // Ignore storage errors
  }
  return 'primary';
}

let activeMode: SupabaseConnectionMode = loadInitialMode();
let manualOverride = (() => {
  try {
    return localStorage.getItem(MANUAL_MODE_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
})();
let primaryHealthy = Boolean(primarySupabase);
let primaryFailureStreak = 0;
let backupHealthy = Boolean(backupSupabase);
let backupServerHealthy = false;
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
    backupServerHealthy,
    backupServerUrl,
    lastHealthCheckAt,
  };
}

export function subscribeSupabaseStatus(listener: () => void): () => void {
  statusListeners.add(listener);
  return () => statusListeners.delete(listener);
}

export function setActiveSupabaseMode(mode: SupabaseConnectionMode, manual = false): void {
  if (mode === 'backup' && !backupSupabase) return;
  if (mode === 'primary' && !primarySupabase) return;
  activeMode = mode;
  manualOverride = mode === 'primary' ? false : manual;
  try {
    localStorage.setItem(MODE_STORAGE_KEY, mode);
    localStorage.setItem(MANUAL_MODE_STORAGE_KEY, String(manualOverride));
  } catch {
    // Ignore storage errors
  }
  notifyStatusListeners();
}

export function getActiveClient(): SupabaseClient | null {
  if (activeMode === 'backup-server') return backupServerClient;
  if (activeMode === 'backup' && backupSupabase) return backupSupabase;
  return primarySupabase ?? backupSupabase ?? (backupServerHealthy ? backupServerClient : null);
}

async function pingClient(client: SupabaseClient | null): Promise<boolean> {
  if (!client) return false;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 12_000);
    const { error } = await client
      .from('hackathon_timer')
      .select('id')
      .limit(1)
      .abortSignal(controller.signal);
    window.clearTimeout(timer);
    if (!error) return true;
    const msg = error.message?.toLowerCase() ?? '';
    return !msg.includes('fetch') && !msg.includes('network') && !msg.includes('abort');
  } catch {
    return false;
  }
}

async function pingBackupServer(): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 2500);
    const res = await fetch(`${backupServerUrl}/health`, { signal: controller.signal });
    window.clearTimeout(timer);
    return res.ok;
  } catch {
    return false;
  }
}

export async function checkSupabaseHealth(): Promise<{
  primaryHealthy: boolean;
  backupHealthy: boolean;
  backupServerHealthy: boolean;
  activeMode: SupabaseConnectionMode;
}> {
  const [pOk, bOk, sOk] = await Promise.all([
    pingClient(primarySupabase),
    pingClient(backupSupabase),
    pingBackupServer(),
  ]);
  if (pOk) {
    primaryFailureStreak = 0;
  } else {
    primaryFailureStreak += 1;
  }
  primaryHealthy = pOk;
  backupHealthy = bOk;
  backupServerHealthy = sOk;
  lastHealthCheckAt = new Date().toISOString();

  // Tiered automatic failover & auto-recovery: require 3 consecutive primary failures
  // before switching away from Primary so congested venue Wi-Fi never flaps auth sessions.
  if (!primaryHealthy && primaryFailureStreak >= 3) {
    if (backupHealthy) {
      if (activeMode !== 'backup') setActiveSupabaseMode('backup', false);
      else notifyStatusListeners();
    } else if (backupServerHealthy) {
      if (activeMode !== 'backup-server') setActiveSupabaseMode('backup-server', false);
      else notifyStatusListeners();
    } else {
      notifyStatusListeners();
    }
  } else if (primaryHealthy && !manualOverride && activeMode !== 'primary') {
    // Primary Supabase recovered -> automatically restore Primary
    setActiveSupabaseMode('primary', false);
  } else {
    notifyStatusListeners();
  }

  return { primaryHealthy, backupHealthy, backupServerHealthy, activeMode };
}

export async function triggerBackupServerPull(): Promise<{
  ok: boolean;
  pulledRows?: number;
  error?: string;
}> {
  try {
    const res = await fetch(`${backupServerUrl}/api/sync/pull`, { method: 'POST' });
    return (await res.json()) as { ok: boolean; pulledRows?: number; error?: string };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Backup server unreachable' };
  }
}

export async function triggerBackupServerPush(): Promise<{
  ok: boolean;
  pushedRows?: number;
  error?: string;
}> {
  try {
    const res = await fetch(`${backupServerUrl}/api/sync/push`, { method: 'POST' });
    return (await res.json()) as { ok: boolean; pushedRows?: number; error?: string };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Backup server unreachable' };
  }
}

// Failover-aware Proxy so all existing imports of `supabase` automatically switch across Primary -> Backup -> Backup Server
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

if (typeof window !== 'undefined' && isSupabaseConfigured) {
  void checkSupabaseHealth();
  window.addEventListener('offline', () => void checkSupabaseHealth());
  window.addEventListener('online', () => void checkSupabaseHealth());
  window.setInterval(() => {
    void checkSupabaseHealth();
  }, 30_000);
}
