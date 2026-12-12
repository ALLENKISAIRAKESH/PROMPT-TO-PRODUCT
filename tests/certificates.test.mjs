import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const ROOT = process.cwd();

// Minimal valid 1x1 white PNG
const PNG_1X1_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

test('renderCertificatePdf generates valid PDF with QR and handles long/Unicode names', async () => {
  const { renderCertificatePdf } = await import(
    new URL('../src/features/certificates/pdfRenderer.ts', import.meta.url)
  );

  const fields = [
    {
      id: 'f-name',
      key: 'recipientName',
      label: 'Recipient Name',
      x: 0.15,
      y: 0.42,
      width: 0.7,
      height: 0.1,
      fontSize: 28,
      color: '#111827',
      align: 'center',
    },
    {
      id: 'f-id',
      key: 'publicId',
      label: 'Certificate ID',
      x: 0.08,
      y: 0.84,
      width: 0.45,
      height: 0.05,
      fontSize: 11,
      color: '#4b5563',
      align: 'left',
    },
    {
      id: 'f-qr',
      key: 'qrCode',
      label: 'Verification QR',
      x: 0.8,
      y: 0.72,
      width: 0.13,
      height: 0.18,
      fontSize: 10,
      color: '#000000',
      align: 'center',
    },
  ];

  const templateBytes = Uint8Array.from(Buffer.from(PNG_1X1_BASE64, 'base64'));
  const pdfBytes = await renderCertificatePdf({
    templateBytes,
    mimeType: 'image/png',
    fields,
    values: {
      recipientName: 'Dr. S. P. Jani — Very Long Participant Name For Overflow Check 🚀',
      teamDisplay: 'HS-2026 — Team PromptCraft',
      publicId: 'PTP-PART-2026-TEST1234567890',
      issueDate: 'Dec 16, 2026',
    },
    verifyUrl: 'https://prompttoproduct.vercel.app/verify?id=PTP-PART-2026-TEST1234567890',
    draftWatermark: true,
  });

  const header = Buffer.from(pdfBytes.slice(0, 5)).toString('ascii');
  assert.equal(header, '%PDF-');
  assert.ok(pdfBytes.length > 1000);
});

test('certificates SQL migration enforces private buckets, job fencing, and public allowlist', () => {
  const sql = fs.readFileSync(
    path.join(ROOT, 'supabase/migrations/20261213020000_ptp_certificates_verification.sql'),
    'utf8',
  );

  assert.match(sql, /ptp-certificate-templates[\s\S]*?false/);
  assert.match(sql, /ptp-certificates[\s\S]*?false/);
  assert.match(sql, /unique\s*\(\s*entitlement_id\s*,\s*issuance_revision\s*\)/i);
  assert.match(sql, /where\s+status\s*=\s*'issued'/i);
  assert.match(sql, /for update skip locked/i);
  assert.match(sql, /p_lease_token/i);
  assert.match(sql, /grant execute on function public\.ptp_verify_credential\(text\) to anon, authenticated/i);
  assert.match(sql, /revoke all on function public\.ptp_claim_certificate_jobs/i);
});
