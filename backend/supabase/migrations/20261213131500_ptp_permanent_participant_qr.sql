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
