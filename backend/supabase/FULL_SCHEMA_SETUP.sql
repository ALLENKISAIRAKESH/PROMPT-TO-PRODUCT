-- FULL SUPABASE SCHEMA SETUP (schema.sql + step7a_teams.sql + all migrations in order)


-- ============================================================================
-- SOURCE: schema.sql
-- ============================================================================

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


-- ============================================================================
-- SOURCE: step7a_teams.sql
-- ============================================================================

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


-- ============================================================================
-- SOURCE: 20261213010000_ptp_attendance.sql
-- ============================================================================

-- Phase 1 & 2: Additive QR Attendance Schema, RLS, and Atomic RPCs
-- Event: Prompt to Product (PTP-2026)
-- Non-destructive: preserves all existing tables and data.

create extension if not exists pgcrypto;

-- 1. Attendance Sessions
create table if not exists public.ptp_attendance_sessions (
  id uuid primary key default gen_random_uuid(),
  event_id text not null default 'PTP-2026',
  name text not null,
  opens_at timestamptz not null,
  closes_at timestamptz not null,
  state text not null default 'draft' check (state in ('draft', 'open', 'closed')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint ptp_attendance_sessions_window_chk check (closes_at > opens_at)
);

create index if not exists idx_ptp_sessions_event_state
  on public.ptp_attendance_sessions(event_id, state, opens_at);

-- 2. Short-lived Rotating Attendance Tokens (hash-only storage)
create table if not exists public.ptp_attendance_tokens (
  id uuid primary key default gen_random_uuid(),
  event_id text not null default 'PTP-2026',
  participant_id uuid not null references public.participants(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_ptp_tokens_participant_expiry
  on public.ptp_attendance_tokens(participant_id, expires_at desc);

-- 3. Per-Session Attendance Records
create table if not exists public.ptp_attendance_records (
  id uuid primary key default gen_random_uuid(),
  event_id text not null default 'PTP-2026',
  session_id uuid not null references public.ptp_attendance_sessions(id) on delete restrict,
  participant_id uuid not null references public.participants(id) on delete restrict,
  marked_at timestamptz not null default now(),
  marked_by uuid references auth.users(id) on delete set null,
  marked_by_email text not null default '',
  source text not null default 'qr' check (source in ('qr', 'manual')),
  state text not null default 'present' check (state in ('present', 'revoked')),
  correction_reason text,
  corrected_at timestamptz,
  corrected_by uuid references auth.users(id) on delete set null,
  constraint ptp_attendance_records_session_participant_uniq unique (session_id, participant_id)
);

create index if not exists idx_ptp_records_event_session
  on public.ptp_attendance_records(event_id, session_id, state);
create index if not exists idx_ptp_records_participant
  on public.ptp_attendance_records(participant_id);

-- 4. Audit Logs
create table if not exists public.ptp_audit_logs (
  id uuid primary key default gen_random_uuid(),
  event_id text not null default 'PTP-2026',
  actor_user_id uuid,
  actor_email text,
  action text not null,
  target_type text not null,
  target_id text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_ptp_audit_event_created
  on public.ptp_audit_logs(event_id, created_at desc);

-- 5. Enable Row Level Security
alter table public.ptp_attendance_sessions enable row level security;
alter table public.ptp_attendance_tokens enable row level security;
alter table public.ptp_attendance_records enable row level security;
alter table public.ptp_audit_logs enable row level security;

-- 6. RLS Policies (least privilege; mutations go through SECURITY DEFINER RPCs)
drop policy if exists "ptp_sessions_select_auth" on public.ptp_attendance_sessions;
create policy "ptp_sessions_select_auth" on public.ptp_attendance_sessions
  for select using (auth.uid() is not null);

drop policy if exists "ptp_sessions_admin_all" on public.ptp_attendance_sessions;
create policy "ptp_sessions_admin_all" on public.ptp_attendance_sessions
  for all using (public.is_admin()) with check (public.is_admin());

-- No direct client access to ptp_attendance_tokens
drop policy if exists "ptp_tokens_deny_all" on public.ptp_attendance_tokens;
create policy "ptp_tokens_deny_all" on public.ptp_attendance_tokens
  for all using (false) with check (false);

-- Participants can read only their own attendance records; admins read all
drop policy if exists "ptp_records_select_own_or_admin" on public.ptp_attendance_records;
create policy "ptp_records_select_own_or_admin" on public.ptp_attendance_records
  for select using (
    public.is_admin()
    or exists (
      select 1 from public.participants p
      where p.id = ptp_attendance_records.participant_id
        and p.auth_user_id = auth.uid()
    )
  );

-- Audit logs readable by admins only
drop policy if exists "ptp_audit_select_admin" on public.ptp_audit_logs;
create policy "ptp_audit_select_admin" on public.ptp_audit_logs
  for select using (public.is_admin());

-- 7. Helper: resolve current authenticated participant
create or replace function public.ptp_current_participant_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.participants where auth_user_id = auth.uid() limit 1;
$$;

-- 8. RPC: Mint short-lived rotating attendance QR token (90s TTL, rate-limited)
create or replace function public.ptp_mint_attendance_token(
  p_event_id text default 'PTP-2026'
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_uid uuid := auth.uid();
  v_participant record;
  v_recent_count integer;
  v_raw_token text;
  v_token_hash text;
  v_expires_at timestamptz := now() + interval '90 seconds';
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'code', 'UNAUTHENTICATED', 'error', 'Authentication required.');
  end if;

  select id, name, roll_no, id_card_status
  into v_participant
  from public.participants
  where auth_user_id = v_uid
  limit 1;

  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_REGISTERED', 'error', 'Participant registration not found.');
  end if;

  if v_participant.id_card_status = 'revoked' then
    return jsonb_build_object('ok', false, 'code', 'FORBIDDEN', 'error', 'Participant pass is revoked.');
  end if;

  -- Rate-limit: max 10 mints per 60 seconds per participant
  select count(*) into v_recent_count
  from public.ptp_attendance_tokens
  where participant_id = v_participant.id
    and created_at > now() - interval '60 seconds';

  if v_recent_count >= 10 then
    return jsonb_build_object('ok', false, 'code', 'RATE_LIMITED', 'error', 'Too many QR refresh requests. Please wait a moment.');
  end if;

  -- 256-bit random URL-safe token (43 base64url chars, no padding)
  v_raw_token := rtrim(translate(encode(gen_random_bytes(32), 'base64'), '+/', '-_'), '=');
  v_token_hash := encode(digest(v_raw_token, 'sha256'), 'hex');

  -- Allow brief 25s overlap for in-flight scans; revoke older active tokens
  update public.ptp_attendance_tokens
  set revoked_at = now()
  where participant_id = v_participant.id
    and event_id = p_event_id
    and revoked_at is null
    and created_at < now() - interval '25 seconds';

  insert into public.ptp_attendance_tokens (event_id, participant_id, token_hash, expires_at)
  values (p_event_id, v_participant.id, v_token_hash, v_expires_at);

  return jsonb_build_object(
    'ok', true,
    'payload', 'PTP:ATT:v1:' || v_raw_token,
    'expiresAt', v_expires_at,
    'ttlSeconds', 90,
    'participantId', v_participant.id
  );
end;
$$;

-- 9. RPC: Get authenticated participant's session attendance status
create or replace function public.ptp_get_my_attendance_status(
  p_event_id text default 'PTP-2026'
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_participant_id uuid;
  v_sessions jsonb;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'code', 'UNAUTHENTICATED', 'error', 'Authentication required.');
  end if;

  select id into v_participant_id
  from public.participants
  where auth_user_id = v_uid
  limit 1;

  if v_participant_id is null then
    return jsonb_build_object('ok', false, 'code', 'NOT_REGISTERED', 'error', 'Participant registration not found.');
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'sessionId', s.id,
        'name', s.name,
        'opensAt', s.opens_at,
        'closesAt', s.closes_at,
        'sessionState', s.state,
        'checkedIn', (r.id is not null and r.state = 'present'),
        'markedAt', case when r.state = 'present' then r.marked_at else null end,
        'source', case when r.state = 'present' then r.source else null end
      )
      order by s.opens_at asc
    ),
    '[]'::jsonb
  )
  into v_sessions
  from public.ptp_attendance_sessions s
  left join public.ptp_attendance_records r
    on r.session_id = s.id
   and r.participant_id = v_participant_id
  where s.event_id = p_event_id;

  return jsonb_build_object('ok', true, 'sessions', v_sessions);
end;
$$;

-- 10. RPC: Resolve scanned QR payload (Admin only, read-only preview)
create or replace function public.ptp_resolve_attendance_qr(
  p_session_id uuid,
  p_payload text,
  p_event_id text default 'PTP-2026'
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  v_session record;
  v_raw_token text;
  v_token_hash text;
  v_token record;
  v_participant record;
  v_team record;
  v_existing record;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'code', 'UNAUTHENTICATED', 'error', 'Authentication required.');
  end if;

  if not public.is_admin() then
    return jsonb_build_object('ok', false, 'code', 'FORBIDDEN', 'error', 'Admin access required.');
  end if;

  if p_payload is null or p_payload not like 'PTP:ATT:v1:%' then
    return jsonb_build_object('ok', false, 'code', 'INVALID_QR', 'error', 'Unrecognized QR prefix.');
  end if;

  v_raw_token := substr(p_payload, 12);
  if length(v_raw_token) < 32 or length(v_raw_token) > 128 then
    return jsonb_build_object('ok', false, 'code', 'INVALID_QR', 'error', 'Malformed QR token.');
  end if;

  select * into v_session
  from public.ptp_attendance_sessions
  where id = p_session_id and event_id = p_event_id;

  if not found then
    return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'error', 'Attendance session not found.');
  end if;

  if v_session.state <> 'open' or now() < v_session.opens_at or now() > v_session.closes_at then
    return jsonb_build_object('ok', false, 'code', 'SESSION_CLOSED', 'error', 'Selected attendance session is not currently open.');
  end if;

  v_token_hash := encode(digest(v_raw_token, 'sha256'), 'hex');

  select * into v_token
  from public.ptp_attendance_tokens
  where token_hash = v_token_hash
    and event_id = p_event_id;

  if not found or v_token.revoked_at is not null then
    return jsonb_build_object('ok', false, 'code', 'INVALID_QR', 'error', 'QR token is invalid or superseded.');
  end if;

  if v_token.expires_at < now() then
    return jsonb_build_object('ok', false, 'code', 'EXPIRED_QR', 'error', 'QR pass expired. Ask participant to refresh.');
  end if;

  select id, name, roll_no, branch, section, id_card_status
  into v_participant
  from public.participants
  where id = v_token.participant_id;

  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_REGISTERED', 'error', 'Participant record not found.');
  end if;

  if v_participant.id_card_status = 'revoked' then
    return jsonb_build_object('ok', false, 'code', 'FORBIDDEN', 'error', 'Participant registration is revoked.');
  end if;

  select t.name, t.code into v_team
  from public.team_members tm
  join public.teams t on t.id = tm.team_id
  where tm.participant_id = v_participant.id
  limit 1;

  select id, marked_at, state into v_existing
  from public.ptp_attendance_records
  where session_id = p_session_id
    and participant_id = v_participant.id;

  return jsonb_build_object(
    'ok', true,
    'registrationId', v_participant.id,
    'displayName', v_participant.name,
    'rollNo', v_participant.roll_no,
    'branchSection', trim(both ' - ' from concat_ws(' - ', nullif(v_participant.branch, ''), case when coalesce(v_participant.section, '') <> '' then 'Sec ' || v_participant.section else null end)),
    'teamName', v_team.name,
    'teamCode', v_team.code,
    'alreadyMarked', (v_existing.id is not null and v_existing.state = 'present'),
    'markedAt', case when v_existing.state = 'present' then v_existing.marked_at else null end
  );
