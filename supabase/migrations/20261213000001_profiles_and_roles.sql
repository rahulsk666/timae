-- Profiles hold account metadata only: no todos, journal or calendar
-- content lives here. The role column decides who can use the admin
-- dashboard; it is never writable by clients.

create type public.user_role as enum ('user', 'admin');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (
    display_name is null
    or char_length(display_name) between 1 and 80
  ),
  username text unique check (
    username is null
    or username ~ '^[a-z0-9_]{3,30}$'
  ),
  bio text check (bio is null or char_length(bio) <= 500),
  avatar_path text,
  role public.user_role not null default 'user',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is
  'Account metadata. Content tables are owned separately and are not readable by admins.';

alter table public.profiles enable row level security;

create index profiles_admins_idx
  on public.profiles (role)
  where role = 'admin';

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Security definer so the admin policies below can read profiles
-- without recursing into their own RLS. The function only answers a
-- yes/no question about the caller.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

-- Create the profile row for every new auth user. Raw metadata from
-- Apple/Google gives a friendly default display name; email signups
-- fall back to the local part of the address.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), '')
    )
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Data API grants: explicit, column-scoped for updates so a client can
-- never promote itself by sending `role`.
revoke all on table public.profiles from anon, authenticated;
grant select on table public.profiles to authenticated;
grant update (display_name, username, bio, avatar_path)
  on table public.profiles to authenticated;

create policy "Owners can read their profile"
  on public.profiles
  for select
  to authenticated
  using (id = (select auth.uid()));

create policy "Admins can read profile metadata"
  on public.profiles
  for select
  to authenticated
  using ((select public.is_admin()));

create policy "Owners can update their profile"
  on public.profiles
  for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));
