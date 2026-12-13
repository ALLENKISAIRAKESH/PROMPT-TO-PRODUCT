import * as XLSX from 'xlsx';
import { exportRowsToPdf } from '../../services/excelExport';
import type { AttendanceRecordRow } from './types';

export const PTP_ATTENDANCE_PREFIX = 'PTP:ATT:v1:';
export const PTP_TEAM_PREFIX = 'PTP:TEAM:v1:';
export const DEFAULT_EVENT_ID = 'PTP-2026';

export function parseTeamQrPayload(raw: string): { valid: boolean; teamCode: string } {
  const trimmed = raw.trim();
  if (!trimmed.startsWith(PTP_TEAM_PREFIX)) {
    return { valid: false, teamCode: '' };
  }
  const teamCode = trimmed.slice(PTP_TEAM_PREFIX.length).trim();
  if (!/^[A-Za-z0-9_-]{3,32}$/.test(teamCode)) {
    return { valid: false, teamCode: '' };
  }
  return { valid: true, teamCode };
}

export interface ParsedQrPayload {
  valid: boolean;
  token: string;
  reason?: string;
}

/**
 * Validates that a scanned QR string strictly matches `PTP:ATT:v1:<token>`
 * with expected URL-safe base64/hex length and no embedded URLs or PII.
 */
export function parseAttendanceQrPayload(raw: string): ParsedQrPayload {
  const trimmed = raw.trim();
  if (!trimmed.startsWith(PTP_ATTENDANCE_PREFIX)) {
    return { valid: false, token: '', reason: 'QR code does not start with PTP:ATT:v1:.' };
  }
  const token = trimmed.slice(PTP_ATTENDANCE_PREFIX.length);
  if (token.length < 32 || token.length > 128) {
    return { valid: false, token: '', reason: 'QR token length is invalid.' };
  }
  if (!/^[A-Za-z0-9_-]+$/.test(token)) {
    return { valid: false, token: '', reason: 'QR token contains invalid characters.' };
  }
  return { valid: true, token };
}

/**
 * Neutralizes Excel/CSV formula injection (`=`, `+`, `-`, `@`, tab, CR).
 */
export function sanitizeSpreadsheetCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (str.length === 0) return '';
  const first = str.charAt(0);
  if (first === '=' || first === '+' || first === '-' || first === '@' || first === '\t' || first === '\r') {
    return `'${str}`;
  }
  return str;
}

export function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function exportAttendanceXlsx(
  rows: AttendanceRecordRow[],
  fileName = 'ptp-attendance-export.xlsx',
): void {
  const safeRows = rows.map((r) => ({
    Session: sanitizeSpreadsheetCell(r.session_name),
    Name: sanitizeSpreadsheetCell(r.participant_name),
    'Roll No': sanitizeSpreadsheetCell(r.roll_no),
    Email: sanitizeSpreadsheetCell(r.email),
    Team: sanitizeSpreadsheetCell(r.team_name ?? '—'),
    'Team Code': sanitizeSpreadsheetCell(r.team_code ?? '—'),
    Source: sanitizeSpreadsheetCell(r.source.toUpperCase()),
    State: sanitizeSpreadsheetCell(r.state.toUpperCase()),
    'Marked At': sanitizeSpreadsheetCell(new Date(r.marked_at).toLocaleString()),
    'Marked By': sanitizeSpreadsheetCell(r.marked_by_email || 'Admin'),
    'Correction Reason': sanitizeSpreadsheetCell(r.correction_reason ?? ''),
  }));

  const worksheet = XLSX.utils.json_to_sheet(safeRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Attendance');
  XLSX.writeFile(workbook, fileName.endsWith('.xlsx') ? fileName : `${fileName}.xlsx`);
}

export function exportAttendancePdf(
  rows: AttendanceRecordRow[],
  fileName = 'ptp-attendance-export.pdf',
): void {
  const safeRows = rows.map((r) => ({
    Session: r.session_name,
    Name: r.participant_name,
    'Roll No': r.roll_no,
    Team: r.team_name ?? '-',
    Source: r.source.toUpperCase(),
    State: r.state.toUpperCase(),
    'Marked At': new Date(r.marked_at).toLocaleString(),
  }));
  void exportRowsToPdf(safeRows, 'Attendance History', fileName);
}