end;
$$;

-- 11. RPC: Mark Attendance Transactionally (Admin only, idempotent per session)
create or replace function public.ptp_mark_attendance(
  p_session_id uuid,
  p_payload text default null,
  p_participant_id uuid default null,
  p_source text default 'qr',
  p_reason text default null,
  p_event_id text default 'PTP-2026'
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_uid uuid := auth.uid();
  v_actor_email text;
  v_session record;
  v_raw_token text;
  v_token_hash text;
  v_token record;
  v_target_participant_id uuid;
  v_participant record;
  v_existing record;
  v_inserted_id uuid;
  v_marked_at timestamptz;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'code', 'UNAUTHENTICATED', 'error', 'Authentication required.');
  end if;

  if not public.is_admin() then
    return jsonb_build_object('ok', false, 'code', 'FORBIDDEN', 'error', 'Admin access required.');
  end if;

  if p_source not in ('qr', 'manual') then
    return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'error', 'Invalid attendance source.');
  end if;

  if p_source = 'manual' and (p_reason is null or length(trim(p_reason)) < 3) then
    return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'error', 'A reason is required for manual attendance.');
  end if;

  select email into v_actor_email from public.participants where auth_user_id = v_uid limit 1;

  -- Lock session row to prevent close-race
  select * into v_session
  from public.ptp_attendance_sessions
  where id = p_session_id and event_id = p_event_id
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'error', 'Attendance session not found.');
  end if;

  if v_session.state <> 'open' or now() < v_session.opens_at or now() > v_session.closes_at then
    return jsonb_build_object('ok', false, 'code', 'SESSION_CLOSED', 'error', 'Attendance session is closed.');
  end if;

  if p_source = 'qr' then
    if p_payload is null or p_payload not like 'PTP:ATT:v1:%' then
      return jsonb_build_object('ok', false, 'code', 'INVALID_QR', 'error', 'Unrecognized QR prefix.');
    end if;
    v_raw_token := substr(p_payload, 12);
    v_token_hash := encode(digest(v_raw_token, 'sha256'), 'hex');

    select * into v_token
    from public.ptp_attendance_tokens
    where token_hash = v_token_hash
      and event_id = p_event_id;

    if not found or v_token.revoked_at is not null then
      return jsonb_build_object('ok', false, 'code', 'INVALID_QR', 'error', 'QR token is invalid or superseded.');
    end if;

    if v_token.expires_at < now() then
      return jsonb_build_object('ok', false, 'code', 'EXPIRED_QR', 'error', 'QR pass expired. Ask participant to refresh.');
    end if;

    v_target_participant_id := v_token.participant_id;
  else
    v_target_participant_id := p_participant_id;
  end if;

  if v_target_participant_id is null then
    return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'error', 'Participant ID is required.');
  end if;

  select id, name, roll_no, id_card_status
  into v_participant
  from public.participants
  where id = v_target_participant_id;

  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_REGISTERED', 'error', 'Participant not found.');
  end if;

  if v_participant.id_card_status = 'revoked' then
    return jsonb_build_object('ok', false, 'code', 'FORBIDDEN', 'error', 'Participant registration is revoked.');
  end if;

  insert into public.ptp_attendance_records (
    event_id, session_id, participant_id, marked_by, marked_by_email, source, state, correction_reason
  )
  values (
    p_event_id, p_session_id, v_target_participant_id, v_uid, coalesce(v_actor_email, ''), p_source, 'present', p_reason
  )
  on conflict (session_id, participant_id) do nothing
  returning id, marked_at into v_inserted_id, v_marked_at;

  if v_inserted_id is null then
    select * into v_existing
    from public.ptp_attendance_records
    where session_id = p_session_id and participant_id = v_target_participant_id
    for update;

    if v_existing.state = 'revoked' then
      update public.ptp_attendance_records
      set state = 'present',
          marked_at = now(),
          marked_by = v_uid,
          marked_by_email = coalesce(v_actor_email, ''),
          source = p_source,
          correction_reason = p_reason,
          corrected_at = now(),
          corrected_by = v_uid
      where id = v_existing.id
      returning marked_at into v_marked_at;

      insert into public.ptp_audit_logs (event_id, actor_user_id, actor_email, action, target_type, target_id, metadata)
      values (p_event_id, v_uid, v_actor_email, 'attendance_re_marked', 'attendance_record', v_existing.id::text,
        jsonb_build_object('session_id', p_session_id, 'participant_id', v_target_participant_id, 'source', p_source));

      return jsonb_build_object(
        'ok', true,
        'status', 'marked',
        'markedAt', v_marked_at,
        'recordId', v_existing.id,
        'participant', jsonb_build_object('id', v_participant.id, 'name', v_participant.name, 'rollNo', v_participant.roll_no)
      );
    end if;

    return jsonb_build_object(
      'ok', true,
      'status', 'already_marked',
      'markedAt', v_existing.marked_at,
      'recordId', v_existing.id,
      'participant', jsonb_build_object('id', v_participant.id, 'name', v_participant.name, 'rollNo', v_participant.roll_no)
    );
  end if;

  insert into public.ptp_audit_logs (event_id, actor_user_id, actor_email, action, target_type, target_id, metadata)
  values (p_event_id, v_uid, v_actor_email, 'attendance_marked', 'attendance_record', v_inserted_id::text,
    jsonb_build_object('session_id', p_session_id, 'participant_id', v_target_participant_id, 'source', p_source));

  return jsonb_build_object(
    'ok', true,
    'status', 'marked',
    'markedAt', v_marked_at,
    'recordId', v_inserted_id,
    'participant', jsonb_build_object('id', v_participant.id, 'name', v_participant.name, 'rollNo', v_participant.roll_no)
  );
end;
$$;

-- 12. RPC: Manage Attendance Session (Create / Open / Close)
create or replace function public.ptp_manage_attendance_session(
  p_action text,
  p_session_id uuid default null,
  p_name text default null,
  p_opens_at timestamptz default null,
  p_closes_at timestamptz default null,
  p_event_id text default 'PTP-2026'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_actor_email text;
  v_session record;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'code', 'UNAUTHENTICATED', 'error', 'Authentication required.');
  end if;
  if not public.is_admin() then
    return jsonb_build_object('ok', false, 'code', 'FORBIDDEN', 'error', 'Admin access required.');
  end if;

  select email into v_actor_email from public.participants where auth_user_id = v_uid limit 1;

  if p_action = 'create' then
    if p_name is null or length(trim(p_name)) = 0 or p_opens_at is null or p_closes_at is null or p_closes_at <= p_opens_at then
      return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'error', 'Valid session name and opens_at < closes_at are required.');
    end if;

    insert into public.ptp_attendance_sessions (event_id, name, opens_at, closes_at, state, created_by)
    values (p_event_id, trim(p_name), p_opens_at, p_closes_at, 'draft', v_uid)
    returning * into v_session;

    insert into public.ptp_audit_logs (event_id, actor_user_id, actor_email, action, target_type, target_id, metadata)
    values (p_event_id, v_uid, v_actor_email, 'session_created', 'attendance_session', v_session.id::text,
      jsonb_build_object('name', v_session.name));

    return jsonb_build_object('ok', true, 'session', row_to_json(v_session));
  elsif p_action in ('open', 'close') then
    if p_session_id is null then
      return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'error', 'Session ID is required.');
    end if;

    update public.ptp_attendance_sessions
    set state = case when p_action = 'open' then 'open' else 'closed' end
    where id = p_session_id and event_id = p_event_id
    returning * into v_session;

    if not found then
      return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'error', 'Session not found.');
    end if;

    insert into public.ptp_audit_logs (event_id, actor_user_id, actor_email, action, target_type, target_id, metadata)
    values (p_event_id, v_uid, v_actor_email, 'session_' || p_action, 'attendance_session', v_session.id::text,
      jsonb_build_object('state', v_session.state));

    return jsonb_build_object('ok', true, 'session', row_to_json(v_session));
  else
    return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'error', 'Unsupported action.');
  end if;
end;
$$;

-- 13. RPC: Audited Attendance Correction (no deletion)
create or replace function public.ptp_correct_attendance(
  p_record_id uuid,
  p_new_state text,
  p_reason text,
  p_event_id text default 'PTP-2026'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_actor_email text;
  v_record record;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'code', 'UNAUTHENTICATED', 'error', 'Authentication required.');
  end if;
  if not public.is_admin() then
    return jsonb_build_object('ok', false, 'code', 'FORBIDDEN', 'error', 'Admin access required.');
  end if;
  if p_new_state not in ('present', 'revoked') then
    return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'error', 'Invalid target state.');
  end if;
  if p_reason is null or length(trim(p_reason)) < 3 then
    return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'error', 'Correction reason is mandatory.');
  end if;

  select email into v_actor_email from public.participants where auth_user_id = v_uid limit 1;

  update public.ptp_attendance_records
  set state = p_new_state,
      correction_reason = trim(p_reason),
      corrected_at = now(),
      corrected_by = v_uid
  where id = p_record_id and event_id = p_event_id
  returning * into v_record;

  if not found then
    return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'error', 'Attendance record not found.');
  end if;

  insert into public.ptp_audit_logs (event_id, actor_user_id, actor_email, action, target_type, target_id, metadata)
  values (p_event_id, v_uid, v_actor_email, 'attendance_corrected', 'attendance_record', v_record.id::text,
    jsonb_build_object('new_state', p_new_state, 'reason', trim(p_reason), 'participant_id', v_record.participant_id));

  return jsonb_build_object('ok', true, 'record', row_to_json(v_record));
end;
$$;

-- 14. Explicit function grants (revoke public execute)
revoke all on function public.ptp_current_participant_id() from public;
grant execute on function public.ptp_current_participant_id() to authenticated;

revoke all on function public.ptp_mint_attendance_token(text) from public;
grant execute on function public.ptp_mint_attendance_token(text) to authenticated;

revoke all on function public.ptp_get_my_attendance_status(text) from public;
grant execute on function public.ptp_get_my_attendance_status(text) to authenticated;

revoke all on function public.ptp_resolve_attendance_qr(uuid, text, text) from public;
grant execute on function public.ptp_resolve_attendance_qr(uuid, text, text) to authenticated;

revoke all on function public.ptp_mark_attendance(uuid, text, uuid, text, text, text) from public;
grant execute on function public.ptp_mark_attendance(uuid, text, uuid, text, text, text) to authenticated;

revoke all on function public.ptp_manage_attendance_session(text, uuid, text, timestamptz, timestamptz, text) from public;
grant execute on function public.ptp_manage_attendance_session(text, uuid, text, timestamptz, timestamptz, text) to authenticated;

revoke all on function public.ptp_correct_attendance(uuid, text, text, text) from public;
grant execute on function public.ptp_correct_attendance(uuid, text, text, text) to authenticated;

