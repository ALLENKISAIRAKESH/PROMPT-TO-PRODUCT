-- Fix mutual RLS recursion between teams and team_members
create or replace function public.ptp_my_participant_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.participants where auth_user_id = auth.uid() limit 1;
$$;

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

create or replace function public.ptp_is_team_leader(p_team_id uuid)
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
    where t.id = p_team_id and p.auth_user_id = auth.uid()
  );
$$;

drop policy if exists "teams_select" on public.teams;
create policy "teams_select" on public.teams
  for select using (
    public.is_admin()
    or id = public.ptp_my_team_id()
    or leader_id = public.ptp_my_participant_id()
  );

drop policy if exists "team_members_select" on public.team_members;
create policy "team_members_select" on public.team_members
  for select using (
    public.is_admin()
    or team_id = public.ptp_my_team_id()
  );

drop policy if exists "team_members_manage_leader_or_admin" on public.team_members;
create policy "team_members_manage_leader_or_admin" on public.team_members
  for all using (
    public.is_admin()
    or public.ptp_is_team_leader(team_id)
  )
  with check (
    public.is_admin()
    or public.ptp_is_team_leader(team_id)
  );
