-- Update policy, one row per platform. The app reads this table without
-- signing in, so the force-update gate works before the welcome screen.
-- No client can write here: rows are managed by the service role.

create table public.app_releases (
  platform text primary key check (platform in ('ios', 'android', 'web')),
  latest_version text not null check (char_length(latest_version) between 1 and 32),
  latest_build integer not null check (latest_build >= 0),
  min_supported_version text not null check (char_length(min_supported_version) between 1 and 32),
  min_supported_build integer not null check (min_supported_build >= 0),
  store_url text not null check (char_length(store_url) between 1 and 2048),
  update_message text check (
    update_message is null or char_length(update_message) <= 500
  ),
  force_message text check (
    force_message is null or char_length(force_message) <= 500
  ),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.app_releases is
  'Public update policy per platform. Readable before authentication; writable only by the service role.';

alter table public.app_releases enable row level security;

create trigger app_releases_set_updated_at
  before update on public.app_releases
  for each row execute function public.set_updated_at();

revoke all on table public.app_releases from anon, authenticated;
grant select on table public.app_releases to anon, authenticated;

create policy "Anyone can read active releases"
  on public.app_releases
  for select
  to anon, authenticated
  using (is_active);
