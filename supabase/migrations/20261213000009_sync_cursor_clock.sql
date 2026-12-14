-- Pull cursors must not depend on client clocks. `updated_at` is
-- client-authored so last-write-wins can compare edits from several
-- devices, but a device with a slow clock could write a timestamp in
-- the past and be skipped forever. `synced_at` is stamped by the server
-- on every write and is the only column the sync pull filters on.

create or replace function public.touch_server_sync()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.synced_at = now();
  return new;
end;
$$;

comment on function public.touch_server_sync() is
  'BEFORE INSERT OR UPDATE trigger that stamps synced_at with the server clock.';

alter table public.todos
  add column synced_at timestamptz not null default now();
alter table public.journal_entries
  add column synced_at timestamptz not null default now();
alter table public.events
  add column synced_at timestamptz not null default now();

create trigger todos_touch_server_sync
  before insert or update on public.todos
  for each row execute function public.touch_server_sync();

create trigger journal_entries_touch_server_sync
  before insert or update on public.journal_entries
  for each row execute function public.touch_server_sync();

create trigger events_touch_server_sync
  before insert or update on public.events
  for each row execute function public.touch_server_sync();

create index todos_user_synced_idx
  on public.todos (user_id, synced_at);

create index journal_entries_user_synced_idx
  on public.journal_entries (user_id, synced_at);

create index events_user_synced_idx
  on public.events (user_id, synced_at);
