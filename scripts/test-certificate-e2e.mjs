import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  throw new Error('Missing SUPABASE_URL or SUPABASE_ANON_KEY');
}

const admin = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const { error: aErr } = await admin.auth.signInWithPassword({
  email: 'staging-admin@ptp-test.local',
  password: 'PtpStaging#2026',
});
if (aErr) throw aErr;

const pngBytes = Uint8Array.from(
  Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    'base64',
  ),
);
const key = `PTP-2026/participation/e2e-${Date.now()}.png`;
const { error: upErr } = await admin.storage
  .from('ptp-certificate-templates')
  .upload(key, pngBytes, { contentType: 'image/png' });
if (upErr) throw new Error(`Template upload failed: ${upErr.message}`);

const layout = [
  { id: 'f-name', key: 'recipientName', label: 'Recipient Name', enabled: true, x: 0.15, y: 0.42, width: 0.7, height: 0.1, fontSize: 28, color: '#111827', align: 'center' },
  { id: 'f-id', key: 'publicId', label: 'Certificate ID', enabled: true, x: 0.08, y: 0.84, width: 0.45, height: 0.05, fontSize: 11, color: '#4b5563', align: 'left' },
  { id: 'f-qr', key: 'qrCode', label: 'Verification QR', enabled: true, x: 0.8, y: 0.72, width: 0.13, height: 0.18, fontSize: 10, color: '#000000', align: 'center' },
];

const { data: tplRes, error: tplErr } = await admin.rpc('ptp_publish_template', {
  p_event_id: 'PTP-2026',
  p_category: 'participation',
  p_name: 'E2E Test Template',
  p_mime_type: 'image/png',
  p_storage_key: key,
  p_page_width: 842,
  p_page_height: 595,
  p_layout_json: layout,
  p_checksum: 'e2e',
});
if (tplErr || !tplRes?.ok) {
  throw new Error(`Publish template failed: ${tplErr?.message || tplRes?.error}`);
}

const { data: ruleRes, error: ruleErr } = await admin.rpc('ptp_publish_rules_and_release', {
  p_event_id: 'PTP-2026',
  p_category: 'participation',
  p_template_id: tplRes.template.id,
  p_rule_json: {
    requiredSessionIds: [],
    requireTeamFormed: false,
    requireSubmission: false,
    requireGithubUrl: false,
  },
  p_is_released: true,
  p_enqueue_now: true,
});
if (ruleErr || !ruleRes?.ok) {
  throw new Error(`Publish rules failed: ${ruleErr?.message || ruleRes?.error}`);
}
console.log('Rules published:', { eligible: ruleRes.eligibleCount, enqueued: ruleRes.enqueuedCount });

const part = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
await part.auth.signInWithPassword({
  email: 'staging-participant@ptp-test.local',
  password: 'PtpStaging#2026',
});

let issued = null;
for (let i = 0; i < 15; i++) {
  const { data: myRes } = await part.rpc('ptp_get_my_certificates', { p_event_id: 'PTP-2026' });
  const item = myRes?.items?.[0];
  if (item?.certificate?.status === 'issued') {
    issued = item.certificate;
    break;
  }
  await new Promise((r) => setTimeout(r, 1500));
}
if (!issued) throw new Error('Timed out waiting for worker to issue certificate');

console.log('Issued Certificate:', { publicId: issued.publicId, storageKey: issued.storageKey });

const anon = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const { data: ver } = await anon.rpc('ptp_verify_credential', { p_public_id: issued.publicId });
console.log('Public Verify Result:', { status: ver?.status, publicFields: ver?.publicFields });
console.log(`Open in browser: http://localhost:5173/verify?id=${issued.publicId}`);
