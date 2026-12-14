-- Shared helpers for the Timae schema.
--
-- Conventions for every migration in this directory:
--   * forward-only; never edit a migration that has been applied,
--   * one concern per file, RLS enabled in the same file as its table,
--   * functions are schema-qualified with `search_path = ''`,
--   * grants are explicit; nothing is reachable by accident,
--   * timestamps are `timestamptz` and defined by the server.

create extension if not exists pgcrypto with schema extensions;

-- Stamps `updated_at` with the server clock on every update. Used by
-- metadata tables that only the owner or the service role writes.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

comment on function public.set_updated_at() is
  'BEFORE UPDATE trigger that stamps updated_at with the server clock.';

-- Drops writes whose client timestamp is older than what is already
-- stored. This makes last-write-wins true on the server, not only in
-- the app: a delayed push from an offline device cannot overwrite a
-- newer edit. Returning NULL from a BEFORE UPDATE trigger cancels the
-- update without raising an error.
create or replace function public.ignore_stale_write()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.updated_at < old.updated_at then
    return null;
  end if;

  return new;
end;
$$;

comment on function public.ignore_stale_write() is
  'BEFORE UPDATE trigger that cancels updates older than the stored updated_at.';
