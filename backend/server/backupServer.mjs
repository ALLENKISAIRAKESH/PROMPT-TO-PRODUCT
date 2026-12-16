import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const PORT = Number(process.env.PORT ?? process.env.BACKUP_SERVER_PORT ?? 4000);
const HOST = process.env.BACKUP_SERVER_HOST ?? '0.0.0.0';
const DATA_DIR = path.resolve(process.cwd(), 'backend', 'server', 'data');
const DB_FILE = path.join(DATA_DIR, 'backup-db.json');

const SUPABASE_URL = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL ?? '';
const SUPABASE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.VITE_SUPABASE_ANON_KEY ?? '';

const BACKUP_SUPABASE_URL =
  process.env.BACKUP_SUPABASE_URL ?? process.env.VITE_BACKUP_SUPABASE_URL ?? '';
const BACKUP_SUPABASE_KEY =
  process.env.BACKUP_SUPABASE_SERVICE_ROLE_KEY ?? process.env.VITE_BACKUP_SUPABASE_ANON_KEY ?? '';

const supabaseAdmin =
  SUPABASE_URL && SUPABASE_KEY
    ? createClient(SUPABASE_URL, SUPABASE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;

const backupSupabaseAdmin =
  BACKUP_SUPABASE_URL && BACKUP_SUPABASE_KEY
    ? createClient(BACKUP_SUPABASE_URL, BACKUP_SUPABASE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;

const TABLES = [
  'participants',
  'problem_statements',
  'teams',
  'problem_statement_selections',
  'team_members',
  'submissions',
  'hackathon_timer',
  'ptp_attendance_sessions',
  'ptp_attendance_records',
  'ptp_certificate_templates',
  'ptp_certificate_rules',
  'ptp_certificate_entitlements',
  'ptp_certificates',
  'ptp_verification_settings',
  'ptp_seating_rooms',
  'ptp_seating_allocations',
];

function createEmptyDb() {
  const tables = {};
  for (const t of TABLES) tables[t] = [];
  return {
    tables,
    dirtyTables: [],
    lastPullAt: null,
    lastPushAt: null,
    updatedAt: new Date().toISOString(),
  };
}

function loadDb() {
  try {
    if (!fs.existsSync(DB_FILE)) return createEmptyDb();
    const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    const base = createEmptyDb();
    return {
      ...base,
      ...parsed,
      tables: { ...base.tables, ...(parsed.tables ?? {}) },
      dirtyTables: Array.isArray(parsed.dirtyTables) ? parsed.dirtyTables : [],
    };
  } catch {
    return createEmptyDb();
  }
}

let db = loadDb();

function saveDb() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  db.updatedAt = new Date().toISOString();
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

function markDirty(table) {
  if (!db.dirtyTables.includes(table)) {
    db.dirtyTables.push(table);
  }
  saveDb();
}

async function pullFromSupabase() {
  if (!supabaseAdmin) {
    return { ok: false, error: 'SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY not configured.' };
  }
  const errors = [];
  let pulledRows = 0;

  for (const table of TABLES) {
    // Do not overwrite tables that have unsynced local writes from an outage
    if (db.dirtyTables.includes(table)) continue;
    try {
      const { data, error } = await supabaseAdmin.from(table).select('*');
      if (error) {
        if (!error.message.toLowerCase().includes('does not exist')) {
          errors.push(`${table}: ${error.message}`);
        }
        continue;
      }
      db.tables[table] = data ?? [];
      pulledRows += (data ?? []).length;
    } catch (err) {
      errors.push(`${table}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  db.lastPullAt = new Date().toISOString();
  saveDb();
  return { ok: errors.length === 0, pulledRows, errors, lastPullAt: db.lastPullAt };
}

async function pushToSupabase() {
  if (!supabaseAdmin) {
    return { ok: false, error: 'SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY not configured.' };
  }
  const errors = [];
  let pushedRows = 0;
  const remainingDirty = [];

  for (const table of TABLES) {
    if (!db.dirtyTables.includes(table)) continue;
    const rows = db.tables[table] ?? [];
    if (rows.length === 0) continue;

    let failed = false;
    for (let i = 0; i < rows.length; i += 200) {
      const chunk = rows.slice(i, i + 200);
      const { error } = await supabaseAdmin
        .from(table)
        .upsert(chunk, { onConflict: 'id', ignoreDuplicates: false });
      if (error) {
        errors.push(`${table}: ${error.message}`);
        failed = true;
        break;
      }
    }
    if (failed) {
      remainingDirty.push(table);
    } else {
      pushedRows += rows.length;
    }
  }

  db.dirtyTables = remainingDirty;
  db.lastPushAt = new Date().toISOString();
  saveDb();
  return { ok: errors.length === 0, pushedRows, errors, lastPushAt: db.lastPushAt };
}

async function syncBetweenSupabases(source, target, direction) {
  if (!source || !target) {
    return {
      ok: false,
      direction,
      syncedTables: 0,
      totalRows: 0,
      errors: [
        'BACKUP_SUPABASE_URL and BACKUP_SUPABASE_SERVICE_ROLE_KEY must be set on the backend server.',
      ],
      completedAt: new Date().toISOString(),
    };
  }
  const errors = [];
  let syncedTables = 0;
  let totalRows = 0;

  let sourceAuthEmailById = new Map();
  let targetAuthById = new Set();
  let targetAuthByEmail = new Map();
  try {
    const [{ data: srcAuthList }, { data: authList }] = await Promise.all([
      source.auth.admin.listUsers({ perPage: 1000 }),
      target.auth.admin.listUsers({ perPage: 1000 }),
    ]);
    for (const u of srcAuthList?.users ?? []) {
      if (u.email) sourceAuthEmailById.set(u.id, u.email.toLowerCase());
    }
    for (const u of authList?.users ?? []) {
      targetAuthById.add(u.id);
      if (u.email) targetAuthByEmail.set(u.email.toLowerCase(), u.id);
    }
  } catch {
    // Non-blocking if auth admin list is unavailable
  }

  const mapAuthId = (uid, fallbackEmail) => {
    if (!uid) return null;
    if (targetAuthById.has(uid)) return uid;
    const email = sourceAuthEmailById.get(uid) ?? (fallbackEmail ? String(fallbackEmail).toLowerCase() : null);
    return email ? (targetAuthByEmail.get(email) ?? null) : null;
  };

  for (const table of TABLES) {
    const conflictKey =
      table === 'ptp_verification_settings'
        ? 'event_id'
        : table === 'problem_statement_selections'
          ? 'team_id'
          : 'id';
    const { data, error: fetchErr } = await source.from(table).select('*');
    if (fetchErr) {
      if (!fetchErr.message.toLowerCase().includes('does not exist')) {
        errors.push(`${table} read: ${fetchErr.message}`);
      }
      continue;
    }
    let rows = data ?? [];
    if (rows.length === 0) {
      syncedTables += 1;
      continue;
    }
    if (table === 'participants') {
      const { data: existingTargetParticipants } = await target
        .from('participants')
        .select('email, auth_user_id');
      const existingTargetAuthByEmail = new Map(
        (existingTargetParticipants ?? [])
          .filter((p) => p.email && p.auth_user_id)
          .map((p) => [String(p.email).toLowerCase(), p.auth_user_id]),
      );
      rows = rows.map((row) => {
        const emailKey = String(row.email ?? '').toLowerCase();
        const mapped = mapAuthId(row.auth_user_id, row.email);
        return {
          ...row,
          auth_user_id: mapped ?? existingTargetAuthByEmail.get(emailKey) ?? null,
        };
      });
    } else if (table === 'ptp_attendance_sessions') {
      rows = rows.map((row) => ({
        ...row,
        created_by: mapAuthId(row.created_by),
      }));
    } else if (table === 'ptp_attendance_records') {
      rows = rows.map((row) => ({
        ...row,
        marked_by: mapAuthId(row.marked_by),
        corrected_by: mapAuthId(row.corrected_by),
      }));
    } else if (table === 'ptp_certificate_templates') {
      rows = rows.map((row) => ({
        ...row,
        created_by: mapAuthId(row.created_by),
      }));
    } else if (table === 'ptp_certificate_rules') {
      rows = rows.map((row) => ({
        ...row,
        published_by: mapAuthId(row.published_by),
      }));
    } else if (table === 'ptp_certificates') {
      rows = rows.map((row) => ({
        ...row,
        revoked_by: mapAuthId(row.revoked_by),
      }));
    } else if (table === 'ptp_verification_settings') {
      rows = rows.map((row) => ({
        ...row,
        updated_by: mapAuthId(row.updated_by),
      }));
    } else if (table === 'ptp_seating_allocations') {
      const eventIds = Array.from(new Set(rows.map((r) => r.event_id).filter(Boolean)));
      if (eventIds.length > 0) {
        await target.from('ptp_seating_allocations').delete().in('event_id', eventIds);
      }
    }
    let failed = false;
    for (let i = 0; i < rows.length; i += 200) {
      const chunk = rows.slice(i, i + 200);
      const { error: upsertErr } = await target
        .from(table)
        .upsert(chunk, { onConflict: conflictKey, ignoreDuplicates: false });
      if (upsertErr) {
        if (
          table === 'participants' &&
          (upsertErr.message.includes('participants_email_key') ||
            upsertErr.message.includes('participants_auth_user_id_key') ||
            upsertErr.message.includes('participants_roll_no_key') ||
            upsertErr.message.includes('participants_qr_code_key'))
        ) {
          // Handle pre-existing rows with same email, roll_no, qr_code, or auth_user_id under a different UUID
          for (const row of chunk) {
            const { error: singleErr } = await target
              .from('participants')
              .upsert(row, { onConflict: 'id', ignoreDuplicates: false });
            if (
              singleErr &&
              (singleErr.message.includes('participants_email_key') ||
                singleErr.message.includes('participants_auth_user_id_key') ||
                singleErr.message.includes('participants_roll_no_key') ||
                singleErr.message.includes('participants_qr_code_key'))
            ) {
              const conflictIds = new Set();
              const collectConflicts = async (col, val) => {
                if (!val) return;
                const { data: found } = await target
                  .from('participants')
                  .select('id')
                  .eq(col, val)
                  .neq('id', row.id);
                for (const item of found ?? []) conflictIds.add(item.id);
              };
              await Promise.all([
                collectConflicts('roll_no', row.roll_no),
                collectConflicts('email', row.email),
                collectConflicts('auth_user_id', row.auth_user_id),
                collectConflicts('qr_code', row.qr_code),
              ]);

              if (conflictIds.size > 0) {
                const ids = Array.from(conflictIds);
                // Clear restrict FKs (teams.leader_id, ptp_certificates.participant_id, etc.) before deleting stale participant
                const { data: staleTeams } = await target
                  .from('teams')
                  .select('id')
                  .in('leader_id', ids);
                const staleTeamIds = (staleTeams ?? []).map((t) => t.id);
                if (staleTeamIds.length > 0) {
                  await target.from('submissions').delete().in('team_id', staleTeamIds);
                  await target.from('team_members').delete().in('team_id', staleTeamIds);
                  await target.from('teams').delete().in('id', staleTeamIds);
                }
                const { data: staleEnts } = await target
                  .from('ptp_certificate_entitlements')
                  .select('id')
                  .in('participant_id', ids);
                const staleEntIds = (staleEnts ?? []).map((e) => e.id);
                if (staleEntIds.length > 0) {
                  await target.from('ptp_certificate_jobs').delete().in('entitlement_id', staleEntIds);
                }
                await target.from('ptp_certificates').delete().in('participant_id', ids);
                await target.from('ptp_certificate_entitlements').delete().in('participant_id', ids);
                await target.from('ptp_attendance_records').delete().in('participant_id', ids);
                await target.from('ptp_attendance_tokens').delete().in('participant_id', ids);
                await target.from('team_members').delete().in('participant_id', ids);
                await target.from('participants').delete().in('id', ids);
              }

              const { error: retryErr } = await target
                .from('participants')
                .upsert(row, { onConflict: 'id', ignoreDuplicates: false });
              if (retryErr) {
                errors.push(`${table} write: ${retryErr.message}`);
                failed = true;
                break;
              }
            } else if (singleErr) {
              errors.push(`${table} write: ${singleErr.message}`);
              failed = true;
              break;
            }
          }
          if (failed) break;
        } else if (table === 'teams' && upsertErr.message.includes('teams_code_key')) {
          for (const row of chunk) {
            const { error: singleErr } = await target
              .from('teams')
              .upsert(row, { onConflict: 'id', ignoreDuplicates: false });
            if (singleErr && singleErr.message.includes('teams_code_key')) {
              const { data: conflictTeams } = await target
                .from('teams')
                .select('id')
                .eq('code', row.code)
                .neq('id', row.id);
              const cIds = (conflictTeams ?? []).map((t) => t.id);
              if (cIds.length > 0) {
                await target.from('submissions').delete().in('team_id', cIds);
                await target.from('team_members').delete().in('team_id', cIds);
                await target.from('teams').delete().in('id', cIds);
              }
              const { error: retryErr } = await target
                .from('teams')
                .upsert(row, { onConflict: 'id', ignoreDuplicates: false });
              if (retryErr) {
                errors.push(`${table} write: ${retryErr.message}`);
                failed = true;
                break;
              }
            } else if (singleErr) {
              errors.push(`${table} write: ${singleErr.message}`);
              failed = true;
              break;
            }
          }
          if (failed) break;
        } else if (
          table === 'problem_statements' &&
          upsertErr.message.includes('problem_statements_code_key')
        ) {
          for (const row of chunk) {
            const { error: singleErr } = await target
              .from('problem_statements')
              .upsert(row, { onConflict: 'id', ignoreDuplicates: false });
            if (singleErr && singleErr.message.includes('problem_statements_code_key')) {
              const { data: conflictRows } = await target
                .from('problem_statements')
                .select('id')
                .eq('code', row.code)
                .neq('id', row.id);
              for (const cr of conflictRows ?? []) {
                await target
                  .from('teams')
                  .update({ problem_statement_id: null })
                  .eq('problem_statement_id', cr.id);
                await target.from('problem_statements').delete().eq('id', cr.id);
              }
              const { error: retryErr } = await target
                .from('problem_statements')
                .upsert(row, { onConflict: 'id', ignoreDuplicates: false });
              if (retryErr) {
                errors.push(`${table} write: ${retryErr.message}`);
                failed = true;
                break;
              }
            } else if (singleErr) {
              errors.push(`${table} write: ${singleErr.message}`);
              failed = true;
              break;
            }
          }
          if (failed) break;
        } else if (
          table === 'team_members' &&
          upsertErr.message.includes('team_members_participant_id_key')
        ) {
          for (const row of chunk) {
            const { error: singleErr } = await target
              .from('team_members')
              .upsert(row, { onConflict: 'id', ignoreDuplicates: false });
            if (singleErr && singleErr.message.includes('team_members_participant_id_key')) {
              await target
                .from('team_members')
                .delete()
                .eq('participant_id', row.participant_id)
                .neq('id', row.id);
              const { error: retryErr } = await target
                .from('team_members')
                .upsert(row, { onConflict: 'id', ignoreDuplicates: false });
              if (retryErr) {
                errors.push(`${table} write: ${retryErr.message}`);
                failed = true;
                break;
              }
            } else if (singleErr) {
              errors.push(`${table} write: ${singleErr.message}`);
              failed = true;
              break;
            }
          }
          if (failed) break;
        } else {
          errors.push(`${table} write: ${upsertErr.message}`);
          failed = true;
          break;
        }
      }
    }
    if (!failed) {
      syncedTables += 1;
      totalRows += rows.length;
    }
  }

  return {
    ok: errors.length === 0,
    direction,
    syncedTables,
    totalRows,
    errors,
    completedAt: new Date().toISOString(),
  };
}

function sendJson(res, status, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, DELETE, OPTIONS',
    ...extraHeaders,
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) return resolve(null);
      try {
        resolve(JSON.parse(raw));
      } catch {
        resolve(raw);
      }
    });
  });
}

function applyFilters(rows, searchParams) {
  let result = [...rows];
  for (const [key, val] of searchParams.entries()) {
    if (['select', 'order', 'limit', 'offset', 'on_conflict'].includes(key)) continue;
    if (val.startsWith('eq.')) {
      const target = val.slice(3);
      result = result.filter((r) => String(r[key] ?? '') === target);
    } else if (val.startsWith('neq.')) {
      const target = val.slice(4);
      result = result.filter((r) => String(r[key] ?? '') !== target);
    } else if (val.startsWith('ilike.')) {
      const needle = val.slice(6).replace(/%/g, '').toLowerCase();
      result = result.filter((r) => String(r[key] ?? '').toLowerCase().includes(needle));
    } else if (val.startsWith('in.(') && val.endsWith(')')) {
      const list = val.slice(4, -1).split(',').map((s) => s.replace(/^"|"$/g, ''));
      result = result.filter((r) => list.includes(String(r[key] ?? '')));
    } else if (val === 'is.null') {
      result = result.filter((r) => r[key] === null || r[key] === undefined);
    } else if (val === 'not.is.null') {
      result = result.filter((r) => r[key] !== null && r[key] !== undefined);
    }
  }

  const orderParam = searchParams.get('order');
  if (orderParam) {
    const [col, dir] = orderParam.split('.');
    const desc = dir === 'desc';
    result.sort((a, b) => {
      const va = a[col] ?? '';
      const vb = b[col] ?? '';
      if (va < vb) return desc ? 1 : -1;
      if (va > vb) return desc ? -1 : 1;
      return 0;
    });
  }

  const limitParam = Number(searchParams.get('limit'));
  if (Number.isFinite(limitParam) && limitParam > 0) {
    result = result.slice(0, limitParam);
  }
  return result;
}

function handleRpc(fnName, body) {
  switch (fnName) {
    case 'ptp_cleanup_stale_teamless_users':
      return 0;
    case 'get_my_team':
      return null;
    case 'ptp_list_attendance_sessions':
      return db.tables.ptp_attendance_sessions ?? [];
    case 'ptp_get_my_team_certificates': {
      return { ok: true, isPublished: false, hasSubmitted: false, items: [] };
    }
    case 'ptp_verify_credential': {
      const publicId = body?.p_public_id;
      const cert = (db.tables.ptp_certificates ?? []).find((c) => c.public_id === publicId);
      if (!cert) return { ok: false, error: 'Credential not found in backup.' };
      return { ok: true, certificate: cert };
    }
    case 'ptp_admin_delete_team': {
      const teamId = body?.p_team_id;
      db.tables.teams = (db.tables.teams ?? []).filter((t) => t.id !== teamId);
      db.tables.team_members = (db.tables.team_members ?? []).filter((tm) => tm.team_id !== teamId);
      db.tables.submissions = (db.tables.submissions ?? []).filter((s) => s.team_id !== teamId);
      markDirty('teams');
      markDirty('team_members');
      return { ok: true };
    }
    case 'ptp_admin_delete_participant': {
      const pid = body?.p_participant_id;
      db.tables.participants = (db.tables.participants ?? []).filter((p) => p.id !== pid);
      db.tables.team_members = (db.tables.team_members ?? []).filter((tm) => tm.participant_id !== pid);
      markDirty('participants');
      markDirty('team_members');
      return { ok: true };
    }
    default:
      return { ok: true };
  }
}

let psCountsCache = { at: 0, teamCounts: {} };

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, DELETE, OPTIONS',
    });
    res.end();
    return;
  }

  const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
  const pathname = url.pathname;

  if (pathname === '/api/problems/counts' && req.method === 'GET') {
    const activeAdmin = supabaseAdmin ?? backupSupabaseAdmin;
    if (!activeAdmin) {
      const localCounts = {};
      for (const t of db.tables.teams ?? []) {
        if (t.problem_statement_id) {
          localCounts[t.problem_statement_id] = (localCounts[t.problem_statement_id] ?? 0) + 1;
        }
      }
      return sendJson(res, 200, { ok: true, teamCounts: localCounts });
    }
    if (Date.now() - psCountsCache.at < 3000) {
      return sendJson(res, 200, { ok: true, teamCounts: psCountsCache.teamCounts });
    }
    const { data, error } = await activeAdmin
      .from('teams')
      .select('problem_statement_id')
      .not('problem_statement_id', 'is', null);
    if (error) {
      return sendJson(res, 500, { ok: false, error: error.message });
    }
    const teamCounts = {};
    for (const row of data ?? []) {
      const psId = row.problem_statement_id;
      if (psId) teamCounts[psId] = (teamCounts[psId] ?? 0) + 1;
    }
    psCountsCache = { at: Date.now(), teamCounts };
    return sendJson(res, 200, { ok: true, teamCounts });
  }

  if (pathname === '/health') {
    const counts = {};
    for (const t of TABLES) counts[t] = (db.tables[t] ?? []).length;
    return sendJson(res, 200, {
      ok: true,
      mode: 'backup-server',
      supabaseMirrorConfigured: Boolean(supabaseAdmin),
      lastPullAt: db.lastPullAt,
      lastPushAt: db.lastPushAt,
      dirtyTables: db.dirtyTables,
      counts,
    });
  }

  if (pathname === '/api/sync/pull' && req.method === 'POST') {
    const result = await pullFromSupabase();
    return sendJson(res, result.ok ? 200 : 502, result);
  }

  if (pathname === '/api/sync/push' && req.method === 'POST') {
    const result = await pushToSupabase();
    return sendJson(res, result.ok ? 200 : 502, result);
  }

  if (pathname === '/api/sync/primary-to-backup' && req.method === 'POST') {
    const result = await syncBetweenSupabases(
      supabaseAdmin,
      backupSupabaseAdmin,
      'primary-to-backup',
    );
    return sendJson(res, result.ok ? 200 : 400, result);
  }

  if (pathname === '/api/sync/backup-to-primary' && req.method === 'POST') {
    const result = await syncBetweenSupabases(
      backupSupabaseAdmin,
      supabaseAdmin,
      'backup-to-primary',
    );
    return sendJson(res, result.ok ? 200 : 400, result);
  }

  if (pathname === '/api/admin/create-spot-leader' && req.method === 'POST') {
    const body = (await readBody(req)) ?? {};
    const email = String(body.email ?? '').trim().toLowerCase();
    const password = String(body.password ?? '');
    const name = String(body.name ?? 'Team Leader').trim() || 'Team Leader';
    if (!email || password.length < 6) {
      return sendJson(res, 400, {
        ok: false,
        error: 'Valid leader email and password (min 6 characters) are required.',
      });
    }
    const targets = [
      { key: 'primary', client: supabaseAdmin },
      { key: 'backup', client: backupSupabaseAdmin },
    ].filter((t) => Boolean(t.client));

    if (targets.length === 0) {
      return sendJson(res, 400, { ok: false, error: 'Supabase service_role not configured on server.' });
    }

    let primaryUid = null;
    const errors = [];

    for (const { key, client } of targets) {
      try {
        const { data: usersData } = await client.auth.admin.listUsers({ perPage: 1000 });
        const existing = (usersData?.users ?? []).find(
          (u) => String(u.email ?? '').toLowerCase() === email,
        );
        let uid = existing?.id ?? null;
        if (!uid) {
          const created = await client.auth.admin.createUser({
            email,
            password,
            email_confirm: true,
            user_metadata: {
              name,
              full_name: name,
              role: 'participant',
              admin_visible_password: password,
            },
          });
          if (created.error) {
            errors.push(`${key}: ${created.error.message}`);
            continue;
          }
          uid = created.data?.user?.id ?? null;
        } else {
          const upd = await client.auth.admin.updateUserById(uid, {
            password,
            email_confirm: true,
            user_metadata: {
              ...(existing?.user_metadata ?? {}),
              name,
              full_name: name,
              role: existing?.user_metadata?.role ?? 'participant',
              admin_visible_password: password,
            },
          });
          if (upd.error) {
            errors.push(`${key}: ${upd.error.message}`);
            continue;
          }
        }
        if (key === 'primary' && uid) primaryUid = uid;
        if (!primaryUid && uid) primaryUid = uid;
      } catch (err) {
        errors.push(`${key}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    if (!primaryUid) {
      return sendJson(res, 400, {
        ok: false,
        error: errors.join('; ') || 'Failed to provision spot leader login.',
      });
    }

    return sendJson(res, 200, { ok: true, authUserId: primaryUid, warnings: errors });
  }

  if (pathname === '/api/admin/user-passwords' && req.method === 'GET') {
    const activeAdmin = supabaseAdmin ?? backupSupabaseAdmin;
    if (!activeAdmin) {
      return sendJson(res, 200, { ok: true, passwords: {} });
    }
    try {
      const passwords = {};
      let page = 1;
      while (page <= 5) {
        const { data: usersData, error } = await activeAdmin.auth.admin.listUsers({
          page,
          perPage: 1000,
        });
        if (error) {
          return sendJson(res, 500, { ok: false, error: error.message });
        }
        const list = usersData?.users ?? [];
        for (const u of list) {
          const em = String(u.email ?? '').trim().toLowerCase();
          if (!em) continue;
          const visiblePw = u.user_metadata?.admin_visible_password;
          passwords[em] =
            typeof visiblePw === 'string' && visiblePw.length > 0 ? visiblePw : null;
        }
        if (list.length < 1000) break;
        page += 1;
      }
      return sendJson(res, 200, { ok: true, passwords });
    } catch (err) {
      return sendJson(res, 500, {
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  if (pathname === '/api/admin/set-user-password' && req.method === 'POST') {
    const body = (await readBody(req)) ?? {};
    const email = String(body.email ?? '').trim().toLowerCase();
    const password = String(body.password ?? '');
    const name = String(body.name ?? 'Participant').trim() || 'Participant';
    if (!email || password.length < 6) {
      return sendJson(res, 400, {
        ok: false,
        error: 'Valid email and password (min 6 characters) are required.',
      });
    }
    const targets = [
      { key: 'primary', client: supabaseAdmin },
      { key: 'backup', client: backupSupabaseAdmin },
    ].filter((t) => Boolean(t.client));

    if (targets.length === 0) {
      return sendJson(res, 400, {
        ok: false,
        error: 'Supabase service_role not configured on server.',
      });
    }

    let primaryUid = null;
    const errors = [];

    for (const { key, client } of targets) {
      try {
        const { data: usersData } = await client.auth.admin.listUsers({ perPage: 1000 });
        const existing = (usersData?.users ?? []).find(
          (u) => String(u.email ?? '').toLowerCase() === email,
        );
        let uid = existing?.id ?? null;
        if (!uid) {
          const created = await client.auth.admin.createUser({
            email,
            password,
            email_confirm: true,
            user_metadata: {
              name,
              full_name: name,
              role: 'participant',
              admin_visible_password: password,
            },
          });
          if (created.error) {
            errors.push(`${key}: ${created.error.message}`);
            continue;
          }
          uid = created.data?.user?.id ?? null;
        } else {
          const upd = await client.auth.admin.updateUserById(uid, {
            password,
            email_confirm: true,
            user_metadata: {
              ...(existing?.user_metadata ?? {}),
              name: existing?.user_metadata?.name ?? name,
              full_name: existing?.user_metadata?.full_name ?? name,
              admin_visible_password: password,
            },
          });
          if (upd.error) {
            errors.push(`${key}: ${upd.error.message}`);
            continue;
          }
        }
        if (uid) {
          await client
            .from('participants')
            .update({ auth_user_id: uid })
            .eq('email', email);
        }
        if (key === 'primary' && uid) primaryUid = uid;
        if (!primaryUid && uid) primaryUid = uid;
      } catch (err) {
        errors.push(`${key}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    if (!primaryUid) {
      return sendJson(res, 400, {
        ok: false,
        error: errors.join('; ') || 'Failed to set user password.',
      });
    }

    return sendJson(res, 200, { ok: true, authUserId: primaryUid, password, warnings: errors });
  }

  if (pathname === '/api/admin/event-settings' && req.method === 'POST') {
    const body = (await readBody(req)) ?? {};
    const minTeamSize = Math.max(1, Math.min(20, Number(body.min_team_size) || 4));
    const maxTeamSize = Math.max(minTeamSize, Math.min(20, Number(body.max_team_size) || 5));
    const targets = [supabaseAdmin, backupSupabaseAdmin].filter(Boolean);
    const errors = [];
    for (const target of targets) {
      const { error } = await target.from('ptp_verification_settings').upsert(
        {
          event_id: 'PTP-2026-SETTINGS',
          version: 1,
          published_config: {
            min_team_size: minTeamSize,
            max_team_size: maxTeamSize,
          },
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'event_id' },
      );
      if (error) errors.push(error.message);
    }
    return sendJson(res, 200, {
      ok: errors.length === 0,
      settings: { min_team_size: minTeamSize, max_team_size: maxTeamSize },
      errors,
    });
  }

  if (pathname === '/api/certificates/portal-config' && req.method === 'GET') {
    const activeAdmin = supabaseAdmin ?? backupSupabaseAdmin;
    const defaultCfg = {
      enabledTeamCodes: [],
      templateId: null,
      issueDate: 'Dec 16, 2026',
      eventName: 'Prompt to Product',
      category: 'Participation',
    };
    if (!activeAdmin) {
      const localRow = (db.tables.ptp_verification_settings ?? []).find(
        (r) => r.event_id === 'PTP-2026-CERT-PORTAL',
      );
      return sendJson(res, 200, {
        ok: true,
        config: { ...defaultCfg, ...(localRow?.published_config ?? {}) },
      });
    }
    const { data, error } = await activeAdmin
      .from('ptp_verification_settings')
      .select('published_config')
      .eq('event_id', 'PTP-2026-CERT-PORTAL')
      .maybeSingle();
    if (error) {
      return sendJson(res, 500, { ok: false, error: error.message });
    }
    return sendJson(res, 200, {
      ok: true,
      config: { ...defaultCfg, ...(data?.published_config ?? {}) },
    });
  }

  if (pathname === '/api/certificates/portal-config' && req.method === 'POST') {
    const body = (await readBody(req)) ?? {};
    const enabledTeamCodes = Array.isArray(body.enabledTeamCodes)
      ? Array.from(
          new Set(
            body.enabledTeamCodes
              .map((c) => String(c ?? '').trim().toUpperCase())
              .filter(Boolean),
          ),
        )
      : [];
    const templateId = body.templateId ? String(body.templateId).trim() : null;
    const issueDate = String(body.issueDate ?? 'Dec 16, 2026').trim() || 'Dec 16, 2026';
    const eventName = String(body.eventName ?? 'Prompt to Product').trim() || 'Prompt to Product';
    const category = String(body.category ?? 'Participation').trim() || 'Participation';

    const publishedConfig = {
      enabledTeamCodes,
      templateId,
      issueDate,
      eventName,
      category,
    };

    const targets = [supabaseAdmin, backupSupabaseAdmin].filter(Boolean);
    const errors = [];
    for (const target of targets) {
      const { error } = await target.from('ptp_verification_settings').upsert(
        {
          event_id: 'PTP-2026-CERT-PORTAL',
          version: 1,
          published_config: publishedConfig,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'event_id' },
      );
      if (error) errors.push(error.message);
    }

    const list = db.tables.ptp_verification_settings ?? [];
    const idx = list.findIndex((r) => r.event_id === 'PTP-2026-CERT-PORTAL');
    const localRecord = {
      event_id: 'PTP-2026-CERT-PORTAL',
      version: 1,
      published_config: publishedConfig,
      updated_at: new Date().toISOString(),
    };
    if (idx >= 0) list[idx] = localRecord;
    else list.push(localRecord);
    db.tables.ptp_verification_settings = list;
    saveDb();

    return sendJson(res, errors.length === 0 ? 200 : 207, {
      ok: errors.length === 0,
      config: publishedConfig,
      errors,
    });
  }

  if (pathname === '/api/certificates/portal-teams' && req.method === 'GET') {
    const activeAdmin = supabaseAdmin ?? backupSupabaseAdmin;
    if (!activeAdmin) {
      return sendJson(res, 200, {
        ok: true,
        teams: db.tables.teams ?? [],
        participants: db.tables.participants ?? [],
        teamMembers: db.tables.team_members ?? [],
      });
    }
    const [teamsRes, partsRes, tmsRes] = await Promise.all([
      activeAdmin.from('teams').select('id, name, code, leader_id, is_formed'),
      activeAdmin.from('participants').select('id, name, roll_no, branch, section, email, role'),
      activeAdmin.from('team_members').select('team_id, participant_id, role'),
    ]);
    if (teamsRes.error || partsRes.error || tmsRes.error) {
      return sendJson(res, 500, {
        ok: false,
        error:
          teamsRes.error?.message ||
          partsRes.error?.message ||
          tmsRes.error?.message ||
          'Failed to load teams',
      });
    }
    return sendJson(res, 200, {
      ok: true,
      teams: teamsRes.data ?? [],
      participants: partsRes.data ?? [],
      teamMembers: tmsRes.data ?? [],
    });
  }

  if (pathname === '/api/certificates/template-asset' && req.method === 'GET') {
    const activeAdmin = supabaseAdmin ?? backupSupabaseAdmin;
    if (!activeAdmin) {
      return sendJson(res, 503, { ok: false, error: 'Supabase not configured on backend.' });
    }
    const requestedId = url.searchParams.get('id');
    let tplQuery = activeAdmin.from('ptp_certificate_templates').select('*');
    if (requestedId) {
      tplQuery = tplQuery.eq('id', requestedId);
    } else {
      tplQuery = tplQuery.eq('state', 'published').order('created_at', { ascending: false }).limit(1);
    }
    const { data: tplRows, error: tplErr } = await tplQuery;
    let template = (tplRows ?? [])[0] ?? null;
    if (!template && requestedId) {
      const { data: fallbackRows } = await activeAdmin
        .from('ptp_certificate_templates')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(1);
      template = (fallbackRows ?? [])[0] ?? null;
    }
    if (tplErr || !template) {
      return sendJson(res, 404, {
        ok: false,
        error: tplErr?.message || 'No certificate template uploaded yet by organizers.',
      });
    }
    const { data: blob, error: dlErr } = await activeAdmin.storage
      .from('ptp-certificate-templates')
      .download(template.storage_key);
    if (dlErr || !blob) {
      return sendJson(res, 500, {
        ok: false,
        error: dlErr?.message || 'Failed to download template asset from storage.',
      });
    }
    const buf = Buffer.from(await blob.arrayBuffer());
    return sendJson(res, 200, {
      ok: true,
      template: {
        id: template.id,
        name: template.name,
        category: template.category,
        mime_type: template.mime_type,
        layout_json: template.layout_json,
      },
      base64Bytes: buf.toString('base64'),
    });
  }

  if (pathname === '/api/certificates/issue-record' && req.method === 'POST') {
    const activeAdmin = supabaseAdmin ?? backupSupabaseAdmin;
    const body = (await readBody(req)) ?? {};
    const participantId = body.participantId ? String(body.participantId) : null;
    const templateId = body.templateId ? String(body.templateId) : null;
    const publicId = String(body.publicId ?? '').trim();
    const snapshotJson = body.snapshotJson ?? {};
    if (!activeAdmin || !participantId || !templateId || !publicId) {
      return sendJson(res, 200, { ok: true, recorded: false });
    }
    try {
      const { data: existingCert } = await activeAdmin
        .from('ptp_certificates')
        .select('id, public_id')
        .eq('participant_id', participantId)
        .eq('status', 'issued')
        .maybeSingle();
      if (existingCert) {
        return sendJson(res, 200, { ok: true, recorded: true, publicId: existingCert.public_id });
      }
      const { data: ent } = await activeAdmin
        .from('ptp_certificate_entitlements')
        .upsert(
          {
            event_id: 'PTP-2026',
            participant_id: participantId,
            category: 'participation',
            eligible: true,
            eligibility_reasons_json: ['Present in official list'],
            issuance_revision: 1,
          },
          { onConflict: 'event_id,participant_id,category' },
        )
        .select('id')
        .single();
      if (ent?.id) {
        await activeAdmin.from('ptp_certificates').upsert(
          {
            event_id: 'PTP-2026',
            entitlement_id: ent.id,
            participant_id: participantId,
            category: 'participation',
            revision: 1,
            public_id: publicId,
            snapshot_json: snapshotJson,
            template_id: templateId,
            storage_key: 'client-generated',
            checksum: publicId,
            status: 'issued',
          },
          { onConflict: 'public_id' },
        );
      }
      return sendJson(res, 200, { ok: true, recorded: true, publicId });
    } catch {
      return sendJson(res, 200, { ok: true, recorded: false, publicId });
    }
  }

  if (pathname === '/api/admin/sync-credentials' && req.method === 'POST') {
    const body = (await readBody(req)) ?? {};
    const slots = Array.isArray(body.slots) ? body.slots : [];
    const targets = [supabaseAdmin, backupSupabaseAdmin].filter(Boolean);
    if (targets.length === 0) {
      return sendJson(res, 400, { ok: false, error: 'Supabase service_role not configured on server.' });
    }
    const provisioned = [];
    const errors = [];

    for (const slot of slots) {
      const email = String(slot?.email ?? '').trim().toLowerCase();
      const password = String(slot?.password ?? '');
      const label = String(slot?.label ?? `Co-Organizer ${slot?.slot ?? ''}`).trim() || 'Organizer';
      const slotNum = Number(slot?.slot ?? 1);
      const allowedRoutes = Array.isArray(slot?.allowedRoutes)
        ? slot.allowedRoutes
        : slotNum <= 2
          ? null
          : ['/admin/teams', '/admin/seating', '/admin/attendance'];
      if (!email || password.length < 6) continue;

      for (const target of targets) {
        try {
          const { data: usersData } = await target.auth.admin.listUsers({ perPage: 1000 });
          const existing = (usersData?.users ?? []).find(
            (u) => String(u.email ?? '').toLowerCase() === email,
          );
          let uid = existing?.id;
          if (!uid) {
            const created = await target.auth.admin.createUser({
              email,
              password,
              email_confirm: true,
              user_metadata: { name: label, role: 'admin', allowed_routes: allowedRoutes },
            });
            if (created.error) {
              errors.push(`${email}: ${created.error.message}`);
              continue;
            }
            uid = created.data?.user?.id;
          } else {
            const upd = await target.auth.admin.updateUserById(uid, {
              password,
              user_metadata: { name: label, role: 'admin', allowed_routes: allowedRoutes },
            });
            if (upd.error) {
              errors.push(`${email}: ${upd.error.message}`);
              continue;
            }
          }

          if (uid) {
            const { error: partErr } = await target.from('participants').upsert(
              {
                auth_user_id: uid,
                name: label,
                email,
                roll_no: `ADMIN-0${slotNum}`,
                branch: 'ADMIN',
                qr_code: `ADMIN-QR-0${slotNum}`,
                role: 'admin',
              },
              { onConflict: 'email', ignoreDuplicates: false },
            );
            if (partErr) {
              errors.push(`${email} participant: ${partErr.message}`);
            }
          }
        } catch (err) {
          errors.push(`${email}: ${err instanceof Error ? err.message : String(err)}`);
        }
      }
      if (!provisioned.includes(email)) provisioned.push(email);
    }

    return sendJson(res, errors.length === 0 ? 200 : 207, {
      ok: errors.length === 0,
      provisioned,
      errors,
    });
  }

  // Offline Auth fallback for GoTrue /auth/v1/token & /auth/v1/user
  if (pathname === '/auth/v1/token' && req.method === 'POST') {
    const body = (await readBody(req)) ?? {};
    const email = String(body.email ?? '').trim().toLowerCase();
    const participant = (db.tables.participants ?? []).find(
      (p) => String(p.email ?? '').toLowerCase() === email,
    );
    if (!participant) {
      return sendJson(res, 400, { error: 'invalid_grant', error_description: 'User not found in offline backup.' });
    }
    const userObj = {
      id: participant.auth_user_id ?? participant.id,
      email: participant.email,
      user_metadata: { name: participant.name, role: participant.role },
    };
    const token = Buffer.from(JSON.stringify({ sub: userObj.id, email: userObj.email })).toString('base64url');
    return sendJson(res, 200, {
      access_token: `backup.${token}.sig`,
      token_type: 'bearer',
      expires_in: 3600,
      refresh_token: `backup-refresh-${userObj.id}`,
      user: userObj,
    });
  }

  if (pathname === '/auth/v1/user' && req.method === 'GET') {
    const authHeader = req.headers.authorization ?? '';
    const tokenPart = authHeader.replace(/^Bearer\s+/i, '').split('.')[1];
    if (!tokenPart) return sendJson(res, 401, { message: 'Missing token' });
    try {
      const decoded = JSON.parse(Buffer.from(tokenPart, 'base64url').toString('utf8'));
      return sendJson(res, 200, { id: decoded.sub, email: decoded.email });
    } catch {
      return sendJson(res, 401, { message: 'Invalid token' });
    }
  }

  // PostgREST RPC endpoint
  if (pathname.startsWith('/rest/v1/rpc/') && req.method === 'POST') {
    const fnName = pathname.slice('/rest/v1/rpc/'.length);
    const body = await readBody(req);
    const result = handleRpc(fnName, body);
    return sendJson(res, 200, result);
  }

  // PostgREST Table endpoint
  if (pathname.startsWith('/rest/v1/')) {
    const table = pathname.slice('/rest/v1/'.length);
    if (!db.tables[table]) db.tables[table] = [];
    const rows = db.tables[table];
    const body = await readBody(req);
    const prefer = String(req.headers.prefer ?? '');
    const isSingle = String(req.headers.accept ?? '').includes('application/vnd.pgrst.object+json');

    if (req.method === 'GET') {
      const filtered = applyFilters(rows, url.searchParams);
      if (isSingle) {
        return sendJson(res, 200, filtered[0] ?? null);
      }
      return sendJson(res, 200, filtered);
    }

    if (req.method === 'POST') {
      const items = Array.isArray(body) ? body : [body];
      const conflictKey = url.searchParams.get('on_conflict') ?? 'id';
      const upserted = [];
      for (const item of items) {
        if (!item || typeof item !== 'object') continue;
        const record = { id: item.id ?? crypto.randomUUID(), ...item };
        const idx = rows.findIndex((r) => String(r[conflictKey]) === String(record[conflictKey]));
        if (idx >= 0 && prefer.includes('resolution=merge-duplicates')) {
          rows[idx] = { ...rows[idx], ...record };
          upserted.push(rows[idx]);
        } else if (idx >= 0 && prefer.includes('resolution=ignore-duplicates')) {
          upserted.push(rows[idx]);
        } else if (idx >= 0) {
          rows[idx] = { ...rows[idx], ...record };
          upserted.push(rows[idx]);
        } else {
          rows.push(record);
          upserted.push(record);
        }
      }
      markDirty(table);
      return sendJson(res, 201, isSingle ? upserted[0] : upserted);
    }

    if (req.method === 'PATCH') {
      const matched = applyFilters(rows, url.searchParams);
      const matchedIds = new Set(matched.map((m) => m.id));
      const updated = [];
      for (let i = 0; i < rows.length; i += 1) {
        if (matchedIds.has(rows[i].id)) {
          rows[i] = { ...rows[i], ...(body ?? {}) };
          updated.push(rows[i]);
        }
      }
      markDirty(table);
      return sendJson(res, 200, isSingle ? updated[0] ?? null : updated);
    }

    if (req.method === 'DELETE') {
      const matched = applyFilters(rows, url.searchParams);
      const matchedIds = new Set(matched.map((m) => m.id));
      db.tables[table] = rows.filter((r) => !matchedIds.has(r.id));
      markDirty(table);
      return sendJson(res, 200, matched);
    }
  }

  sendJson(res, 404, { error: 'Not found' });
});

server.listen(PORT, HOST, () => {
  console.log(`[backup-server] Listening on http://${HOST}:${PORT}`);
  if (supabaseAdmin) {
    void pullFromSupabase().then((res) => {
      console.log('[backup-server] Initial Supabase mirror:', res.ok ? `${res.pulledRows} rows` : res.errors);
    });
    setInterval(() => {
      void pullFromSupabase();
    }, 30_000);
  } else {
    console.log('[backup-server] Running in standalone mode (no SUPABASE_URL/KEY env set).');
  }
});
