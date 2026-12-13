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
