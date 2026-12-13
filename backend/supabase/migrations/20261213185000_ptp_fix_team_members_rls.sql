-- Fix infinite recursion in team_members_select RLS policy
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
