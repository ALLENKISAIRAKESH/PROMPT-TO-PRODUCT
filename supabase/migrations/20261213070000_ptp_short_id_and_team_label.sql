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