-- 15. Seed default PTP-2026 sessions if none exist
insert into public.ptp_attendance_sessions (event_id, name, opens_at, closes_at, state)
select 'PTP-2026', 'Morning Check-in', '2026-12-16T04:00:00Z', '2026-12-16T07:30:00Z', 'open'
where not exists (
  select 1 from public.ptp_attendance_sessions where event_id = 'PTP-2026' and name = 'Morning Check-in'
);

insert into public.ptp_attendance_sessions (event_id, name, opens_at, closes_at, state)
select 'PTP-2026', 'Afternoon Check-in', '2026-12-16T08:00:00Z', '2026-12-16T11:30:00Z', 'draft'
where not exists (
  select 1 from public.ptp_attendance_sessions where event_id = 'PTP-2026' and name = 'Afternoon Check-in'
);


-- ============================================================================
-- SOURCE: 20261213020000_ptp_certificates_verification.sql
-- ============================================================================

-- Phase 4â€“7: Additive Certificate Automation, Durable Job Queue & Public Verification Schema
-- Event: Prompt to Product (PTP-2026)
-- Non-destructive: preserves all existing tables and attendance tables.

create extension if not exists pgcrypto;

-- 1. Private Storage Buckets
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'ptp-certificate-templates',
  'ptp-certificate-templates',
  false,
  10485760,
  array['image/png', 'image/jpeg', 'application/pdf']
)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'ptp-certificates',
  'ptp-certificates',
  false,
  10485760,
  array['application/pdf']
)
on conflict (id) do nothing;

-- Storage RLS for templates (admin only)
drop policy if exists "ptp_templates_bucket_admin" on storage.objects;
create policy "ptp_templates_bucket_admin" on storage.objects
  for all using (
    bucket_id = 'ptp-certificate-templates' and public.is_admin()
  )
  with check (
    bucket_id = 'ptp-certificate-templates' and public.is_admin()
  );

-- Storage RLS for generated certificates (admin read; participants download via signed URLs)
drop policy if exists "ptp_certs_bucket_admin_select" on storage.objects;
create policy "ptp_certs_bucket_admin_select" on storage.objects
  for select using (
    bucket_id = 'ptp-certificates' and public.is_admin()
  );

-- 2. Certificate Templates (immutable once published)
create table if not exists public.ptp_certificate_templates (
  id uuid primary key default gen_random_uuid(),
  event_id text not null default 'PTP-2026',
  category text not null default 'participation',
  version integer not null,
  name text not null,
  mime_type text not null check (mime_type in ('image/png', 'image/jpeg', 'application/pdf')),
  storage_key text not null,
  page_width numeric not null default 842,
  page_height numeric not null default 595,
  layout_json jsonb not null default '[]'::jsonb,
  checksum text not null default '',
  state text not null default 'draft' check (state in ('draft', 'published', 'archived')),
  created_by uuid references auth.users(id) on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  unique (event_id, category, version)
);

-- 3. Eligibility Rules (versioned)
create table if not exists public.ptp_certificate_rules (
  id uuid primary key default gen_random_uuid(),
  event_id text not null default 'PTP-2026',
  category text not null default 'participation',
  version integer not null,
  template_id uuid not null references public.ptp_certificate_templates(id) on delete restrict,
  rule_json jsonb not null default '{}'::jsonb,
  release_mode text not null default 'manual' check (release_mode in ('manual', 'auto_when_released')),
  is_released boolean not null default false,
  published_by uuid references auth.users(id) on delete set null,
  published_at timestamptz not null default now(),
  unique (event_id, category, version)
);

-- 4. Certificate Entitlements (one per event/participant/category)
create table if not exists public.ptp_certificate_entitlements (
  id uuid primary key default gen_random_uuid(),
  event_id text not null default 'PTP-2026',
  participant_id uuid not null references public.participants(id) on delete restrict,
  category text not null default 'participation',
  eligible boolean not null default false,
  eligibility_reasons jsonb not null default '[]'::jsonb,
  current_revision integer not null default 0,
  current_certificate_id uuid,
  needs_review boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (event_id, participant_id, category)
);

create index if not exists idx_ptp_entitlements_participant
  on public.ptp_certificate_entitlements(event_id, participant_id);

-- 5. Durable Certificate Generation Jobs
create table if not exists public.ptp_certificate_jobs (
  id uuid primary key default gen_random_uuid(),
  event_id text not null default 'PTP-2026',
  entitlement_id uuid not null references public.ptp_certificate_entitlements(id) on delete restrict,
  issuance_revision integer not null,
  rule_version integer not null,
  template_id uuid not null references public.ptp_certificate_templates(id) on delete restrict,
  snapshot_json jsonb not null,
  status text not null default 'queued' check (status in ('queued', 'processing', 'succeeded', 'failed', 'cancelled')),
  attempts integer not null default 0,
  max_attempts integer not null default 5,
  available_at timestamptz not null default now(),
  lease_until timestamptz,
  lease_token uuid,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (entitlement_id, issuance_revision)
);

create index if not exists idx_ptp_jobs_claimable
  on public.ptp_certificate_jobs(status, available_at)
  where status in ('queued', 'processing');

-- 6. Issued & Revoked Certificates
create table if not exists public.ptp_certificates (
  id uuid primary key default gen_random_uuid(),
  event_id text not null default 'PTP-2026',
  entitlement_id uuid not null references public.ptp_certificate_entitlements(id) on delete restrict,
  participant_id uuid not null references public.participants(id) on delete restrict,
  category text not null default 'participation',
  revision integer not null,
  public_id text not null unique,
  snapshot_json jsonb not null,
  template_id uuid not null references public.ptp_certificate_templates(id) on delete restrict,
  storage_key text not null,
  checksum text not null,
  status text not null default 'issued' check (status in ('issued', 'revoked')),
  issued_at timestamptz not null default now(),
  revoked_at timestamptz,
  revoked_by uuid references auth.users(id) on delete set null,
  revocation_reason text,
  superseded_by_certificate_id uuid references public.ptp_certificates(id) on delete set null,
  unique (entitlement_id, revision)
);

create unique index if not exists idx_ptp_certs_one_active_per_entitlement
  on public.ptp_certificates(entitlement_id)
  where status = 'issued';

create index if not exists idx_ptp_certs_participant
  on public.ptp_certificates(participant_id, status);

-- 7. Public Verification Page Settings (branding, labels, ordering)
create table if not exists public.ptp_verification_settings (
  event_id text primary key default 'PTP-2026',
  version integer not null default 1,
  published_config jsonb not null default '{}'::jsonb,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

-- Seed default verification settings for PTP-2026
insert into public.ptp_verification_settings (event_id, version, published_config)
values (
  'PTP-2026',
  1,
  jsonb_build_object(
    'pageTitle', 'Prompt to Product Verification',
    'heading', 'Certificate Verification',
    'subtitle', 'Verify any Prompt to Product certificate using its unique Certificate ID or scanned QR link. No sign-in is required.',
    'issuerName', 'Prompt to Product',
    'accentColor', '#10b981',
    'validBadgeLabel', 'VERIFIED',
    'validMessage', 'This certificate is authentic and was issued for Prompt to Product 2026.',
    'revokedMessage', 'This certificate has been revoked by the event organizers.',
    'notFoundMessage', 'No certificate matches this ID. Check the ID and try again.',
    'footerText', 'Prompt to Product',
    'supportEmail', '',
    'fields', jsonb_build_array(
      jsonb_build_object('key', 'publicId', 'label', 'Certificate ID', 'visible', true, 'order', 1),
      jsonb_build_object('key', 'recipientName', 'label', 'Recipient Name', 'visible', true, 'order', 2),
      jsonb_build_object('key', 'category', 'label', 'Certificate Type', 'visible', true, 'order', 3),
      jsonb_build_object('key', 'teamDisplay', 'label', 'Team Name', 'visible', true, 'order', 4),
      jsonb_build_object('key', 'issueDate', 'label', 'Issue Date', 'visible', true, 'order', 5)
    )
  )
)
on conflict (event_id) do nothing;

-- 8. Enable Row Level Security
alter table public.ptp_certificate_templates enable row level security;
alter table public.ptp_certificate_rules enable row level security;
alter table public.ptp_certificate_entitlements enable row level security;
alter table public.ptp_certificate_jobs enable row level security;
alter table public.ptp_certificates enable row level security;
alter table public.ptp_verification_settings enable row level security;

-- RLS Policies
drop policy if exists "ptp_templates_admin_all" on public.ptp_certificate_templates;
create policy "ptp_templates_admin_all" on public.ptp_certificate_templates
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "ptp_rules_admin_all" on public.ptp_certificate_rules;
create policy "ptp_rules_admin_all" on public.ptp_certificate_rules
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "ptp_jobs_admin_select" on public.ptp_certificate_jobs;
create policy "ptp_jobs_admin_select" on public.ptp_certificate_jobs
  for select using (public.is_admin());

drop policy if exists "ptp_entitlements_select_own_or_admin" on public.ptp_certificate_entitlements;
create policy "ptp_entitlements_select_own_or_admin" on public.ptp_certificate_entitlements
  for select using (
    public.is_admin()
    or exists (
      select 1 from public.participants p
      where p.id = ptp_certificate_entitlements.participant_id
        and p.auth_user_id = auth.uid()
    )
  );

drop policy if exists "ptp_certs_select_own_or_admin" on public.ptp_certificates;
create policy "ptp_certs_select_own_or_admin" on public.ptp_certificates
  for select using (
    public.is_admin()
    or exists (
      select 1 from public.participants p
      where p.id = ptp_certificates.participant_id
        and p.auth_user_id = auth.uid()
    )
  );

drop policy if exists "ptp_verify_settings_public_select" on public.ptp_verification_settings;
create policy "ptp_verify_settings_public_select" on public.ptp_verification_settings
  for select using (true);

-- 9. Helper: Generate URL-safe Public ID (PTP-PART-2026- + 128-bit random)
create or replace function public.ptp_generate_public_id(p_category text default 'participation')
returns text
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_prefix text := case
    when lower(p_category) like '%win%' then 'PTP-WIN-2026-'
    when lower(p_category) like '%run%' then 'PTP-RUN-2026-'
    else 'PTP-PART-2026-'
  end;
  v_rand text := upper(rtrim(translate(encode(gen_random_bytes(16), 'base64'), '+/', 'AB'), '='));
begin
  return v_prefix || substr(v_rand, 1, 22);
end;
$$;

-- 10. RPC: Publish Immutable Certificate Template Version
create or replace function public.ptp_publish_template(
  p_event_id text default 'PTP-2026',
  p_category text default 'participation',
  p_name text default 'Participation Certificate',
  p_mime_type text default 'image/png',
  p_storage_key text default '',
  p_page_width numeric default 842,
  p_page_height numeric default 595,
  p_layout_json jsonb default '[]'::jsonb,
  p_checksum text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_actor_email text;
  v_next_version integer;
  v_template record;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'code', 'UNAUTHENTICATED', 'error', 'Authentication required.');
  end if;
  if not public.is_admin() then
    return jsonb_build_object('ok', false, 'code', 'FORBIDDEN', 'error', 'Admin access required.');
  end if;
  if p_storage_key is null or length(trim(p_storage_key)) = 0 then
    return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'error', 'Template storage key is required.');
  end if;
  if jsonb_typeof(p_layout_json) <> 'array' then
    return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'error', 'Layout must be a JSON array.');
  end if;

  select email into v_actor_email from public.participants where auth_user_id = v_uid limit 1;

  select coalesce(max(version), 0) + 1 into v_next_version
  from public.ptp_certificate_templates
  where event_id = p_event_id and category = p_category;

  update public.ptp_certificate_templates
  set state = 'archived'
  where event_id = p_event_id and category = p_category and state = 'published';

  insert into public.ptp_certificate_templates (
    event_id, category, version, name, mime_type, storage_key, page_width, page_height,
    layout_json, checksum, state, created_by, published_at
  )
  values (
    p_event_id, p_category, v_next_version, trim(p_name), p_mime_type, trim(p_storage_key),
    p_page_width, p_page_height, p_layout_json, coalesce(p_checksum, ''), 'published', v_uid, now()
  )
  returning * into v_template;

  insert into public.ptp_audit_logs (event_id, actor_user_id, actor_email, action, target_type, target_id, metadata)
  values (p_event_id, v_uid, v_actor_email, 'template_published', 'certificate_template', v_template.id::text,
    jsonb_build_object('category', p_category, 'version', v_next_version));

  return jsonb_build_object('ok', true, 'template', row_to_json(v_template));
