-- Least-privilege table grants for base hackathon tables (RLS remains enforced)
grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update, delete on
  public.participants,
  public.teams,
  public.team_members,
  public.submissions
to authenticated;

grant select on
  public.problem_statements,
  public.hackathon_timer,
  public.settings,
  public.winners,
  public.attendance
to authenticated;

grant select on
  public.hackathon_timer,
  public.settings,
  public.winners
to anon;

grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
