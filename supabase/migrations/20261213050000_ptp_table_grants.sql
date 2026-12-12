-- Explicit table & schema grants for Supabase roles (RLS remains enforced on all tables)
grant usage on schema public to anon, authenticated, service_role;

grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

grant select on
  public.ptp_attendance_sessions,
  public.ptp_attendance_records,
  public.ptp_audit_logs,
  public.ptp_certificate_templates,
  public.ptp_certificate_rules,
  public.ptp_certificate_entitlements,
  public.ptp_certificate_jobs,
  public.ptp_certificates,
  public.ptp_verification_settings
to authenticated;

grant select on public.ptp_verification_settings to anon;

-- Fix UTF-8 middle-dot if SQL was pasted with legacy encoding
update public.ptp_verification_settings
set published_config = jsonb_set(
  published_config,
  '{issuerName}',
  to_jsonb('Prompt to Product · MLRITM'::text)
)
where event_id = 'PTP-2026';
