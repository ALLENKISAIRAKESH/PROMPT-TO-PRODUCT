-- Automatically clean up attendance records, tokens, and certificate records when a team is deleted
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
