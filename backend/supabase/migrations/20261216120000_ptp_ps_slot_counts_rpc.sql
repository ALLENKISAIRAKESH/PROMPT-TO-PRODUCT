-- Live Problem Statement slot counts RPC (bypasses teams RLS safely without exposing team PII)
-- and keeps problem_statement_selections synced on team PS selection

create or replace function public.ptp_get_ps_slot_counts()
returns table (
  ps_id uuid,
  team_count integer
)
language sql
security definer
set search_path = public
as $$
  select
    t.problem_statement_id as ps_id,
    count(*)::integer as team_count
  from public.teams t
  where t.problem_statement_id is not null
  group by t.problem_statement_id;
$$;

grant execute on function public.ptp_get_ps_slot_counts() to anon, authenticated, service_role;

create or replace function public.select_problem_statement(p_team_id uuid, p_ps_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_max_teams integer;
  v_is_published boolean;
  v_current_count integer;
  v_leader_auth uuid;
begin
  select p.auth_user_id into v_leader_auth
  from public.teams t
  join public.participants p on p.id = t.leader_id
  where t.id = p_team_id;

  if v_leader_auth is null or (v_leader_auth <> auth.uid() and not public.is_admin()) then
    return jsonb_build_object('ok', false, 'error', 'Only the team leader can select a problem statement.');
  end if;

  select max_teams, is_published into v_max_teams, v_is_published
  from public.problem_statements
  where id = p_ps_id
  for update;

  if not found or not v_is_published then
    return jsonb_build_object('ok', false, 'error', 'Problem statement not available.');
  end if;

  select count(*) into v_current_count
  from public.teams
  where problem_statement_id = p_ps_id and id <> p_team_id;

  if v_current_count >= v_max_teams then
    return jsonb_build_object('ok', false, 'error', 'This problem statement has reached its team limit.');
  end if;

  update public.teams
  set problem_statement_id = p_ps_id
  where id = p_team_id;

  insert into public.problem_statement_selections (team_id, problem_statement_id)
  values (p_team_id, p_ps_id)
  on conflict (team_id) do update
    set problem_statement_id = excluded.problem_statement_id,
        selected_at = now();

  return jsonb_build_object('ok', true);
end;
$$;

grant execute on function public.select_problem_statement(uuid, uuid) to authenticated, service_role;
