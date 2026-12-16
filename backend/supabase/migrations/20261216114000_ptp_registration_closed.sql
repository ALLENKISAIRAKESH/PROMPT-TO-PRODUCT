-- Add registration_closed flag to hackathon_timer so Admin can open/close new registrations live

alter table public.hackathon_timer
  add column if not exists registration_closed boolean not null default false;