end;
$$;

-- 11. RPC: Publish Rules, Evaluate Eligibility & Enqueue Eligible Jobs (300+ batch safe)
create or replace function public.ptp_publish_rules_and_release(
  p_event_id text default 'PTP-2026',
  p_category text default 'participation',
  p_template_id uuid default null,
  p_rule_json jsonb default '{}'::jsonb,
  p_is_released boolean default false,
  p_enqueue_now boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_actor_email text;
  v_next_version integer;
  v_rule record;
  v_req_sessions jsonb := coalesce(p_rule_json->'requiredSessionIds', '[]'::jsonb);
  v_req_team boolean := coalesce((p_rule_json->>'requireTeamFormed')::boolean, false);
  v_req_sub boolean := coalesce((p_rule_json->>'requireSubmission')::boolean, true);
  v_req_github boolean := coalesce((p_rule_json->>'requireGithubUrl')::boolean, true);
  v_req_session_count integer := jsonb_array_length(v_req_sessions);
  v_p record;
  v_attended_count integer;
  v_team record;
  v_sub record;
  v_reasons jsonb;
  v_eligible boolean;
  v_entitlement record;
  v_has_active_cert boolean;
  v_has_open_job boolean;
  v_enqueued_count integer := 0;
  v_eligible_count integer := 0;
  v_public_id text;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'code', 'UNAUTHENTICATED', 'error', 'Authentication required.');
  end if;
  if not public.is_admin() then
    return jsonb_build_object('ok', false, 'code', 'FORBIDDEN', 'error', 'Admin access required.');
  end if;
  if p_template_id is null then
    return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'error', 'Published template ID is required.');
  end if;

  select email into v_actor_email from public.participants where auth_user_id = v_uid limit 1;

  select coalesce(max(version), 0) + 1 into v_next_version
  from public.ptp_certificate_rules
  where event_id = p_event_id and category = p_category;

  insert into public.ptp_certificate_rules (
    event_id, category, version, template_id, rule_json, release_mode, is_released, published_by
  )
  values (
    p_event_id, p_category, v_next_version, p_template_id, p_rule_json,
    case when p_is_released then 'auto_when_released' else 'manual' end,
    p_is_released, v_uid
  )
  returning * into v_rule;

  for v_p in
    select id, name, roll_no, email, id_card_status
    from public.participants
    where role = 'participant'
  loop
    v_reasons := '[]'::jsonb;

    if v_p.id_card_status = 'revoked' then
      v_reasons := v_reasons || jsonb_build_array('Registration revoked');
    end if;

    if v_req_session_count > 0 then
      select count(distinct r.session_id) into v_attended_count
      from public.ptp_attendance_records r
      where r.participant_id = v_p.id
        and r.event_id = p_event_id
        and r.state = 'present'
        and r.session_id in (
          select (val#>>'{}')::uuid from jsonb_array_elements(v_req_sessions) val
        );

      if v_attended_count < v_req_session_count then
        v_reasons := v_reasons || jsonb_build_array(
          format('Attendance %s/%s required sessions', v_attended_count, v_req_session_count)
        );
      end if;
    end if;

    select t.id, t.name, t.code, t.is_formed into v_team
    from public.team_members tm
    join public.teams t on t.id = tm.team_id
    where tm.participant_id = v_p.id
    limit 1;

    if v_req_team and (v_team.id is null or not v_team.is_formed) then
      v_reasons := v_reasons || jsonb_build_array('Formed team required');
    end if;

    if v_req_sub or v_req_github then
      if v_team.id is null then
        v_reasons := v_reasons || jsonb_build_array('Team submission required');
      else
        select * into v_sub from public.submissions where team_id = v_team.id limit 1;
        if not found then
          v_reasons := v_reasons || jsonb_build_array('Project submission missing');
        elsif v_req_github and length(trim(coalesce(v_sub.github_url, ''))) = 0 then
          v_reasons := v_reasons || jsonb_build_array('GitHub URL missing in submission');
        end if;
      end if;
    end if;

    v_eligible := (jsonb_array_length(v_reasons) = 0);
    if v_eligible then
      v_eligible_count := v_eligible_count + 1;
    end if;

    insert into public.ptp_certificate_entitlements (
      event_id, participant_id, category, eligible, eligibility_reasons, updated_at
    )
    values (
      p_event_id, v_p.id, p_category, v_eligible, v_reasons, now()
    )
    on conflict (event_id, participant_id, category) do update
      set eligible = excluded.eligible,
          eligibility_reasons = excluded.eligibility_reasons,
          updated_at = now()
    returning * into v_entitlement;

    if p_enqueue_now and p_is_released and v_eligible then
      select exists (
        select 1 from public.ptp_certificates c
        where c.entitlement_id = v_entitlement.id and c.status = 'issued'
      ) into v_has_active_cert;

      select exists (
        select 1 from public.ptp_certificate_jobs j
        where j.entitlement_id = v_entitlement.id and j.status in ('queued', 'processing')
      ) into v_has_open_job;

      if not v_has_active_cert and not v_has_open_job then
        update public.ptp_certificate_entitlements
        set current_revision = current_revision + 1,
            updated_at = now()
        where id = v_entitlement.id
        returning * into v_entitlement;

        v_public_id := public.ptp_generate_public_id(p_category);

        insert into public.ptp_certificate_jobs (
          event_id, entitlement_id, issuance_revision, rule_version, template_id, snapshot_json
        )
        values (
          p_event_id,
          v_entitlement.id,
          v_entitlement.current_revision,
          v_rule.version,
          p_template_id,
          jsonb_build_object(
            'publicId', v_public_id,
            'participantId', v_p.id,
            'recipientName', v_p.name,
            'rollNo', v_p.roll_no,
            'category', initcap(replace(p_category, '_', ' ')),
            'eventName', 'Prompt to Product',
            'teamName', v_team.name,
            'teamCode', v_team.code,
            'teamDisplay', coalesce(v_team.name, 'Individual'),
            'issueDate', to_char(now() at time zone 'Asia/Kolkata', 'Mon DD, YYYY')
          )
        );

        v_enqueued_count := v_enqueued_count + 1;
      end if;
    end if;
  end loop;

  insert into public.ptp_audit_logs (event_id, actor_user_id, actor_email, action, target_type, target_id, metadata)
  values (p_event_id, v_uid, v_actor_email, 'rules_published', 'certificate_rule', v_rule.id::text,
    jsonb_build_object('category', p_category, 'version', v_rule.version, 'released', p_is_released,
      'eligibleCount', v_eligible_count, 'enqueuedCount', v_enqueued_count));

  return jsonb_build_object(
    'ok', true,
    'rule', row_to_json(v_rule),
    'eligibleCount', v_eligible_count,
    'enqueuedCount', v_enqueued_count
  );
end;
$$;

-- 12. Worker RPC: Claim Due Jobs with FOR UPDATE SKIP LOCKED + Lease Fencing
create or replace function public.ptp_claim_certificate_jobs(
  p_limit integer default 10,
  p_lease_seconds integer default 60
)
returns setof public.ptp_certificate_jobs
language plpgsql
security definer
set search_path = public
as $$
declare
  v_lease_token uuid := gen_random_uuid();
  v_lease_until timestamptz := now() + make_interval(secs => p_lease_seconds);
begin
  return query
  with due as (
    select id
    from public.ptp_certificate_jobs
    where (
        (status = 'queued' and available_at <= now())
        or (status = 'processing' and lease_until < now())
      )
      and attempts < max_attempts
    order by created_at asc
    limit greatest(1, least(p_limit, 50))
    for update skip locked
  )
  update public.ptp_certificate_jobs j
  set status = 'processing',
      attempts = j.attempts + 1,
      lease_token = v_lease_token,
      lease_until = v_lease_until,
      updated_at = now()
  from due
  where j.id = due.id
  returning j.*;
end;
$$;

-- 13. Worker RPC: Finalize Certificate Job Atomically (fenced by lease_token)
create or replace function public.ptp_finalize_certificate_job(
  p_job_id uuid,
  p_lease_token uuid,
  p_storage_key text,
  p_checksum text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_job record;
  v_entitlement record;
  v_cert record;
  v_public_id text;
begin
  select * into v_job
  from public.ptp_certificate_jobs
  where id = p_job_id
  for update;

  if not found or v_job.status <> 'processing' or v_job.lease_token <> p_lease_token then
    return jsonb_build_object('ok', false, 'code', 'CONFLICT', 'error', 'Lease lost or job not processing.');
  end if;

  select * into v_entitlement
  from public.ptp_certificate_entitlements
  where id = v_job.entitlement_id
  for update;

  if not v_entitlement.eligible then
    update public.ptp_certificate_jobs
    set status = 'cancelled', last_error = 'Eligibility changed before finalization', updated_at = now()
    where id = v_job.id;
    return jsonb_build_object('ok', false, 'code', 'CONFLICT', 'error', 'Participant no longer eligible.');
  end if;

  v_public_id := coalesce(v_job.snapshot_json->>'publicId', public.ptp_generate_public_id(v_entitlement.category));

  insert into public.ptp_certificates (
    event_id, entitlement_id, participant_id, category, revision, public_id,
    snapshot_json, template_id, storage_key, checksum, status
  )
  values (
    v_job.event_id, v_entitlement.id, v_entitlement.participant_id, v_entitlement.category,
    v_job.issuance_revision, v_public_id, v_job.snapshot_json, v_job.template_id,
    p_storage_key, p_checksum, 'issued'
  )
  returning * into v_cert;

  update public.ptp_certificate_entitlements
  set current_certificate_id = v_cert.id,
      needs_review = false,
      updated_at = now()
  where id = v_entitlement.id;

  update public.ptp_certificate_jobs
  set status = 'succeeded',
      lease_until = null,
      last_error = null,
      updated_at = now()
  where id = v_job.id;

  return jsonb_build_object('ok', true, 'certificateId', v_cert.id, 'publicId', v_cert.public_id);
end;
$$;

-- 14. Worker RPC: Fail / Schedule Exponential Backoff Retry
create or replace function public.ptp_fail_certificate_job(
  p_job_id uuid,
  p_lease_token uuid,
  p_error text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_job record;
  v_backoff_sec integer;
begin
  select * into v_job
  from public.ptp_certificate_jobs
  where id = p_job_id
  for update;

  if not found or v_job.lease_token <> p_lease_token then
    return jsonb_build_object('ok', false, 'code', 'CONFLICT', 'error', 'Lease mismatch.');
  end if;

  if v_job.attempts >= v_job.max_attempts then
    update public.ptp_certificate_jobs
    set status = 'failed', last_error = left(p_error, 500), lease_until = null, updated_at = now()
    where id = v_job.id;
  else
    v_backoff_sec := (power(2, v_job.attempts)::integer * 10) + floor(random() * 10)::integer;
    update public.ptp_certificate_jobs
    set status = 'queued',
        available_at = now() + make_interval(secs => v_backoff_sec),
        last_error = left(p_error, 500),
        lease_until = null,
        updated_at = now()
    where id = v_job.id;
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

-- 15. Admin RPC: Retry Failed Job
create or replace function public.ptp_retry_certificate_job(p_job_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_job record;
begin
  if v_uid is null or not public.is_admin() then
    return jsonb_build_object('ok', false, 'code', 'FORBIDDEN', 'error', 'Admin access required.');
  end if;

  update public.ptp_certificate_jobs
  set status = 'queued',
      attempts = 0,
      available_at = now(),
      lease_until = null,
      lease_token = null,
      last_error = null,
      updated_at = now()
  where id = p_job_id and status in ('failed', 'cancelled')
  returning * into v_job;

  if not found then
    return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'error', 'Job not found or not retryable.');
  end if;

  insert into public.ptp_audit_logs (event_id, actor_user_id, action, target_type, target_id, metadata)
  values (v_job.event_id, v_uid, 'certificate_job_retried', 'certificate_job', v_job.id::text, '{}'::jsonb);

  return jsonb_build_object('ok', true);
end;
$$;

-- 16. Admin RPC: Revoke or Audited Reissue
create or replace function public.ptp_revoke_or_reissue_certificate(
  p_certificate_id uuid,
  p_action text,
  p_reason text,
  p_event_id text default 'PTP-2026'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_actor_email text;
  v_cert record;
  v_entitlement record;
  v_rule record;
  v_new_public_id text;
  v_job_id uuid;
begin
  if v_uid is null or not public.is_admin() then
    return jsonb_build_object('ok', false, 'code', 'FORBIDDEN', 'error', 'Admin access required.');
  end if;
  if p_action not in ('revoke', 'reissue') then
    return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'error', 'Invalid action.');
  end if;
  if p_reason is null or length(trim(p_reason)) < 3 then
    return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'error', 'Reason is mandatory.');
  end if;

  select email into v_actor_email from public.participants where auth_user_id = v_uid limit 1;

  select * into v_cert
  from public.ptp_certificates
  where id = p_certificate_id and event_id = p_event_id
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'error', 'Certificate not found.');
  end if;

  if v_cert.status = 'issued' then
    update public.ptp_certificates
    set status = 'revoked',
        revoked_at = now(),
        revoked_by = v_uid,
        revocation_reason = trim(p_reason)
    where id = v_cert.id;
  end if;

  insert into public.ptp_audit_logs (event_id, actor_user_id, actor_email, action, target_type, target_id, metadata)
  values (p_event_id, v_uid, v_actor_email, 'certificate_' || p_action, 'certificate', v_cert.id::text,
    jsonb_build_object('publicId', v_cert.public_id, 'reason', trim(p_reason)));

  if p_action = 'revoke' then
    return jsonb_build_object('ok', true, 'status', 'revoked');
  end if;

  -- Reissue: enqueue new revision with new public_id
  select * into v_entitlement
  from public.ptp_certificate_entitlements
  where id = v_cert.entitlement_id
  for update;

  select * into v_rule
  from public.ptp_certificate_rules
  where event_id = p_event_id and category = v_entitlement.category
  order by version desc
  limit 1;

  update public.ptp_certificate_entitlements
  set current_revision = current_revision + 1,
      updated_at = now()
  where id = v_entitlement.id
  returning * into v_entitlement;

  v_new_public_id := public.ptp_generate_public_id(v_entitlement.category);

  insert into public.ptp_certificate_jobs (
    event_id, entitlement_id, issuance_revision, rule_version, template_id, snapshot_json
  )
  values (
    p_event_id,
    v_entitlement.id,
    v_entitlement.current_revision,
    coalesce(v_rule.version, 1),
    coalesce(v_rule.template_id, v_cert.template_id),
    jsonb_set(v_cert.snapshot_json, '{publicId}', to_jsonb(v_new_public_id))
  )
  returning id into v_job_id;

  return jsonb_build_object('ok', true, 'status', 'reissue_queued', 'jobId', v_job_id, 'newPublicId', v_new_public_id);
end;
$$;

-- 17. Participant RPC: My Certificates & Eligibility
create or replace function public.ptp_get_my_certificates(p_event_id text default 'PTP-2026')
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_participant_id uuid;
  v_items jsonb;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'code', 'UNAUTHENTICATED', 'error', 'Authentication required.');
  end if;

  select id into v_participant_id
  from public.participants
  where auth_user_id = v_uid
  limit 1;

  if v_participant_id is null then
    return jsonb_build_object('ok', false, 'code', 'NOT_REGISTERED', 'error', 'Participant registration not found.');
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'entitlementId', e.id,
        'category', e.category,
        'eligible', e.eligible,
        'eligibilityReasons', e.eligibility_reasons,
        'latestJob', (
          select jsonb_build_object('id', j.id, 'status', j.status, 'attempts', j.attempts, 'lastError', j.last_error)
          from public.ptp_certificate_jobs j
          where j.entitlement_id = e.id
          order by j.issuance_revision desc
          limit 1
        ),
        'certificate', (
          select jsonb_build_object(
            'id', c.id,
            'publicId', c.public_id,
            'status', c.status,
            'issuedAt', c.issued_at,
            'revokedAt', c.revoked_at,
            'revocationReason', c.revocation_reason,
            'storageKey', c.storage_key,
            'snapshot', c.snapshot_json
          )
          from public.ptp_certificates c
          where c.entitlement_id = e.id
          order by c.revision desc
          limit 1
        )
      )
    ),
    '[]'::jsonb
  )
  into v_items
  from public.ptp_certificate_entitlements e
  where e.event_id = p_event_id and e.participant_id = v_participant_id;

  return jsonb_build_object('ok', true, 'items', v_items);
