-- Add Admin lock flag for Team Editing + update_my_team RPC for formed teams
alter table public.hackathon_timer
  add column if not exists team_edit_locked boolean not null default false;

create or replace function public.update_my_team(
  p_team_name text,
  p_team_photo text default null,
  p_members jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_locked boolean := false;
  v_leader record;
  v_team record;
  v_item jsonb;
  v_member_id uuid;
  v_conflict_team text;
  v_qr text;
  v_email text;
  v_roll text;
  v_branch text;
  v_section text;
  v_gender text;
  v_phone text;
begin
  select coalesce(team_edit_locked, false) into v_locked
  from public.hackathon_timer
  where id = 'main';

  if v_locked then
    return jsonb_build_object('ok', false, 'error', 'Team editing is currently locked by Admin.');
  end if;

  select id, email into v_leader
  from public.participants
  where auth_user_id = auth.uid()
  limit 1;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Participant profile not found.');
  end if;

  select * into v_team
  from public.teams
  where leader_id = v_leader.id
  limit 1;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Team not found.');
  end if;

  update public.teams
  set name = trim(p_team_name),
      team_photo = p_team_photo,
      members = coalesce(p_members, '[]'::jsonb)
  where id = v_team.id;

  -- Replace non-leader team_members rows cleanly
  delete from public.team_members
  where team_id = v_team.id
    and role <> 'leader';

  for v_item in select * from jsonb_array_elements(coalesce(p_members, '[]'::jsonb))
  loop
    v_email := lower(trim(coalesce(v_item->>'email', '')));
    v_roll := upper(trim(coalesce(v_item->>'rollNo', '')));

    if v_email = lower(v_leader.email) then
      continue;
    end if;

    v_branch := trim(coalesce(v_item->>'branch', ''));
    v_section := trim(coalesce(v_item->>'section', ''));
    v_gender := case when coalesce(v_item->>'gender', 'male') = 'female' then 'female' else 'male' end;
    v_phone := trim(coalesce(v_item->>'phone', ''));

    select id into v_member_id
    from public.participants
    where (v_email <> '' and lower(email) = v_email)
       or (v_roll <> '' and v_roll <> 'N/A' and upper(roll_no) = v_roll)
    limit 1;

    if v_member_id is not null then
      select t.name into v_conflict_team
      from public.team_members tm
      join public.teams t on t.id = tm.team_id
      where tm.participant_id = v_member_id
        and tm.team_id <> v_team.id
      limit 1;

      if v_conflict_team is not null then
        raise exception 'Member % is already in team %', coalesce(v_item->>'name', v_email), v_conflict_team;
      end if;

      update public.participants
      set name = trim(coalesce(v_item->>'name', name)),
          branch = case when v_branch <> '' then v_branch else branch end,
          section = case when v_section <> '' then v_section else section end,
          gender = v_gender,
          phone = case when v_phone <> '' then v_phone else phone end
      where id = v_member_id;
    else
      v_qr := 'HS-' || coalesce(nullif(regexp_replace(v_roll, '[^A-Z0-9]', '', 'g'), ''), 'MEM') || '-' || substr(md5(random()::text), 1, 4);
      insert into public.participants (
        auth_user_id, name, email, roll_no, branch, section, gender, phone, qr_code, avatar_url, role
      )
      values (
        null,
        trim(coalesce(v_item->>'name', 'Member')),
        case when v_email <> '' then v_email else v_qr || '@team.local' end,
        case when v_roll <> '' then v_roll else v_qr end,
        v_branch,
        v_section,
        v_gender,
        v_phone,
        v_qr,
        v_item->>'avatarId',
        'participant'
      )
      returning id into v_member_id;
    end if;

    insert into public.team_members (team_id, participant_id, role)
    values (v_team.id, v_member_id, 'member')
    on conflict (participant_id) do nothing;
  end loop;

  return jsonb_build_object('ok', true, 'team_id', v_team.id);
exception
  when others then
    return jsonb_build_object('ok', false, 'error', sqlerrm);
end;
$$;

revoke all on function public.update_my_team(text, text, jsonb) from public;
grant execute on function public.update_my_team(text, text, jsonb) to authenticated;
