-- Public lightweight team verification RPC for Team ID Card QR
create or replace function public.ptp_verify_team(p_team_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text := upper(trim(coalesce(p_team_code, '')));
  v_team record;
  v_leader_name text;
  v_ps_domain text := null;
  v_ps_code text := null;
  v_ps_title text := null;
  v_members jsonb;
begin
  if v_code = '' then
    return jsonb_build_object('ok', false, 'error', 'Team code is required.');
  end if;

  select t.id, t.name, t.code, t.leader_id, t.problem_statement_id, t.is_formed
  into v_team
  from public.teams t
  where upper(t.code) = v_code
  limit 1;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Team not found.');
  end if;

  select p.name
  into v_leader_name
  from public.participants p
  where p.id = v_team.leader_id
  limit 1;

  if v_team.problem_statement_id is not null then
    select ps.domain, ps.code, ps.title
    into v_ps_domain, v_ps_code, v_ps_title
    from public.problem_statements ps
    where ps.id = v_team.problem_statement_id
    limit 1;
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'name', p.name,
        'roll_no', p.roll_no,
        'branch', p.branch,
        'role', tm.role
      )
      order by case when tm.role = 'leader' then 0 else 1 end, tm.joined_at asc
    ),
    '[]'::jsonb
  )
  into v_members
  from public.team_members tm
  join public.participants p on p.id = tm.participant_id
  where tm.team_id = v_team.id;

  return jsonb_build_object(
    'ok', true,
    'team_name', v_team.name,
    'team_code', v_team.code,
    'is_formed', v_team.is_formed,
    'leader_name', coalesce(v_leader_name, ''),
    'domain', v_ps_domain,
    'problem_code', v_ps_code,
    'problem_title', v_ps_title,
    'members', v_members
  );
end;
$$;

revoke all on function public.ptp_verify_team(text) from public;
grant execute on function public.ptp_verify_team(text) to anon, authenticated, service_role;

-- Ensure Primary Check-in session exists alongside Morning (P1) and Afternoon (P2)
insert into public.ptp_attendance_sessions (event_id, name, opens_at, closes_at, state)
select
  'PTP-2026',
  'Primary Check-in',
  '2026-12-16T03:00:00+00:00',
  '2026-12-16T12:00:00+00:00',
  'open'
where not exists (
  select 1
  from public.ptp_attendance_sessions
  where event_id = 'PTP-2026'
    and lower(name) like '%primary%check%'
);