end;
$$;

-- 18. Public RPC: Verify Credential (No auth required, allowlisted fields only)
create or replace function public.ptp_verify_credential(p_public_id text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_clean_id text := upper(trim(coalesce(p_public_id, '')));
  v_cert record;
  v_settings jsonb;
begin
  if length(v_clean_id) < 8 or length(v_clean_id) > 80 then
    return jsonb_build_object('ok', true, 'status', 'not_found');
  end if;

  select * into v_cert
  from public.ptp_certificates
  where upper(public_id) = v_clean_id
  limit 1;

  select published_config into v_settings
  from public.ptp_verification_settings
  where event_id = coalesce(v_cert.event_id, 'PTP-2026')
  limit 1;

  if not found or v_cert.id is null then
    return jsonb_build_object(
      'ok', true,
      'status', 'not_found',
      'branding', coalesce(v_settings, '{}'::jsonb)
    );
  end if;

  return jsonb_build_object(
    'ok', true,
    'status', case when v_cert.status = 'issued' then 'valid' else 'revoked' end,
    'publicId', v_cert.public_id,
    'revokedAt', v_cert.revoked_at,
    'revocationReason', v_cert.revocation_reason,
    'publicFields', jsonb_build_object(
      'publicId', v_cert.public_id,
      'recipientName', v_cert.snapshot_json->>'recipientName',
      'category', v_cert.snapshot_json->>'category',
      'eventName', v_cert.snapshot_json->>'eventName',
      'teamDisplay', v_cert.snapshot_json->>'teamDisplay',
      'issueDate', v_cert.snapshot_json->>'issueDate'
    ),
    'branding', coalesce(v_settings, '{}'::jsonb)
  );
end;
$$;

-- 19. Admin RPC: Publish Verification Settings (optimistic version lock)
create or replace function public.ptp_publish_verification_settings(
  p_event_id text default 'PTP-2026',
  p_expected_version integer default 1,
  p_config jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_actor_email text;
  v_updated record;
begin
  if v_uid is null or not public.is_admin() then
    return jsonb_build_object('ok', false, 'code', 'FORBIDDEN', 'error', 'Admin access required.');
  end if;

  select email into v_actor_email from public.participants where auth_user_id = v_uid limit 1;

  update public.ptp_verification_settings
  set version = version + 1,
      published_config = p_config,
      updated_by = v_uid,
      updated_at = now()
  where event_id = p_event_id and version = p_expected_version
  returning * into v_updated;

  if not found then
    return jsonb_build_object('ok', false, 'code', 'CONFLICT', 'error', 'Settings were modified by another admin. Reload and retry.');
  end if;

  insert into public.ptp_audit_logs (event_id, actor_user_id, actor_email, action, target_type, target_id, metadata)
  values (p_event_id, v_uid, v_actor_email, 'verification_settings_published', 'verification_settings', p_event_id,
    jsonb_build_object('version', v_updated.version));

  return jsonb_build_object('ok', true, 'settings', row_to_json(v_updated));
end;
$$;

-- 20. Explicit Grants
revoke all on function public.ptp_generate_public_id(text) from public;
revoke all on function public.ptp_claim_certificate_jobs(integer, integer) from public;
revoke all on function public.ptp_finalize_certificate_job(uuid, uuid, text, text) from public;
revoke all on function public.ptp_fail_certificate_job(uuid, uuid, text) from public;

grant execute on function public.ptp_claim_certificate_jobs(integer, integer) to service_role;
grant execute on function public.ptp_finalize_certificate_job(uuid, uuid, text, text) to service_role;
grant execute on function public.ptp_fail_certificate_job(uuid, uuid, text) to service_role;

revoke all on function public.ptp_publish_template(text, text, text, text, text, numeric, numeric, jsonb, text) from public;
grant execute on function public.ptp_publish_template(text, text, text, text, text, numeric, numeric, jsonb, text) to authenticated;

revoke all on function public.ptp_publish_rules_and_release(text, text, uuid, jsonb, boolean, boolean) from public;
grant execute on function public.ptp_publish_rules_and_release(text, text, uuid, jsonb, boolean, boolean) to authenticated;

revoke all on function public.ptp_retry_certificate_job(uuid) from public;
grant execute on function public.ptp_retry_certificate_job(uuid) to authenticated;

revoke all on function public.ptp_revoke_or_reissue_certificate(uuid, text, text, text) from public;
grant execute on function public.ptp_revoke_or_reissue_certificate(uuid, text, text, text) to authenticated;

revoke all on function public.ptp_get_my_certificates(text) from public;
grant execute on function public.ptp_get_my_certificates(text) to authenticated;

revoke all on function public.ptp_verify_credential(text) from public;
grant execute on function public.ptp_verify_credential(text) to anon, authenticated;

revoke all on function public.ptp_publish_verification_settings(text, integer, jsonb) from public;
grant execute on function public.ptp_publish_verification_settings(text, integer, jsonb) to authenticated;


-- ============================================================================
-- SOURCE: 20261213030000_ptp_reconciliation.sql
-- ============================================================================

-- Phase 5/6 Completion: Periodic Eligibility Reconciliation & Revocation Review Flagging
-- Additive migration: safe to run after 20261213020000_ptp_certificates_verification.sql

create or replace function public.ptp_reconcile_certificate_jobs(
  p_event_id text default 'PTP-2026'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rule record;
  v_req_sessions jsonb;
  v_req_session_count integer;
  v_req_team boolean;
  v_req_sub boolean;
  v_req_github boolean;
  v_p record;
  v_attended_count integer;
  v_team record;
  v_sub record;
  v_reasons jsonb;
  v_eligible boolean;
  v_entitlement record;
  v_has_active_cert boolean;
  v_has_open_job boolean;
  v_enqueued integer := 0;
  v_flagged integer := 0;
  v_public_id text;
begin
  -- Reconcile latest released rule per category for this event
  for v_rule in
    select distinct on (category) *
    from public.ptp_certificate_rules
    where event_id = p_event_id
      and is_released = true
    order by category, version desc
  loop
    v_req_sessions := coalesce(v_rule.rule_json->'requiredSessionIds', '[]'::jsonb);
    v_req_session_count := jsonb_array_length(v_req_sessions);
    v_req_team := coalesce((v_rule.rule_json->>'requireTeamFormed')::boolean, false);
    v_req_sub := coalesce((v_rule.rule_json->>'requireSubmission')::boolean, true);
    v_req_github := coalesce((v_rule.rule_json->>'requireGithubUrl')::boolean, true);

    for v_p in
      select id, name, roll_no, id_card_status
      from public.participants
      where role = 'participant'
    loop
      v_reasons := '[]'::jsonb;

      if v_p.id_card_status = 'revoked' then
        v_reasons := v_reasons || jsonb_build_array('Registration revoked');
      end if;

      if v_req_session_count > 0 then
        select count(distinct r.session_id) into v_attended_count
        from public.ptp_attendance_records r
        where r.participant_id = v_p.id
          and r.event_id = p_event_id
          and r.state = 'present'
          and r.session_id in (
            select (val#>>'{}')::uuid from jsonb_array_elements(v_req_sessions) val
          );

        if v_attended_count < v_req_session_count then
          v_reasons := v_reasons || jsonb_build_array(
            format('Attendance %s/%s required sessions', v_attended_count, v_req_session_count)
          );
        end if;
      end if;

      select t.id, t.name, t.code, t.is_formed into v_team
      from public.team_members tm
      join public.teams t on t.id = tm.team_id
      where tm.participant_id = v_p.id
      limit 1;

      if v_req_team and (v_team.id is null or not v_team.is_formed) then
        v_reasons := v_reasons || jsonb_build_array('Formed team required');
      end if;

      if v_req_sub or v_req_github then
        if v_team.id is null then
          v_reasons := v_reasons || jsonb_build_array('Team submission required');
        else
          select * into v_sub from public.submissions where team_id = v_team.id limit 1;
          if not found then
            v_reasons := v_reasons || jsonb_build_array('Project submission missing');
          elsif v_req_github and length(trim(coalesce(v_sub.github_url, ''))) = 0 then
            v_reasons := v_reasons || jsonb_build_array('GitHub URL missing in submission');
          end if;
        end if;
      end if;

      v_eligible := (jsonb_array_length(v_reasons) = 0);

      insert into public.ptp_certificate_entitlements (
        event_id, participant_id, category, eligible, eligibility_reasons, updated_at
      )
      values (
        p_event_id, v_p.id, v_rule.category, v_eligible, v_reasons, now()
      )
      on conflict (event_id, participant_id, category) do update
        set eligible = excluded.eligible,
            eligibility_reasons = excluded.eligibility_reasons,
            updated_at = now()
      returning * into v_entitlement;

      select exists (
        select 1 from public.ptp_certificates c
        where c.entitlement_id = v_entitlement.id and c.status = 'issued'
      ) into v_has_active_cert;

      if v_has_active_cert and not v_eligible and not v_entitlement.needs_review then
        update public.ptp_certificate_entitlements
        set needs_review = true, updated_at = now()
        where id = v_entitlement.id;
        v_flagged := v_flagged + 1;
      end if;

      if v_eligible and not v_has_active_cert then
        select exists (
          select 1 from public.ptp_certificate_jobs j
          where j.entitlement_id = v_entitlement.id and j.status in ('queued', 'processing')
        ) into v_has_open_job;

        if not v_has_open_job then
          update public.ptp_certificate_entitlements
          set current_revision = current_revision + 1, updated_at = now()
          where id = v_entitlement.id
          returning * into v_entitlement;

          v_public_id := public.ptp_generate_public_id(v_rule.category);

          insert into public.ptp_certificate_jobs (
            event_id, entitlement_id, issuance_revision, rule_version, template_id, snapshot_json
          )
          values (
            p_event_id,
            v_entitlement.id,
            v_entitlement.current_revision,
            v_rule.version,
            v_rule.template_id,
            jsonb_build_object(
              'publicId', v_public_id,
              'participantId', v_p.id,
              'recipientName', v_p.name,
              'rollNo', v_p.roll_no,
              'category', initcap(replace(v_rule.category, '_', ' ')),
              'eventName', 'Prompt to Product',
              'teamName', v_team.name,
              'teamCode', v_team.code,
              'teamDisplay', coalesce(v_team.name, 'Individual'),
              'issueDate', to_char(now() at time zone 'Asia/Kolkata', 'Mon DD, YYYY')
            )
          )
          on conflict (entitlement_id, issuance_revision) do nothing;

          v_enqueued := v_enqueued + 1;
        end if;
      end if;
    end loop;
  end loop;

  return jsonb_build_object('ok', true, 'enqueuedCount', v_enqueued, 'flaggedForReview', v_flagged);
end;
$$;

revoke all on function public.ptp_reconcile_certificate_jobs(text) from public;
grant execute on function public.ptp_reconcile_certificate_jobs(text) to service_role, authenticated;


-- ============================================================================
-- SOURCE: 20261213040000_ptp_team_entry_checkin.sql
-- ============================================================================

-- Team Entry QR Check-in (Primary Check-in marks team entered)
-- Additive migration: safe to run after 20261213010000_ptp_attendance.sql

create or replace function public.ptp_resolve_team_qr(
  p_session_id uuid,
  p_team_code text,
  p_event_id text default 'PTP-2026'
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_session record;
  v_team record;
  v_total integer;
  v_already integer;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'code', 'UNAUTHENTICATED', 'error', 'Authentication required.');
  end if;
  if not public.is_admin() then
    return jsonb_build_object('ok', false, 'code', 'FORBIDDEN', 'error', 'Admin access required.');
  end if;

  select * into v_session
  from public.ptp_attendance_sessions
  where id = p_session_id and event_id = p_event_id;

  if not found or v_session.state <> 'open' or now() < v_session.opens_at or now() > v_session.closes_at then
    return jsonb_build_object('ok', false, 'code', 'SESSION_CLOSED', 'error', 'Selected attendance session is not currently open.');
  end if;

  select * into v_team
  from public.teams
  where upper(code) = upper(trim(coalesce(p_team_code, '')))
  limit 1;

  if not found then
    return jsonb_build_object('ok', false, 'code', 'INVALID_QR', 'error', 'Team code not found.');
  end if;

  select count(*) into v_total
  from public.team_members
  where team_id = v_team.id;

  select count(*) into v_already
  from public.team_members tm
  join public.ptp_attendance_records r
    on r.participant_id = tm.participant_id
   and r.session_id = p_session_id
   and r.state = 'present'
  where tm.team_id = v_team.id;

  return jsonb_build_object(
    'ok', true,
    'teamId', v_team.id,
    'teamName', v_team.name,
    'teamCode', v_team.code,
    'totalMembers', v_total,
    'alreadyEnteredCount', v_already,
    'allEntered', (v_total > 0 and v_already >= v_total)
  );
end;
$$;

create or replace function public.ptp_mark_team_entry_by_qr(
  p_session_id uuid,
  p_team_code text,
  p_event_id text default 'PTP-2026'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_actor_email text;
  v_session record;
  v_team record;
  v_member record;
  v_inserted_id uuid;
  v_marked_count integer := 0;
  v_already_count integer := 0;
  v_total integer := 0;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'code', 'UNAUTHENTICATED', 'error', 'Authentication required.');
  end if;
  if not public.is_admin() then
    return jsonb_build_object('ok', false, 'code', 'FORBIDDEN', 'error', 'Admin access required.');
  end if;

  select email into v_actor_email from public.participants where auth_user_id = v_uid limit 1;

  select * into v_session
  from public.ptp_attendance_sessions
  where id = p_session_id and event_id = p_event_id
  for update;

  if not found or v_session.state <> 'open' or now() < v_session.opens_at or now() > v_session.closes_at then
    return jsonb_build_object('ok', false, 'code', 'SESSION_CLOSED', 'error', 'Attendance session is closed.');
  end if;

  select * into v_team
  from public.teams
  where upper(code) = upper(trim(coalesce(p_team_code, '')))
  limit 1;

  if not found then
    return jsonb_build_object('ok', false, 'code', 'INVALID_QR', 'error', 'Team code not found.');
  end if;

  for v_member in
    select p.id, p.id_card_status
    from public.team_members tm
    join public.participants p on p.id = tm.participant_id
    where tm.team_id = v_team.id
  loop
    v_total := v_total + 1;
    if v_member.id_card_status = 'revoked' then
      continue;
    end if;

    insert into public.ptp_attendance_records (
      event_id, session_id, participant_id, marked_by, marked_by_email, source, state, correction_reason
    )
    values (
      p_event_id, p_session_id, v_member.id, v_uid, coalesce(v_actor_email, ''), 'qr', 'present', 'Team Entry QR'
    )
    on conflict (session_id, participant_id) do nothing
    returning id into v_inserted_id;

    if v_inserted_id is not null then
      v_marked_count := v_marked_count + 1;
    else
      v_already_count := v_already_count + 1;
    end if;
  end loop;

  insert into public.ptp_audit_logs (event_id, actor_user_id, actor_email, action, target_type, target_id, metadata)
  values (p_event_id, v_uid, v_actor_email, 'team_entry_marked', 'team', v_team.id::text,
    jsonb_build_object('session_id', p_session_id, 'team_code', v_team.code, 'marked', v_marked_count, 'already', v_already_count));

  return jsonb_build_object(
    'ok', true,
    'teamName', v_team.name,
    'teamCode', v_team.code,
    'markedCount', v_marked_count,
    'alreadyMarkedCount', v_already_count,
    'totalMembers', v_total
  );
end;
$$;

revoke all on function public.ptp_resolve_team_qr(uuid, text, text) from public;
grant execute on function public.ptp_resolve_team_qr(uuid, text, text) to authenticated;

revoke all on function public.ptp_mark_team_entry_by_qr(uuid, text, text) from public;
grant execute on function public.ptp_mark_team_entry_by_qr(uuid, text, text) to authenticated;


-- ============================================================================
-- SOURCE: 20261213050000_ptp_table_grants.sql
-- ============================================================================

-- Explicit table & schema grants for Supabase roles (RLS remains enforced on all tables)
grant usage on schema public to anon, authenticated, service_role;

grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

grant select on
  public.ptp_attendance_sessions,
  public.ptp_attendance_records,
  public.ptp_audit_logs,
  public.ptp_certificate_templates,
  public.ptp_certificate_rules,
  public.ptp_certificate_entitlements,
  public.ptp_certificate_jobs,
  public.ptp_certificates,
  public.ptp_verification_settings
to authenticated;

grant select on public.ptp_verification_settings to anon;

-- Fix UTF-8 middle-dot if SQL was pasted with legacy encoding
update public.ptp_verification_settings
set published_config = jsonb_set(
  published_config,
  '{issuerName}',
  to_jsonb('Prompt to Product'::text)
)
where event_id = 'PTP-2026';


-- ============================================================================
-- SOURCE: 20261213060000_ptp_base_table_grants.sql
-- ============================================================================

-- Least-privilege table grants for base hackathon tables (RLS remains enforced)
grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update, delete on
  public.participants,
  public.teams,
  public.team_members,
  public.submissions,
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


-- ============================================================================
-- SOURCE: 20261213070000_ptp_short_id_and_team_label.sql
-- ============================================================================

-- Shorten Certificate Public ID to 8 unambiguous chars (e.g. PTP-PART-2026-8K4M9P2X)
-- and set Team field label to "Team Name" (name only, without team number/code).

create or replace function public.ptp_generate_public_id(p_category text default 'participation')
returns text
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_prefix text := case
    when lower(p_category) like '%win%' then 'PTP-WIN-2026-'
    when lower(p_category) like '%run%' then 'PTP-RUN-2026-'
    else 'PTP-PART-2026-'
  end;
  v_alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_bytes bytea := gen_random_bytes(8);
  v_code text := '';
  i integer;
begin
  for i in 0..7 loop
    v_code := v_code || substr(v_alphabet, (get_byte(v_bytes, i) % 32) + 1, 1);
  end loop;
  return v_prefix || v_code;
end;
$$;

-- Update verification settings label from "Team Number & Name" to "Team Name"
update public.ptp_verification_settings
set published_config = jsonb_set(
  published_config,
  '{fields}',
  (
    select jsonb_agg(
      case
        when f->>'key' = 'teamDisplay' then jsonb_set(f, '{label}', '"Team Name"'::jsonb)
        else f
      end
    )
    from jsonb_array_elements(published_config->'fields') f
  )
)
where event_id = 'PTP-2026';

-- Return teamName (without code) in ptp_verify_credential when available
create or replace function public.ptp_verify_credential(p_public_id text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_clean_id text := upper(trim(coalesce(p_public_id, '')));
  v_cert record;
  v_settings jsonb;
begin
  if length(v_clean_id) < 8 or length(v_clean_id) > 80 then
    return jsonb_build_object('ok', true, 'status', 'not_found');
  end if;

  select * into v_cert
  from public.ptp_certificates
  where upper(public_id) = v_clean_id
  limit 1;

  select published_config into v_settings
  from public.ptp_verification_settings
  where event_id = coalesce(v_cert.event_id, 'PTP-2026')
  limit 1;

  if not found or v_cert.id is null then
    return jsonb_build_object(
      'ok', true,
      'status', 'not_found',
      'branding', coalesce(v_settings, '{}'::jsonb)
    );
  end if;

  return jsonb_build_object(
    'ok', true,
    'status', case when v_cert.status = 'issued' then 'valid' else 'revoked' end,
    'publicId', v_cert.public_id,
    'revokedAt', v_cert.revoked_at,
    'revocationReason', v_cert.revocation_reason,
    'publicFields', jsonb_build_object(
      'publicId', v_cert.public_id,
      'recipientName', v_cert.snapshot_json->>'recipientName',
      'category', v_cert.snapshot_json->>'category',
      'eventName', v_cert.snapshot_json->>'eventName',
      'teamDisplay', coalesce(nullif(v_cert.snapshot_json->>'teamName', ''), v_cert.snapshot_json->>'teamDisplay'),
      'issueDate', v_cert.snapshot_json->>'issueDate'
    ),
    'branding', coalesce(v_settings, '{}'::jsonb)
  );
end;
$$;


-- ============================================================================
-- SOURCE: 20261213130500_ptp_verify_team_and_checkin_session.sql
-- ============================================================================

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


-- ============================================================================
-- SOURCE: 20261213131500_ptp_permanent_participant_qr.sql
-- ============================================================================

-- Permanent (non-expiring) QR tokens + Team Leader minting QR for every team participant

-- 1. Update ptp_mint_attendance_token to issue non-expiring (365 days) tokens
create or replace function public.ptp_mint_attendance_token(
  p_event_id text default 'PTP-2026'
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_uid uuid := auth.uid();
  v_participant record;
  v_recent_count integer;
  v_raw_token text;
  v_token_hash text;
  v_expires_at timestamptz := now() + interval '365 days';
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'code', 'UNAUTHENTICATED', 'error', 'Authentication required.');
  end if;

  select id, name, roll_no, id_card_status
  into v_participant
  from public.participants
  where auth_user_id = v_uid
  limit 1;

  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_REGISTERED', 'error', 'Participant registration not found.');
  end if;

  if v_participant.id_card_status = 'revoked' then
    return jsonb_build_object('ok', false, 'code', 'FORBIDDEN', 'error', 'Participant pass is revoked.');
  end if;

  select count(*) into v_recent_count
  from public.ptp_attendance_tokens
  where participant_id = v_participant.id
    and created_at > now() - interval '60 seconds';

  if v_recent_count >= 20 then
    return jsonb_build_object('ok', false, 'code', 'RATE_LIMITED', 'error', 'Too many pass refreshes. Please wait a moment.');
  end if;

  update public.ptp_attendance_tokens
  set revoked_at = now()
  where participant_id = v_participant.id
    and event_id = p_event_id
    and revoked_at is null;

  v_raw_token := replace(replace(encode(gen_random_bytes(24), 'base64'), '+', '-'), '/', '_');
  v_raw_token := rtrim(v_raw_token, '=');
  v_token_hash := encode(digest(v_raw_token, 'sha256'), 'hex');

  insert into public.ptp_attendance_tokens (
    event_id, participant_id, token_hash, expires_at
  ) values (
    p_event_id, v_participant.id, v_token_hash, v_expires_at
  );

  return jsonb_build_object(
    'ok', true,
    'payload', 'PTP:ATT:v1:' || v_raw_token,
    'expiresAt', v_expires_at,
    'participant', jsonb_build_object(
      'id', v_participant.id,
      'name', v_participant.name,
      'rollNo', v_participant.roll_no
    )
  );
end;
$$;

-- 2. Allow a Team Leader (or Admin) to mint a permanent QR pass for any member of their team
create or replace function public.ptp_mint_team_member_qr(
  p_team_code text,
  p_roll_no text,
  p_event_id text default 'PTP-2026'
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_uid uuid := auth.uid();
  v_team record;
  v_caller_participant_id uuid;
  v_target record;
  v_raw_token text;
  v_token_hash text;
  v_expires_at timestamptz := now() + interval '365 days';
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'code', 'UNAUTHENTICATED', 'error', 'Authentication required.');
  end if;

  select t.id, t.leader_id
  into v_team
  from public.teams t
  where upper(t.code) = upper(trim(coalesce(p_team_code, '')))
  limit 1;

  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND', 'error', 'Team not found.');
  end if;

  select id into v_caller_participant_id
  from public.participants
  where auth_user_id = v_uid
  limit 1;

  if not public.is_admin() and (v_caller_participant_id is null or v_caller_participant_id <> v_team.leader_id) then
    return jsonb_build_object('ok', false, 'code', 'FORBIDDEN', 'error', 'Only the team leader can generate member QR passes.');
  end if;

  select p.id, p.name, p.roll_no, p.id_card_status
  into v_target
  from public.team_members tm
  join public.participants p on p.id = tm.participant_id
  where tm.team_id = v_team.id
    and upper(trim(p.roll_no)) = upper(trim(coalesce(p_roll_no, '')))
  limit 1;

  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_REGISTERED', 'error', 'Team member not found.');
  end if;

  if v_target.id_card_status = 'revoked' then
    return jsonb_build_object('ok', false, 'code', 'FORBIDDEN', 'error', 'Participant pass is revoked.');
  end if;

  update public.ptp_attendance_tokens
  set revoked_at = now()
  where participant_id = v_target.id
    and event_id = p_event_id
    and revoked_at is null;

  v_raw_token := replace(replace(encode(gen_random_bytes(24), 'base64'), '+', '-'), '/', '_');
  v_raw_token := rtrim(v_raw_token, '=');
  v_token_hash := encode(digest(v_raw_token, 'sha256'), 'hex');

  insert into public.ptp_attendance_tokens (
    event_id, participant_id, token_hash, expires_at
  ) values (
    p_event_id, v_target.id, v_token_hash, v_expires_at
  );

  return jsonb_build_object(
    'ok', true,
    'payload', 'PTP:ATT:v1:' || v_raw_token,
    'expiresAt', v_expires_at,
    'participant', jsonb_build_object(
      'id', v_target.id,
      'name', v_target.name,
      'rollNo', v_target.roll_no
    )
  );
end;
$$;

revoke all on function public.ptp_mint_team_member_qr(text, text, text) from public;
grant execute on function public.ptp_mint_team_member_qr(text, text, text) to authenticated, service_role;


-- ============================================================================
-- SOURCE: 20261213134000_ptp_anti_duplication.sql
-- ============================================================================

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


-- ============================================================================
-- SOURCE: 20261213140500_ptp_open_session_window_fix.sql
-- ============================================================================

-- When an admin explicitly opens an attendance session, ensure [opens_at, closes_at] includes now()
create or replace function public.ptp_manage_attendance_session(
  p_action text,
  p_session_id uuid default null,
  p_name text default null,
  p_opens_at timestamptz default null,
  p_closes_at timestamptz default null,
  p_event_id text default 'PTP-2026'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session record;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'code', 'UNAUTHENTICATED', 'error', 'Authentication required.');
  end if;

  if not public.is_admin() then
    return jsonb_build_object('ok', false, 'code', 'FORBIDDEN', 'error', 'Admin access required.');
  end if;

  if p_action = 'create' then
    if p_name is null or length(trim(p_name)) = 0 then
      return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'error', 'Session name is required.');
    end if;

    insert into public.ptp_attendance_sessions (
      event_id, name, opens_at, closes_at, state, created_by
    ) values (
      p_event_id,
      trim(p_name),
      coalesce(p_opens_at, now() - interval '5 minutes'),
      coalesce(p_closes_at, now() + interval '4 hours'),
      'open',
      auth.uid()
    )
    returning * into v_session;

    return jsonb_build_object('ok', true, 'session', to_jsonb(v_session));
  elsif p_action = 'open' then
    update public.ptp_attendance_sessions
    set state = 'open',
        opens_at = least(opens_at, now() - interval '5 minutes'),
        closes_at = greatest(closes_at, now() + interval '4 hours')
    where id = p_session_id and event_id = p_event_id
    returning * into v_session;

    if not found then
      return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'error', 'Session not found.');
    end if;

    return jsonb_build_object('ok', true, 'session', to_jsonb(v_session));
  elsif p_action = 'close' then
    update public.ptp_attendance_sessions
    set state = 'closed'
    where id = p_session_id and event_id = p_event_id
    returning * into v_session;

    if not found then
      return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'error', 'Session not found.');
    end if;

    return jsonb_build_object('ok', true, 'session', to_jsonb(v_session));
  end if;

  return jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'error', 'Unsupported session action.');
end;
$$;


-- ============================================================================
-- SOURCE: 20261213144500_ptp_admin_cascade_delete.sql
-- ============================================================================

-- Admin-only cascade delete RPCs so deleting a participant or team in Admin Panel
-- removes all related DB rows and Supabase Auth user cleanly.

create or replace function public.ptp_admin_delete_participant(p_participant_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_auth_uid uuid;
  v_role text;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'error', 'Authentication required.');
  end if;

  if not public.is_admin() then
    return jsonb_build_object('ok', false, 'error', 'Admin access required.');
  end if;

  select auth_user_id, role
  into v_auth_uid, v_role
  from public.participants
  where id = p_participant_id
  limit 1;

  if not found then
    return jsonb_build_object('ok', true, 'deleted', false);
  end if;

  if v_role = 'admin' then
    return jsonb_build_object('ok', false, 'error', 'Cannot delete an admin account.');
  end if;

  delete from public.ptp_certificate_jobs
  where entitlement_id in (
    select id from public.ptp_certificate_entitlements where participant_id = p_participant_id
  );
  delete from public.ptp_certificates where participant_id = p_participant_id;
  delete from public.ptp_certificate_entitlements where participant_id = p_participant_id;
  delete from public.ptp_attendance_records where participant_id = p_participant_id;
  delete from public.ptp_attendance_tokens where participant_id = p_participant_id;
  delete from public.team_members where participant_id = p_participant_id;
  delete from public.participants where id = p_participant_id;

  if v_auth_uid is not null then
    delete from auth.users where id = v_auth_uid;
  end if;

  return jsonb_build_object('ok', true, 'deleted', true);
end;
$$;

revoke all on function public.ptp_admin_delete_participant(uuid) from public;
grant execute on function public.ptp_admin_delete_participant(uuid) to authenticated, service_role;

create or replace function public.ptp_admin_delete_team(p_team_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_member_ids uuid[];
  v_pid uuid;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'error', 'Authentication required.');
  end if;

  if not public.is_admin() then
    return jsonb_build_object('ok', false, 'error', 'Admin access required.');
  end if;

  select coalesce(array_agg(participant_id), '{}'::uuid[])
  into v_member_ids
  from public.team_members
  where team_id = p_team_id;

  delete from public.submissions where team_id = p_team_id;
  delete from public.team_members where team_id = p_team_id;
  delete from public.teams where id = p_team_id;

  foreach v_pid in array v_member_ids loop
    perform public.ptp_admin_delete_participant(v_pid);
  end loop;

  return jsonb_build_object('ok', true, 'deleted', true);
end;
$$;

revoke all on function public.ptp_admin_delete_team(uuid) from public;
grant execute on function public.ptp_admin_delete_team(uuid) to authenticated, service_role;


-- ============================================================================
-- SOURCE: 20261213145500_ptp_auth_user_delete_cascade.sql
-- ============================================================================

-- Automatically cascade-delete participant & led team data when a user is deleted from Supabase Auth (auth.users)

create or replace function public.ptp_handle_auth_user_deleted()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_pid uuid;
  v_team_id uuid;
begin
  for v_pid in
    select id
    from public.participants
    where auth_user_id = old.id
      and role = 'participant'
  loop
    -- If this participant led a team, delete that team and its dependent records
    for v_team_id in
      select id from public.teams where leader_id = v_pid
    loop
      delete from public.submissions where team_id = v_team_id;
      delete from public.team_members where team_id = v_team_id;
      delete from public.teams where id = v_team_id;
    end loop;

    delete from public.ptp_certificate_jobs
    where entitlement_id in (
      select id from public.ptp_certificate_entitlements where participant_id = v_pid
    );
    delete from public.ptp_certificates where participant_id = v_pid;
    delete from public.ptp_certificate_entitlements where participant_id = v_pid;
    delete from public.ptp_attendance_records where participant_id = v_pid;
    delete from public.ptp_attendance_tokens where participant_id = v_pid;
    delete from public.team_members where participant_id = v_pid;
    delete from public.participants where id = v_pid;
  end loop;

  return old;
end;
$$;

drop trigger if exists trg_ptp_auth_user_deleted on auth.users;
create trigger trg_ptp_auth_user_deleted
after delete on auth.users
for each row
execute function public.ptp_handle_auth_user_deleted();


-- ============================================================================
-- SOURCE: 20261213153000_ptp_team_certificates_view.sql
-- ============================================================================

-- Allow Team Leaders to fetch all teammates' certificates & eligibility status once published
create or replace function public.ptp_get_my_team_certificates(p_event_id text default 'PTP-2026')
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_participant_id uuid;
  v_team_id uuid;
  v_is_published boolean := false;
  v_has_submitted boolean := false;
  v_items jsonb;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'code', 'UNAUTHENTICATED', 'error', 'Authentication required.');
  end if;

  select id into v_participant_id
  from public.participants
  where auth_user_id = v_uid
  limit 1;

  if v_participant_id is null then
    return jsonb_build_object('ok', false, 'code', 'NOT_REGISTERED', 'error', 'Participant registration not found.');
  end if;

  select tm.team_id into v_team_id
  from public.team_members tm
  where tm.participant_id = v_participant_id
  limit 1;

  select exists (
    select 1 from public.ptp_certificate_rules
    where event_id = p_event_id and is_released = true
  ) into v_is_published;

  if v_team_id is not null then
    select exists (
      select 1 from public.submissions where team_id = v_team_id
    ) into v_has_submitted;
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'entitlementId', e.id,
        'participantId', p.id,
        'recipientName', p.name,
        'rollNo', p.roll_no,
        'memberRole', coalesce(tm.role, 'participant'),
        'category', e.category,
        'eligible', e.eligible,
        'eligibilityReasons', e.eligibility_reasons,
        'latestJob', (
          select jsonb_build_object('id', j.id, 'status', j.status, 'attempts', j.attempts, 'lastError', j.last_error)
          from public.ptp_certificate_jobs j
          where j.entitlement_id = e.id
          order by j.issuance_revision desc
          limit 1
        ),
        'certificate', (
          select jsonb_build_object(
            'id', c.id,
            'publicId', c.public_id,
            'status', c.status,
            'issuedAt', c.issued_at,
            'revokedAt', c.revoked_at,
            'revocationReason', c.revocation_reason,
            'storageKey', c.storage_key,
            'revision', c.revision
          )
          from public.ptp_certificates c
          where c.entitlement_id = e.id
          order by c.revision desc
          limit 1
        )
      )
      order by case when tm.role = 'leader' then 0 else 1 end, p.name asc
    ),
    '[]'::jsonb
  )
  into v_items
  from public.ptp_certificate_entitlements e
  join public.participants p on p.id = e.participant_id
  left join public.team_members tm on tm.participant_id = p.id and tm.team_id = v_team_id
  where e.event_id = p_event_id
    and (
      e.participant_id = v_participant_id
      or (v_team_id is not null and tm.team_id = v_team_id)
    );

  return jsonb_build_object(
    'ok', true,
    'isPublished', v_is_published,
    'hasSubmitted', v_has_submitted,
    'items', v_items
  );
