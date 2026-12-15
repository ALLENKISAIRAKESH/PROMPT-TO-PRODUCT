-- Store mandatory short team event feedback before certificate download

create table if not exists public.ptp_event_feedback (
  id uuid primary key default gen_random_uuid(),
  event_id text not null default 'PTP-2026',
  team_code text not null default '',
  team_name text not null default '',
  participant_email text not null default '',
  rating integer not null check (rating >= 1 and rating <= 5),
  feedback_text text not null,
  created_at timestamptz not null default now(),
  unique (event_id, participant_email)
);

alter table public.ptp_event_feedback enable row level security;

drop policy if exists "ptp_event_feedback_admin_select" on public.ptp_event_feedback;
create policy "ptp_event_feedback_admin_select"
  on public.ptp_event_feedback
  for select
  using (public.is_admin());

drop policy if exists "ptp_event_feedback_participant_insert" on public.ptp_event_feedback;
create policy "ptp_event_feedback_participant_insert"
  on public.ptp_event_feedback
  for insert
  with check (auth.uid() is not null);

drop policy if exists "ptp_event_feedback_participant_select_own" on public.ptp_event_feedback;
create policy "ptp_event_feedback_participant_select_own"
  on public.ptp_event_feedback
  for select
  using (
    auth.uid() is not null
    and lower(participant_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

grant select, insert on public.ptp_event_feedback to authenticated, service_role;
