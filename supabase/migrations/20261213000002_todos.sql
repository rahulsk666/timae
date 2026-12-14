-- One-off todos with a due date. Rows are never hard-deleted by the
-- app: `deleted_at` is a tombstone that sync carries to other devices
-- before the row is purged locally.

create table public.todos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 500),
  notes text check (notes is null or char_length(notes) <= 5000),
  due_date date not null,
  completed_at timestamptz,
  priority integer not null default 0 check (priority between 0 and 3),
  position integer not null default 0 check (position >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

comment on table public.todos is
  'Offline-first todos. updated_at is client-authored so last-write-wins is comparable across devices; ignore_stale_write blocks older pushes.';

alter table public.todos enable row level security;

-- Today = due on a day, plus anything overdue.
create index todos_user_due_idx
  on public.todos (user_id, due_date)
  where deleted_at is null;

-- Sync pulls everything newer than the last cursor.
create index todos_user_updated_idx
  on public.todos (user_id, updated_at);

create trigger todos_ignore_stale_write
  before update on public.todos
  for each row execute function public.ignore_stale_write();

revoke all on table public.todos from anon, authenticated;
-- No DELETE grant: clients soft delete. Service role purges later.
grant select, insert, update on table public.todos to authenticated;

create policy "Owners can read their todos"
  on public.todos
  for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "Owners can create their todos"
  on public.todos
  for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy "Owners can update their todos"
  on public.todos
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