end;
$$;

revoke all on function public.ptp_get_my_team_certificates(text) from public;
grant execute on function public.ptp_get_my_team_certificates(text) to authenticated;

-- Allow authenticated team leaders to create signed URLs for their teammates' issued PDFs
drop policy if exists "ptp_certs_storage_read_own" on storage.objects;
create policy "ptp_certs_storage_read_own" on storage.objects
  for select using (
    bucket_id = 'ptp-certificates'
    and (
      public.is_admin()
      or exists (
        select 1
        from public.ptp_certificates c
        join public.participants me on me.auth_user_id = auth.uid()
        left join public.team_members my_tm on my_tm.participant_id = me.id
        left join public.team_members target_tm on target_tm.participant_id = c.participant_id
        where c.storage_key = storage.objects.name
          and (
            c.participant_id = me.id
            or (my_tm.team_id is not null and my_tm.team_id = target_tm.team_id)
          )
      )
    )
  );


-- ============================================================================
-- SOURCE: 20261213160000_ptp_window_freeze.sql
-- ============================================================================

-- Add freeze flags for Attendance and Submission windows on hackathon_timer
alter table public.hackathon_timer
  add column if not exists attendance_frozen boolean not null default false,
  add column if not exists submissions_frozen boolean not null default false;


-- ============================================================================
-- SOURCE: 20261213161500_ptp_cleanup_stale_teamless_users.sql
-- ============================================================================

