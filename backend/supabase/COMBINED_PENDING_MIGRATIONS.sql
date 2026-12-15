-- ============================================================================
-- COMBINED PENDING MIGRATIONS (Run once in Supabase SQL Editor)
-- Includes:
--   1. Team-wide certificate view & storage read policy
--   2. Attendance & Submission window freeze columns
--   3. 4-hour stale teamless user auto-cleanup + pg_cron schedule
--   4. Developed & Committee landing section visibility toggle
-- ============================================================================

-- 1. Team-wide certificate view & storage read policy
create or replace function public.ptp_get_my_team_certificates(p_event_id text default 'PTP-2026')
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_participant_id uuid;
  v_team_id uuid;
  v_is_published boolean := false;
  v_has_submitted boolean := false;
  v_items jsonb;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'code', 'UNAUTHENTICATED', 'error', 'Authentication required.');
  end if;

  select id into v_participant_id
  from public.participants
  where auth_user_id = v_uid
  limit 1;

  if v_participant_id is null then
    return jsonb_build_object('ok', false, 'code', 'NOT_REGISTERED', 'error', 'Participant registration not found.');
  end if;

  select tm.team_id into v_team_id
  from public.team_members tm
  where tm.participant_id = v_participant_id
  limit 1;

  select exists (
    select 1 from public.ptp_certificate_rules
    where event_id = p_event_id and is_released = true
  ) into v_is_published;

  if v_team_id is not null then
    select exists (
      select 1 from public.submissions where team_id = v_team_id
    ) into v_has_submitted;
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'entitlementId', e.id,
        'participantId', p.id,
        'recipientName', p.name,
        'rollNo', p.roll_no,
        'memberRole', coalesce(tm.role, 'participant'),
        'category', e.category,
        'eligible', e.eligible,
        'eligibilityReasons', e.eligibility_reasons,
        'latestJob', (
          select jsonb_build_object('id', j.id, 'status', j.status, 'attempts', j.attempts, 'lastError', j.last_error)
          from public.ptp_certificate_jobs j
          where j.entitlement_id = e.id
          order by j.issuance_revision desc
          limit 1
        ),
        'certificate', (
          select jsonb_build_object(
            'id', c.id,
            'publicId', c.public_id,
            'status', c.status,
            'issuedAt', c.issued_at,
            'revokedAt', c.revoked_at,
            'revocationReason', c.revocation_reason,
            'storageKey', c.storage_key,
            'revision', c.revision
          )
          from public.ptp_certificates c
          where c.entitlement_id = e.id
          order by c.revision desc
          limit 1
        )
      )
      order by case when tm.role = 'leader' then 0 else 1 end, p.name asc
    ),
    '[]'::jsonb
  )
  into v_items
  from public.ptp_certificate_entitlements e
  join public.participants p on p.id = e.participant_id
  left join public.team_members tm on tm.participant_id = p.id and tm.team_id = v_team_id
  where e.event_id = p_event_id
    and (
      e.participant_id = v_participant_id
      or (v_team_id is not null and tm.team_id = v_team_id)
    );

  return jsonb_build_object(
    'ok', true,
    'isPublished', v_is_published,
    'hasSubmitted', v_has_submitted,
    'items', v_items
  );
end;
$$;

revoke all on function public.ptp_get_my_team_certificates(text) from public;
grant execute on function public.ptp_get_my_team_certificates(text) to authenticated;

drop policy if exists "ptp_certs_storage_read_own" on storage.objects;
create policy "ptp_certs_storage_read_own" on storage.objects
  for select using (
    bucket_id = 'ptp-certificates'
    and (
      public.is_admin()
      or exists (
        select 1
        from public.ptp_certificates c
        join public.participants me on me.auth_user_id = auth.uid()
        left join public.team_members my_tm on my_tm.participant_id = me.id
        left join public.team_members target_tm on target_tm.participant_id = c.participant_id
        where c.storage_key = storage.objects.name
          and (
            c.participant_id = me.id
            or (my_tm.team_id is not null and my_tm.team_id = target_tm.team_id)
          )
      )
    )
  );

-- 2. Attendance & Submission window freeze columns
alter table public.hackathon_timer
  add column if not exists attendance_frozen boolean not null default false,
  add column if not exists submissions_frozen boolean not null default false;

-- 3. 4-hour stale teamless user auto-cleanup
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
  delete from auth.users u
  using public.participants p
  where p.auth_user_id = u.id
    and p.role = 'participant'
    and coalesce(u.last_sign_in_at, p.created_at, u.created_at) < (now() - p_max_age)
    and not exists (select 1 from public.team_members tm where tm.participant_id = p.id)
    and not exists (select 1 from public.teams t where t.leader_id = p.id);

  get diagnostics v_auth_deleted = row_count;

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
    null;
end $$;

-- 4. Developed & Committee landing section visibility toggle
alter table public.hackathon_timer
  add column if not exists committee_visible boolean not null default false;

-- 5. Fix infinite recursion in team_members_select RLS policy
create or replace function public.ptp_my_team_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select tm.team_id
  from public.team_members tm
  join public.participants p on p.id = tm.participant_id
  where p.auth_user_id = auth.uid()
  limit 1;
$$;

drop policy if exists "team_members_select" on public.team_members;
create policy "team_members_select" on public.team_members
  for select using (
    public.is_admin()
    or team_id = public.ptp_my_team_id()
  );

-- 6. Primary Organizer lock flag for Admin Submissions Monitoring
alter table public.hackathon_timer
  add column if not exists admin_submissions_locked boolean not null default false;

-- 7. Team Editing lock flag + update_my_team RPC
alter table public.hackathon_timer
  add column if not exists team_edit_locked boolean not null default false;

-- 8. Automatically clean up attendance & certificate records when a team is deleted
create or replace function public.ptp_handle_team_before_delete()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_member_ids uuid[];
begin
  select array_agg(participant_id)
  into v_member_ids
  from public.team_members
  where team_id = old.id;

  if v_member_ids is not null and array_length(v_member_ids, 1) > 0 then
    delete from public.ptp_certificate_jobs
    where entitlement_id in (
      select id from public.ptp_certificate_entitlements where participant_id = any(v_member_ids)
    );
    delete from public.ptp_certificates where participant_id = any(v_member_ids);
    delete from public.ptp_certificate_entitlements where participant_id = any(v_member_ids);
    delete from public.ptp_attendance_records where participant_id = any(v_member_ids);
    delete from public.ptp_attendance_tokens where participant_id = any(v_member_ids);
  end if;

  return old;
end;
$$;

drop trigger if exists trg_ptp_team_before_delete on public.teams;
create trigger trg_ptp_team_before_delete
before delete on public.teams
for each row
execute function public.ptp_handle_team_before_delete();
