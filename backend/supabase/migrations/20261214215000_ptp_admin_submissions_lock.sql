-- Add Primary Organizer lock flag for Admin Submissions Monitoring
alter table public.hackathon_timer
  add column if not exists admin_submissions_locked boolean not null default false;
