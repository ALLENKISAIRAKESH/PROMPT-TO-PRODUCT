-- Team Entry QR Check-in (Primary Check-in marks team entered)
-- Additive migration: safe to run after 20261213010000_ptp_attendance.sql

create or replace function public.ptp_resolve_team_qr(
  p_session_id uuid,
  p_team_code text,
  p_event_id text default 'PTP-2026'
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_session record;
  v_team record;
  v_total integer;
  v_already integer;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'code', 'UNAUTHENTICATED', 'error', 'Authentication required.');
  end if;
  if not public.is_admin() then
    return jsonb_build_object('ok', false, 'code', 'FORBIDDEN', 'error', 'Admin access required.');
  end if;

  select * into v_session
  from public.ptp_attendance_sessions
  where id = p_session_id and event_id = p_event_id;

  if not found or v_session.state <> 'open' or now() < v_session.opens_at or now() > v_session.closes_at then
    return jsonb_build_object('ok', false, 'code', 'SESSION_CLOSED', 'error', 'Selected attendance session is not currently open.');
  end if;

  select * into v_team
  from public.teams
  where upper(code) = upper(trim(coalesce(p_team_code, '')))
  limit 1;

  if not found then
    return jsonb_build_object('ok', false, 'code', 'INVALID_QR', 'error', 'Team code not found.');
  end if;

  select count(*) into v_total
  from public.team_members
  where team_id = v_team.id;

  select count(*) into v_already
  from public.team_members tm
  join public.ptp_attendance_records r
    on r.participant_id = tm.participant_id
   and r.session_id = p_session_id
   and r.state = 'present'
  where tm.team_id = v_team.id;

  return jsonb_build_object(
    'ok', true,
    'teamId', v_team.id,
    'teamName', v_team.name,
    'teamCode', v_team.code,
    'totalMembers', v_total,
    'alreadyEnteredCount', v_already,
    'allEntered', (v_total > 0 and v_already >= v_total)
  );
end;
$$;

create or replace function public.ptp_mark_team_entry_by_qr(
  p_session_id uuid,
  p_team_code text,
  p_event_id text default 'PTP-2026'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_actor_email text;
  v_session record;
  v_team record;
  v_member record;
  v_inserted_id uuid;
  v_marked_count integer := 0;
  v_already_count integer := 0;
  v_total integer := 0;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'code', 'UNAUTHENTICATED', 'error', 'Authentication required.');
  end if;
  if not public.is_admin() then
    return jsonb_build_object('ok', false, 'code', 'FORBIDDEN', 'error', 'Admin access required.');
  end if;

  select email into v_actor_email from public.participants where auth_user_id = v_uid limit 1;

  select * into v_session
  from public.ptp_attendance_sessions
  where id = p_session_id and event_id = p_event_id
  for update;

  if not found or v_session.state <> 'open' or now() < v_session.opens_at or now() > v_session.closes_at then
    return jsonb_build_object('ok', false, 'code', 'SESSION_CLOSED', 'error', 'Attendance session is closed.');
  end if;

  select * into v_team
  from public.teams
  where upper(code) = upper(trim(coalesce(p_team_code, '')))
  limit 1;

  if not found then
    return jsonb_build_object('ok', false, 'code', 'INVALID_QR', 'error', 'Team code not found.');
  end if;

  for v_member in
    select p.id, p.id_card_status
    from public.team_members tm
    join public.participants p on p.id = tm.participant_id
    where tm.team_id = v_team.id
  loop
    v_total := v_total + 1;
    if v_member.id_card_status = 'revoked' then
      continue;
    end if;

    insert into public.ptp_attendance_records (
      event_id, session_id, participant_id, marked_by, marked_by_email, source, state, correction_reason
    )
    values (
      p_event_id, p_session_id, v_member.id, v_uid, coalesce(v_actor_email, ''), 'qr', 'present', 'Team Entry QR'
    )
    on conflict (session_id, participant_id) do nothing
    returning id into v_inserted_id;

    if v_inserted_id is not null then
      v_marked_count := v_marked_count + 1;
    else
      v_already_count := v_already_count + 1;
    end if;
  end loop;

  insert into public.ptp_audit_logs (event_id, actor_user_id, actor_email, action, target_type, target_id, metadata)
  values (p_event_id, v_uid, v_actor_email, 'team_entry_marked', 'team', v_team.id::text,
    jsonb_build_object('session_id', p_session_id, 'team_code', v_team.code, 'marked', v_marked_count, 'already', v_already_count));

  return jsonb_build_object(
    'ok', true,
    'teamName', v_team.name,
    'teamCode', v_team.code,
    'markedCount', v_marked_count,
    'alreadyMarkedCount', v_already_count,
    'totalMembers', v_total
  );
end;
$$;

revoke all on function public.ptp_resolve_team_qr(uuid, text, text) from public;
grant execute on function public.ptp_resolve_team_qr(uuid, text, text) to authenticated;

revoke all on function public.ptp_mark_team_entry_by_qr(uuid, text, text) from public;
grant execute on function public.ptp_mark_team_entry_by_qr(uuid, text, text) to authenticated;
