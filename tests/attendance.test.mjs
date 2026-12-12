import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const ROOT = process.cwd();

test('parseAttendanceQrPayload validates prefix, length, and characters', async () => {
  const { parseAttendanceQrPayload } = await import(
    new URL('../src/features/qr-attendance/attendanceUtils.ts', import.meta.url)
  );

  const validToken = 'aB3dE5fG7hI9jK1lM3nO5pQ7rS9tU1vW3xY5zA7bC9d';
  const ok = parseAttendanceQrPayload(`PTP:ATT:v1:${validToken}`);
  assert.equal(ok.valid, true);
  assert.equal(ok.token, validToken);

  assert.equal(parseAttendanceQrPayload('').valid, false);
  assert.equal(parseAttendanceQrPayload('HS-22CS101-ABCD').valid, false);
  assert.equal(parseAttendanceQrPayload('PTP:ATT:v1:short').valid, false);
  assert.equal(parseAttendanceQrPayload(`PTP:ATT:v1:${validToken}!@#`).valid, false);
  assert.equal(parseAttendanceQrPayload('https://evil.example/verify?id=123').valid, false);
});

test('parseTeamQrPayload validates PTP:TEAM:v1:<teamCode>', async () => {
  const { parseTeamQrPayload } = await import(
    new URL('../src/features/qr-attendance/attendanceUtils.ts', import.meta.url)
  );

  assert.deepEqual(parseTeamQrPayload('PTP:TEAM:v1:HS-3534'), {
    valid: true,
    teamCode: 'HS-3534',
  });
  assert.equal(parseTeamQrPayload('PTP:ATT:v1:HS-3534').valid, false);
  assert.equal(parseTeamQrPayload('PTP:TEAM:v1:ab').valid, false);
});

test('sanitizeSpreadsheetCell neutralizes formula injection', async () => {
  const { sanitizeSpreadsheetCell } = await import(
    new URL('../src/features/qr-attendance/attendanceUtils.ts', import.meta.url)
  );

  assert.equal(sanitizeSpreadsheetCell('=CMD("calc")'), '\'=CMD("calc")');
  assert.equal(sanitizeSpreadsheetCell('+1+1'), '\'+1+1');
  assert.equal(sanitizeSpreadsheetCell('-2+3'), '\'-2+3');
  assert.equal(sanitizeSpreadsheetCell('@SUM(A1:A2)'), '\'@SUM(A1:A2)');
  assert.equal(sanitizeSpreadsheetCell('\tcmd'), '\'\tcmd');
  assert.equal(sanitizeSpreadsheetCell('Alice Smith'), 'Alice Smith');
  assert.equal(sanitizeSpreadsheetCell(null), '');
});

test('formatCountdown formats mm:ss cleanly', async () => {
  const { formatCountdown } = await import(
    new URL('../src/features/qr-attendance/attendanceUtils.ts', import.meta.url)
  );

  assert.equal(formatCountdown(90), '01:30');
  assert.equal(formatCountdown(5), '00:05');
  assert.equal(formatCountdown(0), '00:00');
  assert.equal(formatCountdown(-4), '00:00');
});

test('attendance SQL migration enforces uniqueness, RLS, and revoked public RPC execute', () => {
  const sql = fs.readFileSync(
    path.join(ROOT, 'supabase/migrations/20261213010000_ptp_attendance.sql'),
    'utf8',
  );

  assert.match(sql, /unique\s*\(\s*session_id\s*,\s*participant_id\s*\)/i);
  assert.match(sql, /check\s*\(\s*closes_at\s*>\s*opens_at\s*\)/i);
  assert.match(sql, /enable row level security/i);
  assert.match(sql, /revoke all on function public\.ptp_mint_attendance_token/i);
  assert.match(sql, /revoke all on function public\.ptp_mark_attendance/i);
  assert.match(sql, /for update/i);
});
