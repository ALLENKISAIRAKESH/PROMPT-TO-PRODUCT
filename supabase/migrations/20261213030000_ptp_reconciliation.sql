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
              'teamDisplay', case when v_team.name is not null then v_team.code || ' — ' || v_team.name else 'Individual' end,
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
