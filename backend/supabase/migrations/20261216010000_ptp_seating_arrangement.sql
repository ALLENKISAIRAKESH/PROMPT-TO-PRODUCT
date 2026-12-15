-- Automatic Seating Arrangement tables & secure RLS policies

create table if not exists public.ptp_seating_rooms (
  id uuid primary key default gen_random_uuid(),
  event_id text not null default 'PTP-2026',
  room_name text not null,
  capacity integer not null check (capacity >= 1),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_ptp_seating_rooms_order
  on public.ptp_seating_rooms (event_id, sort_order asc, created_at asc);

create table if not exists public.ptp_seating_allocations (
  id uuid primary key default gen_random_uuid(),
  event_id text not null default 'PTP-2026',
  team_id uuid not null unique references public.teams(id) on delete cascade,
  room_id uuid not null references public.ptp_seating_rooms(id) on delete cascade,
  slot_index integer not null check (slot_index >= 1),
  team_code text not null,
  team_name text not null,
  domain text not null default 'Unassigned',
  member_count integer not null default 0,
  is_published boolean not null default false,
  allocated_at timestamptz not null default now(),
  unique (room_id, slot_index)
);

create index if not exists idx_ptp_seating_allocations_room
  on public.ptp_seating_allocations (room_id, slot_index asc);

alter table public.ptp_seating_rooms enable row level security;
alter table public.ptp_seating_allocations enable row level security;

drop policy if exists "ptp_seating_rooms_admin_all" on public.ptp_seating_rooms;
create policy "ptp_seating_rooms_admin_all"
  on public.ptp_seating_rooms
  for all
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "ptp_seating_rooms_participant_select" on public.ptp_seating_rooms;
create policy "ptp_seating_rooms_participant_select"
  on public.ptp_seating_rooms
  for select
  using (
    exists (
      select 1
      from public.ptp_seating_allocations a
      where a.room_id = id
        and a.is_published = true
        and a.team_id = public.ptp_my_team_id()
    )
  );

drop policy if exists "ptp_seating_allocations_admin_all" on public.ptp_seating_allocations;
create policy "ptp_seating_allocations_admin_all"
  on public.ptp_seating_allocations
  for all
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "ptp_seating_allocations_participant_select" on public.ptp_seating_allocations;
create policy "ptp_seating_allocations_participant_select"
  on public.ptp_seating_allocations
  for select
  using (
    is_published = true
    and team_id = public.ptp_my_team_id()
  );

grant select, insert, update, delete on public.ptp_seating_rooms to authenticated, service_role;
grant select, insert, update, delete on public.ptp_seating_allocations to authenticated, service_role;