-- Automatically delete users who registered/logged in without creating a team after 4 hours

create or replace function public.ptp_cleanup_stale_teamless_users(
  p_max_age interval default interval '4 hours'
)
returns integer
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_deleted integer := 0;
  v_auth_deleted integer := 0;
  v_part_deleted integer := 0;
begin
  -- 1. Delete auth.users linked to stale (>4h) teamless participant rows
  --    (trg_ptp_auth_user_deleted will cascade-delete their participant row & dependent records)
  delete from auth.users u
  using public.participants p
  where p.auth_user_id = u.id
    and p.role = 'participant'
    and coalesce(u.last_sign_in_at, p.created_at, u.created_at) < (now() - p_max_age)
    and not exists (select 1 from public.team_members tm where tm.participant_id = p.id)
    and not exists (select 1 from public.teams t where t.leader_id = p.id);

  get diagnostics v_auth_deleted = row_count;

  -- 2. Delete any remaining stale (>4h) teamless participant rows without a valid auth_user_id
  delete from public.participants p
  where p.role = 'participant'
    and p.created_at < (now() - p_max_age)
    and not exists (select 1 from public.team_members tm where tm.participant_id = p.id)
    and not exists (select 1 from public.teams t where t.leader_id = p.id);

  get diagnostics v_part_deleted = row_count;

  v_deleted := coalesce(v_auth_deleted, 0) + coalesce(v_part_deleted, 0);
  return v_deleted;
