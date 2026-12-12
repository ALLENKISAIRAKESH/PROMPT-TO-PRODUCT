-- Phase 4–7: Additive Certificate Automation, Durable Job Queue & Public Verification Schema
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
    'subtitle', 'Verify any Prompt to Product certificate issued by MLRS / IIC using its unique Certificate ID or scanned QR link. No sign-in is required.',
    'issuerName', 'Prompt to Product · MLRS',
    'accentColor', '#10b981',
    'validBadgeLabel', 'VERIFIED',
    'validMessage', 'This certificate is authentic and was issued for Prompt to Product 2026.',
    'revokedMessage', 'This certificate has been revoked by the event organizers.',
    'notFoundMessage', 'No certificate matches this ID. Check the ID and try again.',
    'footerText', 'MLRS Innovation & Startup Foundation · Institution''s Innovation Council',
    'supportEmail', '',
    'fields', jsonb_build_array(
      jsonb_build_object('key', 'publicId', 'label', 'Certificate ID', 'visible', true, 'order', 1),
      jsonb_build_object('key', 'recipientName', 'label', 'Recipient Name', 'visible', true, 'order', 2),
      jsonb_build_object('key', 'category', 'label', 'Certificate Type', 'visible', true, 'order', 3),
      jsonb_build_object('key', 'teamDisplay', 'label', 'Team Number & Name', 'visible', true, 'order', 4),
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
            'teamDisplay', case when v_team.name is not null then v_team.code || ' — ' || v_team.name else 'Individual' end,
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
