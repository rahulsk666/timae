-- Aggregated, self-only stats for the Settings screen: one round trip
-- instead of pulling every row to count on the device.
--
-- `p_utc_offset_minutes` is minutes east of UTC (JavaScript:
-- `-new Date().getTimezoneOffset()`), so days match the person's local
-- calendar instead of the server's UTC date.

create or replace function public.get_my_stats(
  p_utc_offset_minutes integer default 0
)
returns table (
  journal_entries bigint,
  todos_completed bigint,
  active_days bigint,
  current_streak bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  with entries as (
    select ((occurred_at + make_interval(mins => p_utc_offset_minutes))::date)
      as day
    from public.journal_entries
    where user_id = (select auth.uid())
      and deleted_at is null
  ),
  completed as (
    select ((completed_at + make_interval(mins => p_utc_offset_minutes))::date)
      as day
    from public.todos
    where user_id = (select auth.uid())
      and deleted_at is null
      and completed_at is not null
  ),
  -- A day counts as active with either a journal entry or a completed todo.
  activity as (
    select day from entries
    union
    select day from completed
  ),
  today as (
    select ((now() + make_interval(mins => p_utc_offset_minutes))::date) as day
  ),
  anchor as (
    select max(day) as day from activity
  ),
  numbered as (
    select day, row_number() over (order by day desc) as position
    from activity
  ),
  -- The run of consecutive days starting at the latest active day. It
  -- only counts while that day is today or yesterday, so a missed day
  -- ends the streak.
  streak as (
    select count(*) as days
    from numbered, anchor
    where anchor.day is not null
      and anchor.day >= (select day from today) - 1
      and numbered.day = anchor.day - (numbered.position - 1)::integer
  )
  select
    (select count(*) from entries),
    (select count(*) from completed),
    (select count(*) from activity),
    (select days from streak);
$$;

comment on function public.get_my_stats(integer) is
  'Self-only aggregates for the Settings stats card. RLS applies (security invoker).';

revoke all on function public.get_my_stats(integer) from public, anon;
grant execute on function public.get_my_stats(integer) to authenticated;
