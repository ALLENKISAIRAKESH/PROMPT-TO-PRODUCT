-- Server-side anti-duplication checks for registration & team creation (case-insensitive uniqueness, preserves stored case)

create or replace function public.ptp_check_duplicate_participant(
  p_email text default '',
  p_phone text default '',
  p_roll_no text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text := lower(trim(coalesce(p_email, '')));
  v_phone text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  v_roll text := lower(trim(coalesce(p_roll_no, '')));
begin
  if v_email <> '' and exists (
    select 1 from public.participants where lower(trim(email)) = v_email
  ) then
    return jsonb_build_object('ok', false, 'field', 'email', 'message', 'Email is already in use.');
  end if;

  if v_phone <> '' and exists (
    select 1 from public.participants
    where regexp_replace(coalesce(phone, ''), '\D', '', 'g') = v_phone
      and regexp_replace(coalesce(phone, ''), '\D', '', 'g') <> ''
  ) then
    return jsonb_build_object('ok', false, 'field', 'phone', 'message', 'Phone number is already in use.');
  end if;

  if v_roll <> '' and exists (
    select 1 from public.participants
    where lower(trim(roll_no)) = v_roll
      and trim(roll_no) <> ''
  ) then
    return jsonb_build_object('ok', false, 'field', 'roll_no', 'message', 'Roll number is already in use.');
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.ptp_check_duplicate_participant(text, text, text) from public;
grant execute on function public.ptp_check_duplicate_participant(text, text, text) to anon, authenticated, service_role;

create or replace function public.ptp_check_duplicate_team_name(
  p_team_name text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text := lower(trim(coalesce(p_team_name, '')));
begin
  if v_name <> '' and exists (
    select 1 from public.teams where lower(trim(name)) = v_name
  ) then
    return jsonb_build_object('ok', false, 'field', 'team_name', 'message', 'Team name is already in use.');
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.ptp_check_duplicate_team_name(text) from public;
grant execute on function public.ptp_check_duplicate_team_name(text) to authenticated, service_role;
