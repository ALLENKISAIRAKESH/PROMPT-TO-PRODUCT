-- Automatically delete users who registered/logged in without creating a team after 4 hours

create or replace function public.ptp_cleanup_stale_teamless_users(
  p_max_age interval default interval '4 hours'
)
returns integer
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_deleted integer := 0;
  v_auth_deleted integer := 0;
  v_part_deleted integer := 0;
begin
  -- 1. Delete auth.users linked to stale (>4h) teamless participant rows
  --    (trg_ptp_auth_user_deleted will cascade-delete their participant row & dependent records)
  delete from auth.users u
  using public.participants p
  where p.auth_user_id = u.id
    and p.role = 'participant'
    and coalesce(u.last_sign_in_at, p.created_at, u.created_at) < (now() - p_max_age)
    and not exists (select 1 from public.team_members tm where tm.participant_id = p.id)
    and not exists (select 1 from public.teams t where t.leader_id = p.id);

  get diagnostics v_auth_deleted = row_count;

  -- 2. Delete any remaining stale (>4h) teamless participant rows without a valid auth_user_id
  delete from public.participants p
  where p.role = 'participant'
    and p.created_at < (now() - p_max_age)
    and not exists (select 1 from public.team_members tm where tm.participant_id = p.id)
    and not exists (select 1 from public.teams t where t.leader_id = p.id);

  get diagnostics v_part_deleted = row_count;

  v_deleted := coalesce(v_auth_deleted, 0) + coalesce(v_part_deleted, 0);
  return v_deleted;
end;
$$;

revoke all on function public.ptp_cleanup_stale_teamless_users(interval) from public;
grant execute on function public.ptp_cleanup_stale_teamless_users(interval) to authenticated, service_role;

-- Schedule automatic cleanup every 15 minutes if pg_cron is enabled
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule('ptp-cleanup-stale-teamless-users')
    where exists (
      select 1 from cron.job where jobname = 'ptp-cleanup-stale-teamless-users'
    );
    perform cron.schedule(
      'ptp-cleanup-stale-teamless-users',
      '*/15 * * * *',
      'select public.ptp_cleanup_stale_teamless_users(interval ''4 hours'');'
    );
  end if;
exception
  when others then
    -- pg_cron not available or insufficient privileges; Admin/RPC fallback will still run cleanup
    null;
end $$;
