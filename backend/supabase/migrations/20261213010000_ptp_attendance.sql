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
