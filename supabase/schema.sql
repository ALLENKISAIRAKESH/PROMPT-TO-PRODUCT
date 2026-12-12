-- HackSphere / PixelHacks Supabase Schema
-- Run this in Supabase Dashboard -> SQL Editor -> New Query

-- 1. Extensions
create extension if not exists pgcrypto;

-- 2. Tables

create table if not exists public.participants (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users(id) on delete set null,
  name text not null,
  email text not null unique,
  college text not null default '',
  roll_no text not null unique,
  branch text not null default '',
  section text not null default '',
  gender text not null default 'male' check (gender in ('male', 'female')),
  phone text not null default '',
  qr_code text not null unique,
  id_card_status text not null default 'generated' check (id_card_status in ('generated', 'pending', 'revoked')),
  avatar_url text,
  role text not null default 'participant' check (role in ('participant', 'admin', 'judge')),
  created_at timestamptz not null default now()
);

create table if not exists public.problem_statements (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  title text not null,
  description text not null,
  domain text not null,
  max_teams integer not null default 10 check (max_teams > 0),
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text not null unique,
  leader_id uuid not null references public.participants(id) on delete restrict,
  problem_statement_id uuid references public.problem_statements(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.problem_statement_selections (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null unique references public.teams(id) on delete cascade,
  problem_statement_id uuid not null references public.problem_statements(id) on delete cascade,
  selected_at timestamptz not null default now()
);

create table if not exists public.team_members (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  participant_id uuid not null unique references public.participants(id) on delete cascade,
  role text not null default 'member' check (role in ('leader', 'member')),
  joined_at timestamptz not null default now()
);

create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  participant_id uuid not null unique references public.participants(id) on delete cascade,
  marked_at timestamptz not null default now(),
  method text not null default 'qr' check (method in ('qr', 'manual')),
  marked_by text not null default 'admin'
);

create table if not exists public.hackathon_timer (
  id text primary key default 'main',
  status text not null default 'idle' check (status in ('idle', 'running', 'paused', 'ended')),
  start_time timestamptz,
  duration_seconds integer not null default 21600,
  remaining_seconds_at_pause integer,
  checkpoint_interval_minutes integer not null default 30 check (checkpoint_interval_minutes > 0),
  announcement text not null default '',
  announcement_updated_at timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null unique references public.teams(id) on delete cascade,
  problem_statement_id uuid references public.problem_statements(id) on delete set null,
  project_title text not null,
  tagline text not null default '',
  github_url text not null,
  screenshot_url text not null default '',
  video_url text not null default '',
  submitted_at timestamptz not null default now(),
  is_late boolean not null default false
);

create table if not exists public.judges (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null unique,
  expertise text not null default '',
  avatar_color text not null default '#10b981'
);

create table if not exists public.evaluations (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  judge_id uuid not null references public.judges(id) on delete cascade,
  scores jsonb not null default '{}'::jsonb,
  total_score numeric not null default 0,
  comments text not null default '',
  evaluated_at timestamptz not null default now(),
  unique (team_id, judge_id)
);

create table if not exists public.email_templates (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  name text not null,
  subject text not null,
  body text not null,
  placeholders jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.settings (
  id text primary key default 'main',
  hackathon_name text not null default 'HackSphere 2026',
  event_date text not null default '',
  venue text not null default '',
  min_team_size integer not null default 2,
  max_team_size integer not null default 4,
  registration_open boolean not null default true,
  attendance_optional boolean not null default false,
  results_published boolean not null default false,
  evaluation_criteria jsonb not null default '[]'::jsonb,
  admin_accounts jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.winners (
  id text primary key default 'main',
  overall jsonb not null default '{"first_team_id": null, "second_team_id": null, "third_team_id": null}'::jsonb,
  track_winners jsonb not null default '{}'::jsonb,
  published boolean not null default false,
  published_at timestamptz
);

-- 3. Indexes for 200-250+ active users
create index if not exists idx_participants_auth_user on public.participants(auth_user_id);
create index if not exists idx_participants_qr on public.participants(qr_code);
create index if not exists idx_participants_roll on public.participants(roll_no);
create index if not exists idx_teams_code on public.teams(code);
create index if not exists idx_teams_ps on public.teams(problem_statement_id);
create index if not exists idx_team_members_team on public.team_members(team_id);
create index if not exists idx_team_members_participant on public.team_members(participant_id);
create index if not exists idx_attendance_participant on public.attendance(participant_id);
create index if not exists idx_submissions_team on public.submissions(team_id);
create index if not exists idx_evaluations_team on public.evaluations(team_id);

-- 4. Seed singleton rows
insert into public.hackathon_timer (id) values ('main') on conflict (id) do nothing;
insert into public.settings (id) values ('main') on conflict (id) do nothing;
insert into public.winners (id) values ('main') on conflict (id) do nothing;

-- 5. Helper function for RLS (avoids recursion)
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.participants
    where auth_user_id = auth.uid()
      and role = 'admin'
  );
$$;

-- 6. Enable Row Level Security
alter table public.participants enable row level security;
alter table public.problem_statements enable row level security;
alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.attendance enable row level security;
alter table public.hackathon_timer enable row level security;
alter table public.submissions enable row level security;
alter table public.judges enable row level security;
alter table public.evaluations enable row level security;
alter table public.email_templates enable row level security;
alter table public.settings enable row level security;
alter table public.winners enable row level security;

-- 7. RLS Policies

-- Participants: read own row or admin reads all; user can insert own row at registration
drop policy if exists "participants_select" on public.participants;
create policy "participants_select" on public.participants
  for select using (auth.uid() = auth_user_id or public.is_admin());

drop policy if exists "participants_insert_own" on public.participants;
create policy "participants_insert_own" on public.participants
  for insert with check (auth.uid() = auth_user_id and role = 'participant');

drop policy if exists "participants_admin_all" on public.participants;
create policy "participants_admin_all" on public.participants
  for all using (public.is_admin()) with check (public.is_admin());

-- Problem Statements: authenticated users read published; admin manages all
drop policy if exists "ps_select_published" on public.problem_statements;
create policy "ps_select_published" on public.problem_statements
  for select using (is_published = true or public.is_admin());

drop policy if exists "ps_admin_all" on public.problem_statements;
create policy "ps_admin_all" on public.problem_statements
  for all using (public.is_admin()) with check (public.is_admin());

-- Teams: members read own team; authenticated users can create a team as leader
drop policy if exists "teams_select" on public.teams;
create policy "teams_select" on public.teams
  for select using (
    public.is_admin()
    or exists (
      select 1 from public.team_members tm
      join public.participants p on p.id = tm.participant_id
      where tm.team_id = teams.id and p.auth_user_id = auth.uid()
    )
  );

drop policy if exists "teams_insert_leader" on public.teams;
create policy "teams_insert_leader" on public.teams
  for insert with check (
    exists (
      select 1 from public.participants p
      where p.id = leader_id and p.auth_user_id = auth.uid()
    )
  );

drop policy if exists "teams_admin_all" on public.teams;
create policy "teams_admin_all" on public.teams
  for all using (public.is_admin()) with check (public.is_admin());

-- Team Members: members read own team; leader or admin manages
drop policy if exists "team_members_select" on public.team_members;
create policy "team_members_select" on public.team_members
  for select using (
    public.is_admin()
    or exists (
      select 1 from public.team_members tm2
      join public.participants p on p.id = tm2.participant_id
      where tm2.team_id = team_members.team_id and p.auth_user_id = auth.uid()
    )
  );

drop policy if exists "team_members_manage_leader_or_admin" on public.team_members;
create policy "team_members_manage_leader_or_admin" on public.team_members
  for all using (
    public.is_admin()
    or exists (
      select 1 from public.teams t
      join public.participants p on p.id = t.leader_id
      where t.id = team_members.team_id and p.auth_user_id = auth.uid()
    )
  )
  with check (
    public.is_admin()
    or exists (
      select 1 from public.teams t
      join public.participants p on p.id = t.leader_id
      where t.id = team_members.team_id and p.auth_user_id = auth.uid()
    )
  );

-- Attendance: participant reads own; admin manages all
drop policy if exists "attendance_select" on public.attendance;
create policy "attendance_select" on public.attendance
  for select using (
    public.is_admin()
    or exists (
      select 1 from public.participants p
      where p.id = attendance.participant_id and p.auth_user_id = auth.uid()
    )
  );

drop policy if exists "attendance_admin_all" on public.attendance;
create policy "attendance_admin_all" on public.attendance
  for all using (public.is_admin()) with check (public.is_admin());

-- Hackathon Timer & Settings: anyone can read; only admin writes
drop policy if exists "timer_select_all" on public.hackathon_timer;
create policy "timer_select_all" on public.hackathon_timer
  for select using (true);

drop policy if exists "timer_admin_all" on public.hackathon_timer;
create policy "timer_admin_all" on public.hackathon_timer
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "settings_select_all" on public.settings;
create policy "settings_select_all" on public.settings
  for select using (true);

drop policy if exists "settings_admin_all" on public.settings;
create policy "settings_admin_all" on public.settings
  for all using (public.is_admin()) with check (public.is_admin());

-- Submissions: team reads/submits own; admin reads/manages all
drop policy if exists "submissions_select" on public.submissions;
create policy "submissions_select" on public.submissions
  for select using (
    public.is_admin()
    or exists (
      select 1 from public.team_members tm
      join public.participants p on p.id = tm.participant_id
      where tm.team_id = submissions.team_id and p.auth_user_id = auth.uid()
    )
  );

drop policy if exists "submissions_leader_write" on public.submissions;
create policy "submissions_leader_write" on public.submissions
  for insert with check (
    exists (
      select 1 from public.teams t
      join public.participants p on p.id = t.leader_id
      where t.id = submissions.team_id and p.auth_user_id = auth.uid()
    )
  );

drop policy if exists "submissions_leader_update" on public.submissions;
create policy "submissions_leader_update" on public.submissions
  for update using (
    exists (
      select 1 from public.teams t
      join public.participants p on p.id = t.leader_id
      where t.id = submissions.team_id and p.auth_user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.teams t
      join public.participants p on p.id = t.leader_id
      where t.id = submissions.team_id and p.auth_user_id = auth.uid()
    )
  );

drop policy if exists "submissions_admin_all" on public.submissions;
create policy "submissions_admin_all" on public.submissions
  for all using (public.is_admin()) with check (public.is_admin());

-- Judges, Evaluations, Email Templates, Winners
drop policy if exists "judges_admin_all" on public.judges;
create policy "judges_admin_all" on public.judges
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "evaluations_admin_all" on public.evaluations;
create policy "evaluations_admin_all" on public.evaluations
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "email_templates_admin_all" on public.email_templates;
create policy "email_templates_admin_all" on public.email_templates
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "winners_select_published" on public.winners;
create policy "winners_select_published" on public.winners
  for select using (published = true or public.is_admin());

drop policy if exists "winners_admin_all" on public.winners;
create policy "winners_admin_all" on public.winners
  for all using (public.is_admin()) with check (public.is_admin());

-- 8. Atomic RPCs for concurrency safety

-- Atomic problem statement selection (prevents exceeding max_teams)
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

  return jsonb_build_object('ok', true);
end;
$$;

-- Atomic QR attendance check-in
create or replace function public.mark_attendance_by_qr(p_qr_code text, p_marked_by text default 'admin')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_participant record;
  v_inserted_id uuid;
begin
  if not public.is_admin() then
    return jsonb_build_object('ok', false, 'error', 'Admin access required.');
  end if;

  select id, name, roll_no, email into v_participant
  from public.participants
  where qr_code = p_qr_code;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Participant QR code not found.');
  end if;

  insert into public.attendance (participant_id, method, marked_by)
  values (v_participant.id, 'qr', p_marked_by)
  on conflict (participant_id) do nothing
  returning id into v_inserted_id;

  if v_inserted_id is null then
    return jsonb_build_object(
      'ok', true,
      'already_marked', true,
      'participant', jsonb_build_object('id', v_participant.id, 'name', v_participant.name, 'roll_no', v_participant.roll_no)
    );
  end if;

  return jsonb_build_object(
    'ok', true,
    'already_marked', false,
    'participant', jsonb_build_object('id', v_participant.id, 'name', v_participant.name, 'roll_no', v_participant.roll_no)
  );
end;
$$;
