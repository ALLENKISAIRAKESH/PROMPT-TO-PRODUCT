/**
 * Automated Staging Bootstrap & Live Smoke-Test Script
 *
 * Provisions independent synthetic admin + participant accounts in your
 * personal staging Supabase project and verifies end-to-end attendance + verification RPCs.
 *
 * Usage (PowerShell):
 *   $env:SUPABASE_URL="https://<your-staging-ref>.supabase.co"
 *   $env:SUPABASE_ANON_KEY="<your-staging-anon-key>"
 *   $env:SUPABASE_SERVICE_ROLE_KEY="<your-staging-service-role-key>"
 *   node scripts/staging-bootstrap.mjs
 */
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const TEST_PASSWORD = process.env.STAGING_TEST_PASSWORD || 'PtpStaging#2026';

if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Missing required env vars: SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const adminClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function ensureUser({ email, name, rollNo, role, qrCode }) {
  const { data: listData, error: listErr } = await adminClient.auth.admin.listUsers({
    page: 1,
    perPage: 200,
  });
  if (listErr) throw new Error(`listUsers failed: ${listErr.message}`);

  let authUser = listData.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
  if (!authUser) {
    const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
      email,
      password: TEST_PASSWORD,
      email_confirm: true,
      user_metadata: { full_name: name, role },
    });
    if (createErr || !created.user) {
      throw new Error(`createUser(${email}) failed: ${createErr?.message}`);
    }
    authUser = created.user;
  }

  const { error: upsertErr } = await adminClient.from('participants').upsert(
    {
      auth_user_id: authUser.id,
      name,
      email,
      roll_no: rollNo,
      branch: 'CSE',
      section: 'A',
      gender: 'male',
      phone: '9000000000',
      qr_code: qrCode,
      role,
    },
    { onConflict: 'email' },
  );
  if (upsertErr) throw new Error(`upsert participant(${email}) failed: ${upsertErr.message}`);

  return authUser.id;
}

async function run() {
  console.log('1. Verifying staging schema & private buckets...');
  const { data: sessions, error: sessErr } = await adminClient
    .from('ptp_attendance_sessions')
    .select('id, name, state, opens_at, closes_at')
    .eq('event_id', 'PTP-2026');
  if (sessErr) {
    throw new Error(
      `Schema check failed (${sessErr.message}). Did you run supabase/ptp_staging_all.sql in SQL Editor?`,
    );
  }
  let openSession = sessions.find(
    (s) =>
      s.state === 'open' &&
      new Date(s.opens_at).getTime() <= Date.now() &&
      new Date(s.closes_at).getTime() >= Date.now(),
  );
  if (!openSession) {
    const nowMs = Date.now();
    const { data: createdSess, error: csErr } = await adminClient
      .from('ptp_attendance_sessions')
      .insert({
        event_id: 'PTP-2026',
        name: 'Staging Live Check-in',
        opens_at: new Date(nowMs - 3600_000).toISOString(),
        closes_at: new Date(nowMs + 4 * 3600_000).toISOString(),
        state: 'open',
      })
      .select('id, name, state')
      .single();
    if (csErr || !createdSess) {
      throw new Error(`Failed to create live staging session: ${csErr?.message}`);
    }
    openSession = createdSess;
  }
  console.log(`   OK — found ${sessions.length} session(s), using "${openSession.name}" (${openSession.state})`);

  const { data: buckets, error: bErr } = await adminClient.storage.listBuckets();
  if (bErr) throw new Error(`listBuckets failed: ${bErr.message}`);
  const bucketIds = new Set(buckets.map((b) => b.id));
  assert.ok(bucketIds.has('ptp-certificate-templates'), 'Missing private bucket ptp-certificate-templates');
  assert.ok(bucketIds.has('ptp-certificates'), 'Missing private bucket ptp-certificates');
  console.log('   OK — private storage buckets verified');

  console.log('2. Provisioning independent staging Admin & Participant accounts...');
  const adminEmail = 'staging-admin@ptp-test.local';
  const participantEmail = 'staging-participant@ptp-test.local';
  await ensureUser({
    email: adminEmail,
    name: 'Staging Admin',
    rollNo: 'ADMIN-PTP-01',
    role: 'admin',
    qrCode: 'HS-ADMIN-0001',
  });
  await ensureUser({
    email: participantEmail,
    name: 'Staging Participant',
    rollNo: '22CS999',
    role: 'participant',
    qrCode: 'HS-22CS999-STG',
  });
  console.log(`   OK — Admin: ${adminEmail} | Participant: ${participantEmail}`);

  console.log('3. Running live Participant QR mint -> Admin resolve -> Admin mark -> Duplicate check...');
  const pClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error: pLoginErr } = await pClient.auth.signInWithPassword({
    email: participantEmail,
    password: TEST_PASSWORD,
  });
  if (pLoginErr) throw new Error(`Participant login failed: ${pLoginErr.message}`);

  const { data: mintRes, error: mintErr } = await pClient.rpc('ptp_mint_attendance_token', {
    p_event_id: 'PTP-2026',
  });
  if (mintErr || !mintRes?.ok) throw new Error(`Mint failed: ${mintErr?.message || mintRes?.error}`);
  assert.ok(String(mintRes.payload).startsWith('PTP:ATT:v1:'));
  console.log('   OK — Participant minted rotating QR token');

  const aClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error: aLoginErr } = await aClient.auth.signInWithPassword({
    email: adminEmail,
    password: TEST_PASSWORD,
  });
  if (aLoginErr) throw new Error(`Admin login failed: ${aLoginErr.message}`);

  const { data: resQr, error: resErr } = await aClient.rpc('ptp_resolve_attendance_qr', {
    p_session_id: openSession.id,
    p_payload: mintRes.payload,
    p_event_id: 'PTP-2026',
  });
  if (resErr || !resQr?.ok) throw new Error(`Resolve failed: ${resErr?.message || resQr?.error}`);
  assert.equal(resQr.rollNo, '22CS999');
  console.log(`   OK — Admin resolved QR for ${resQr.displayName} (${resQr.rollNo})`);

  const { data: mark1 } = await aClient.rpc('ptp_mark_attendance', {
    p_session_id: openSession.id,
    p_payload: mintRes.payload,
    p_source: 'qr',
    p_event_id: 'PTP-2026',
  });
  assert.equal(mark1?.ok, true);

  const { data: mark2 } = await aClient.rpc('ptp_mark_attendance', {
    p_session_id: openSession.id,
    p_payload: mintRes.payload,
    p_source: 'qr',
    p_event_id: 'PTP-2026',
  });
  assert.equal(mark2?.ok, true);
  assert.equal(mark2?.status, 'already_marked');
  console.log('   OK — Duplicate attendance prevention verified (already_marked)');

  console.log('4. Testing anonymous public credential verification...');
  const anonClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: verifyRes, error: verifyErr } = await anonClient.rpc('ptp_verify_credential', {
    p_public_id: 'PTP-PART-2026-NONEXISTENT',
  });
  if (verifyErr) throw new Error(`Verify failed: ${verifyErr.message}`);
  assert.equal(verifyRes?.status, 'not_found');
  console.log('   OK — Anonymous /verify RPC returns not_found for unknown ID');

  console.log('\nALL STAGING CHECKS PASSED.');
  console.log(`Login to test UI:\n  Admin:       ${adminEmail}\n  Participant: ${participantEmail}\n  Password:    (STAGING_TEST_PASSWORD or default PtpStaging#2026)`);
}

run().catch((err) => {
  console.error('\nSTAGING BOOTSTRAP FAILED:', err.message);
  process.exit(1);
});
