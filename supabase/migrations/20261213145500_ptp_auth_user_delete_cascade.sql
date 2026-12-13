-- Automatically cascade-delete participant & led team data when a user is deleted from Supabase Auth (auth.users)

create or replace function public.ptp_handle_auth_user_deleted()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_pid uuid;
  v_team_id uuid;
begin
  for v_pid in
    select id
    from public.participants
    where auth_user_id = old.id
      and role = 'participant'
  loop
    -- If this participant led a team, delete that team and its dependent records
    for v_team_id in
      select id from public.teams where leader_id = v_pid
    loop
      delete from public.submissions where team_id = v_team_id;
      delete from public.team_members where team_id = v_team_id;
      delete from public.teams where id = v_team_id;
    end loop;

    delete from public.ptp_certificate_jobs where participant_id = v_pid;
    delete from public.ptp_certificates where participant_id = v_pid;
    delete from public.ptp_certificate_entitlements where participant_id = v_pid;
    delete from public.ptp_attendance_records where participant_id = v_pid;
    delete from public.ptp_attendance_tokens where participant_id = v_pid;
    delete from public.team_members where participant_id = v_pid;
    delete from public.participants where id = v_pid;
  end loop;

  return old;
end;
$$;

drop trigger if exists trg_ptp_auth_user_deleted on auth.users;
create trigger trg_ptp_auth_user_deleted
after delete on auth.users
for each row
execute function public.ptp_handle_auth_user_deleted();
