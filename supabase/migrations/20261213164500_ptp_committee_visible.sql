-- Add visibility toggle for the "Developed & Committee" section on the landing page
alter table public.hackathon_timer
  add column if not exists committee_visible boolean not null default false;
