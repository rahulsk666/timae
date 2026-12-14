-- Push notification tokens for web push and future server dispatch.
-- One row per device install; the token is replaced when the OS rotates
-- it, which is why (user_id, token) is unique rather than the id alone.

create table public.notification_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  token text not null check (char_length(token) between 1 and 4096),
  platform text not null check (platform in ('ios', 'android', 'web')),
  device_id text check (device_id is null or char_length(device_id) <= 200),
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, token)
);

comment on table public.notification_tokens is
  'Device push tokens. Removing a token on sign-out revokes delivery for that install.';

alter table public.notification_tokens enable row level security;

create index notification_tokens_user_idx
  on public.notification_tokens (user_id);

create trigger notification_tokens_set_updated_at
  before update on public.notification_tokens
  for each row execute function public.set_updated_at();

revoke all on table public.notification_tokens from anon, authenticated;
grant select, insert, update, delete on table public.notification_tokens
  to authenticated;

create policy "Owners can read their notification tokens"
  on public.notification_tokens
  for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "Owners can register notification tokens"
  on public.notification_tokens
  for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy "Owners can refresh notification tokens"
  on public.notification_tokens
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "Owners can remove notification tokens"
  on public.notification_tokens
  for delete
  to authenticated
  using (user_id = (select auth.uid()));
