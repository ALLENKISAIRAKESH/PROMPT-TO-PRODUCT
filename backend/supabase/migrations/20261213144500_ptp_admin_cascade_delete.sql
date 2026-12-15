-- Admin-only cascade delete RPCs so deleting a participant or team in Admin Panel
-- removes all related DB rows and Supabase Auth user cleanly.

create or replace function public.ptp_admin_delete_participant(p_participant_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_auth_uid uuid;
  v_role text;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'error', 'Authentication required.');
  end if;

  if not public.is_admin() then
    return jsonb_build_object('ok', false, 'error', 'Admin access required.');
  end if;

  select auth_user_id, role
  into v_auth_uid, v_role
  from public.participants
  where id = p_participant_id
  limit 1;

  if not found then
    return jsonb_build_object('ok', true, 'deleted', false);
  end if;

  if v_role = 'admin' then
    return jsonb_build_object('ok', false, 'error', 'Cannot delete an admin account.');
  end if;

  delete from public.ptp_certificate_jobs
  where entitlement_id in (
    select id from public.ptp_certificate_entitlements where participant_id = p_participant_id
  );
  delete from public.ptp_certificates where participant_id = p_participant_id;
  delete from public.ptp_certificate_entitlements where participant_id = p_participant_id;
  delete from public.ptp_attendance_records where participant_id = p_participant_id;
  delete from public.ptp_attendance_tokens where participant_id = p_participant_id;
  delete from public.team_members where participant_id = p_participant_id;
  delete from public.participants where id = p_participant_id;

  if v_auth_uid is not null then
    delete from auth.users where id = v_auth_uid;
  end if;

  return jsonb_build_object('ok', true, 'deleted', true);
end;
$$;

revoke all on function public.ptp_admin_delete_participant(uuid) from public;
grant execute on function public.ptp_admin_delete_participant(uuid) to authenticated, service_role;

create or replace function public.ptp_admin_delete_team(p_team_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_member_ids uuid[];
  v_pid uuid;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'error', 'Authentication required.');
  end if;

  if not public.is_admin() then
    return jsonb_build_object('ok', false, 'error', 'Admin access required.');
  end if;

  select coalesce(array_agg(participant_id), '{}'::uuid[])
  into v_member_ids
  from public.team_members
  where team_id = p_team_id;

  delete from public.submissions where team_id = p_team_id;
  delete from public.team_members where team_id = p_team_id;
  delete from public.teams where id = p_team_id;

  foreach v_pid in array v_member_ids loop
    perform public.ptp_admin_delete_participant(v_pid);
  end loop;

  return jsonb_build_object('ok', true, 'deleted', true);
end;
$$;

revoke all on function public.ptp_admin_delete_team(uuid) from public;
grant execute on function public.ptp_admin_delete_team(uuid) to authenticated, service_role;
