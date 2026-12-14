-- Events created in Timae. Device-calendar caches and Google Calendar
-- links are separate, later tables: this one is the source of truth for
-- events the person made here.

create table public.events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 500),
  description text check (
    description is null or char_length(description) <= 10000
  ),
  location text check (location is null or char_length(location) <= 500),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  all_day boolean not null default false,
  timezone text not null check (char_length(timezone) between 1 and 64),
  status text not null default 'confirmed'
    check (status in ('confirmed', 'tentative', 'cancelled')),
  reminder_minutes integer check (
    reminder_minutes is null
    or reminder_minutes between 0 and 40320
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint events_time_order check (ends_at >= starts_at)
);

comment on table public.events is
  'Timae-authored calendar events. Reminder delivery is scheduled on-device.';

alter table public.events enable row level security;

create index events_user_starts_idx
  on public.events (user_id, starts_at)
  where deleted_at is null;

create index events_user_updated_idx
  on public.events (user_id, updated_at);

create trigger events_ignore_stale_write
  before update on public.events
  for each row execute function public.ignore_stale_write();

revoke all on table public.events from anon, authenticated;
grant select, insert, update on table public.events to authenticated;

create policy "Owners can read their events"
  on public.events
  for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "Owners can create events"
  on public.events
  for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy "Owners can update events"
  on public.events
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
