-- Add freeze flags for Attendance and Submission windows on hackathon_timer
alter table public.hackathon_timer
  add column if not exists attendance_frozen boolean not null default false,
  add column if not exists submissions_frozen boolean not null default false;
