-- Admin access is metadata-only and audited. There is no RLS policy that
-- lets an admin read journal content directly: the only door is
-- admin_read_journal, which requires an admin role, an aal2 session
-- (password + a second factor) and a written reason, and it records that
-- access in an append-only audit log.

create table public.admin_audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid not null references auth.users (id) on delete restrict,
  action text not null check (char_length(action) between 1 and 100),
  target_user_id uuid references auth.users (id) on delete set null,
  reason text not null check (char_length(reason) between 10 and 2000),
  metadata jsonb not null default '{}'::jsonb
    check (jsonb_typeof(metadata) = 'object'),
  actor_aal text,
  created_at timestamptz not null default now()
);

comment on table public.admin_audit_log is
  'Append-only record of privileged access. Rows are written by security definer functions and never updated or deleted by clients.';

alter table public.admin_audit_log enable row level security;

create index admin_audit_log_actor_idx
  on public.admin_audit_log (actor_id, created_at desc);

create index admin_audit_log_target_idx
  on public.admin_audit_log (target_user_id, created_at desc);

-- Explicit grants: admins can read, nobody can write through the API.
revoke all on table public.admin_audit_log from anon, authenticated;
grant select on table public.admin_audit_log to authenticated;

create policy "Admins can read the audit log"
  on public.admin_audit_log
  for select
  to authenticated
  using ((select public.is_admin()));

-- Break-glass read of one person's journal. Requires aal2 and a reason;
-- both the read and the reason are logged before any row is returned.
create or replace function public.admin_read_journal(
  target_user_id uuid,
  reason text
)
returns setof public.journal_entries
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := (select auth.uid());
  actor_aal text := coalesce((select auth.jwt() ->> 'aal'), '');
  clean_reason text := trim(coalesce(reason, ''));
begin
  if actor is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  if not public.is_admin() then
    raise exception 'not authorized' using errcode = '42501';
  end if;

  if actor_aal <> 'aal2' then
    raise exception 'multi-factor authentication required'
      using errcode = '42501';
  end if;

  if char_length(clean_reason) < 10 then
    raise exception 'a reason of at least 10 characters is required'
      using errcode = '22023';
  end if;

  insert into public.admin_audit_log (
    actor_id,
    action,
    target_user_id,
    reason,
    metadata,
    actor_aal
  )
  values (
    actor,
    'read_journal',
    target_user_id,
    clean_reason,
    jsonb_build_object('source', 'admin_read_journal'),
    actor_aal
  );

  return query
    select entries.*
    from public.journal_entries as entries
    where entries.user_id = target_user_id
    order by entries.occurred_at desc;
end;
$$;

comment on function public.admin_read_journal(uuid, text) is
  'Audited break-glass journal read. Requires an admin role, aal2 and a reason of 10+ characters.';

revoke all on function public.admin_read_journal(uuid, text) from public;
grant execute on function public.admin_read_journal(uuid, text)
  to authenticated;