end;
$$;

revoke all on function public.ptp_cleanup_stale_teamless_users(interval) from public;
grant execute on function public.ptp_cleanup_stale_teamless_users(interval) to authenticated, service_role;

-- Schedule automatic cleanup every 15 minutes if pg_cron is enabled
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule('ptp-cleanup-stale-teamless-users')
    where exists (
      select 1 from cron.job where jobname = 'ptp-cleanup-stale-teamless-users'
    );
    perform cron.schedule(
      'ptp-cleanup-stale-teamless-users',
      '*/15 * * * *',
      'select public.ptp_cleanup_stale_teamless_users(interval ''4 hours'');'
    );
  end if;
exception
  when others then
    -- pg_cron not available or insufficient privileges; Admin/RPC fallback will still run cleanup
    null;
end $$;


-- ============================================================================
-- SOURCE: 20261213164500_ptp_committee_visible.sql
-- ============================================================================

-- Add visibility toggle for the "Developed & Committee" section on the landing page
alter table public.hackathon_timer
  add column if not exists committee_visible boolean not null default false;


-- ============================================================================
-- SOURCE: 20261213185000_ptp_fix_team_members_rls.sql
-- ============================================================================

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


-- ============================================================================
-- SOURCE: 20261214215000_ptp_admin_submissions_lock.sql
-- ============================================================================
alter table public.hackathon_timer
  add column if not exists admin_submissions_locked boolean not null default false;

-- ============================================================================
-- SOURCE: 20261215173000_ptp_team_edit_lock.sql
-- ============================================================================
alter table public.hackathon_timer
  add column if not exists team_edit_locked boolean not null default false;

-- ============================================================================
-- SOURCE: 20261215184000_ptp_team_delete_attendance_cleanup.sql
-- ============================================================================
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
