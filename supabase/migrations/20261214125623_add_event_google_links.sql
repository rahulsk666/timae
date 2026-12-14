-- Link a Timae event to its Google Calendar mirror.
--
-- The link lives on the event row so it syncs with the event: another
-- device sees that the event was already exported and does not create a
-- duplicate. The etag/updated values are what stale-write detection
-- compares before patching the Google copy.

alter table public.events
  add column google_event_id text,
  add column google_calendar_id text,
  add column google_etag text,
  add column google_updated_at timestamptz;

create index events_google_event_idx
  on public.events (user_id, google_event_id)
  where google_event_id is not null;

comment on column public.events.google_event_id is
  'Google Calendar event id for the exported mirror, if any.';
