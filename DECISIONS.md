# Architectural Decisions

- **Branching**: Working exclusively on `feature/ptp-qr-attendance-certificates`; `main` remains at baseline `0c2459c`.
- **Event Scope**: Existing schema is an implicit singleton (`settings.id = 'main'`). New tables use `event_id text not null default 'PTP-2026'` to isolate event data without modifying existing tables.
- **Identity Mapping**: `auth.uid()` maps to `public.participants.auth_user_id` (not `participants.id`). Admin privileges are verified via `public.is_admin()`.
- **Attendance Token Format & TTL**: Rotating opaque 256-bit random token formatted as `PTP:ATT:v1:<token>`, stored as SHA-256 hex digest in `ptp_attendance_tokens`, 90s TTL with 25s overlap window and rate limit of 10 mints/60s.
- **Attendance Backend**: Implemented via additive migration `20261213010000_ptp_attendance.sql` with RLS + `SECURITY DEFINER` transactional RPCs (`ptp_mint_attendance_token`, `ptp_resolve_attendance_qr`, `ptp_mark_attendance`, `ptp_manage_attendance_session`, `ptp_correct_attendance`).
- **Spreadsheet Export Safety**: All exported CSV/XLSX cells are sanitized against formula injection (`=`, `+`, `-`, `@`, tab, CR).
