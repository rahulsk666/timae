-- Timestamped journal entries, plain text, synced by default once the
-- person signs in. No admin read policy exists on purpose: the only way
-- an admin can read journal content is the audited break-glass function
-- in the admin migration.

create table public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  content text not null check (char_length(content) between 1 and 50000),
  occurred_at timestamptz not null,
  mood text check (mood is null or char_length(mood) <= 40),
  tags jsonb not null default '[]'::jsonb check (jsonb_typeof(tags) = 'array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

comment on table public.journal_entries is
  'Personal journal content. Content is private to its owner; admins only see metadata and must use admin_read_journal for audited access.';

alter table public.journal_entries enable row level security;

create index journal_entries_user_occurred_idx
  on public.journal_entries (user_id, occurred_at desc)
  where deleted_at is null;

create index journal_entries_user_updated_idx
  on public.journal_entries (user_id, updated_at);

create trigger journal_entries_ignore_stale_write
  before update on public.journal_entries
  for each row execute function public.ignore_stale_write();

revoke all on table public.journal_entries from anon, authenticated;
grant select, insert, update on table public.journal_entries to authenticated;

create policy "Owners can read their journal"
  on public.journal_entries
  for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "Owners can create journal entries"
  on public.journal_entries
  for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy "Owners can update journal entries"
  on public.journal_entries
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
