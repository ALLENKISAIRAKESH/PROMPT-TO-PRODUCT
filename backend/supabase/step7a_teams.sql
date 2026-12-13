-- Step 7A: Save & Lock Team Atomically + Relational Child Table (team_members) & JSONB Snapshot
-- Run this in Supabase Dashboard -> SQL Editor -> New Query

-- 1. Add team formation columns (including members JSONB snapshot visible directly in teams table)
alter table public.teams
  add column if not exists is_formed boolean not null default false,
  add column if not exists team_photo text,
  add column if not exists members jsonb not null default '[]'::jsonb;

-- 2. SECURITY DEFINER helper (zero RLS recursion)
create or replace function public.is_team_leader(p_team_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.teams t
    join public.participants p on p.id = t.leader_id
    where t.id = p_team_id
      and p.auth_user_id = auth.uid()
  );
$$;

-- 3. Clean, non-recursive RLS policies
drop policy if exists "participants_select" on public.participants;
create policy "participants_select" on public.participants
  for select using (
    auth.uid() = auth_user_id
    or public.is_admin()
  );

drop policy if exists "teams_select" on public.teams;
create policy "teams_select" on public.teams
  for select using (
    public.is_admin()
    or public.is_team_leader(id)
  );

drop policy if exists "teams_update_leader" on public.teams;
create policy "teams_update_leader" on public.teams
  for update using (public.is_team_leader(id))
  with check (public.is_team_leader(id));

drop policy if exists "teams_delete_leader" on public.teams;
create policy "teams_delete_leader" on public.teams
  for delete using (public.is_team_leader(id));

drop policy if exists "team_members_select" on public.team_members;
create policy "team_members_select" on public.team_members
  for select using (
    public.is_admin()
    or public.is_team_leader(team_id)
  );

drop policy if exists "team_members_manage_leader_or_admin" on public.team_members;
create policy "team_members_manage_leader_or_admin" on public.team_members
  for all using (
    public.is_admin()
    or public.is_team_leader(team_id)
  )
  with check (
    public.is_admin()
    or public.is_team_leader(team_id)
  );

-- 4. RPC to fetch the logged-in Team Leader's locked team & members
create or replace function public.get_my_team()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_leader record;
  v_team record;
  v_members jsonb;
begin
  select id, email into v_leader
  from public.participants
  where auth_user_id = auth.uid()
  limit 1;

  if not found then
    return null;
  end if;

  select * into v_team
  from public.teams
  where leader_id = v_leader.id
  limit 1;

  if not found then
    return null;
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', tm.id,
        'name', p.name,
        'email', p.email,
        'gender', p.gender,
        'rollNo', p.roll_no,
        'branchSection', trim(both ' - ' from concat_ws(' - ', nullif(p.branch, ''), case when coalesce(p.section, '') <> '' then 'Sec ' || p.section else null end)),
        'role', case when tm.role = 'leader' then 'Team Lead' else 'Member' end
      )
      order by tm.joined_at asc
    ),
    v_team.members
  )
  into v_members
  from public.team_members tm
  join public.participants p on p.id = tm.participant_id
  where tm.team_id = v_team.id;

  return jsonb_build_object(
    'teamName', v_team.name,
    'teamCode', v_team.code,
    'leadEmail', v_leader.email,
    'isFormed', v_team.is_formed,
    'teamPhoto', v_team.team_photo,
    'problemStatementId', v_team.problem_statement_id,
    'members', v_members
  );
end;
$$;

-- 5. Atomic RPC: called ONLY when Team Leader clicks "Submit & Lock"
create or replace function public.submit_and_lock_team(
  p_team_name text,
  p_team_code text,
  p_team_photo text default null,
  p_members jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_leader record;
  v_existing_team uuid;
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
begin
  select id, email into v_leader
  from public.participants
  where auth_user_id = auth.uid()
  limit 1;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Participant profile not found. Please sign in again.');
  end if;

  select team_id into v_existing_team
  from public.team_members
  where participant_id = v_leader.id
  limit 1;

  if v_existing_team is not null then
    return jsonb_build_object('ok', false, 'error', 'Your team is already submitted and locked.');
  end if;

  insert into public.teams (name, code, leader_id, is_formed, team_photo, members)
  values (trim(p_team_name), upper(trim(p_team_code)), v_leader.id, true, p_team_photo, p_members)
  returning * into v_team;

  insert into public.team_members (team_id, participant_id, role)
  values (v_team.id, v_leader.id, 'leader');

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
      limit 1;

      if v_conflict_team is not null then
        raise exception 'Member % is already in team %', coalesce(v_item->>'name', v_email), v_conflict_team;
      end if;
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
        '',
        v_qr,
        v_item->>'avatarId',
        'participant'
      )
      returning id into v_member_id;
    end if;

    insert into public.team_members (team_id, participant_id, role)
    values (v_team.id, v_member_id, 'member');
  end loop;

  return jsonb_build_object('ok', true, 'team_id', v_team.id);
exception
  when others then
    return jsonb_build_object('ok', false, 'error', sqlerrm);
end;
$$;
