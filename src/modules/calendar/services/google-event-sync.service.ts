import { getDatabase } from "@/db";

import {
  GoogleApiError,
  listGoogleEvents,
  type GoogleEventItem,
  type GoogleEventTime,
} from "../api/google-calendar.api";

/**
 * Incremental import of Google Calendar events into the local cache.
 *
 * Each selected calendar keeps its own `nextSyncToken`, so later runs
 * only download what changed. A token Google no longer accepts (`410
 * GONE`) triggers a clean full resync of that calendar.
 *
 * Imported events live in `google_events`, separate from Timae's own
 * `events`, so they never enter the Supabase sync queue.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const WINDOW_BACK_DAYS = 62;
const WINDOW_FORWARD_DAYS = 186;

export type GoogleEvent = {
  id: string;
  calendarId: string;
  calendarColor: string | null;
  title: string;
  location: string | null;
  notes: string | null;
  startsAt: string;
  endsAt: string;
  allDay: boolean;
  timezone: string | null;
  status: string | null;
  recurringEventId: string | null;
};

type GoogleEventRow = {
  id: string;
  calendar_id: string;
  calendar_color: string | null;
  title: string;
  location: string | null;
  notes: string | null;
  starts_at: string;
  ends_at: string;
  all_day: number;
  timezone: string | null;
  status: string | null;
  recurring_event_id: string | null;
};

function mapEvent(row: GoogleEventRow): GoogleEvent {
  return {
    id: row.id,
    calendarId: row.calendar_id,
    calendarColor: row.calendar_color,
    title: row.title,
    location: row.location,
    notes: row.notes,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    allDay: row.all_day === 1,
    timezone: row.timezone,
    status: row.status,
    recurringEventId: row.recurring_event_id,
  };
}

function toBounds(time: GoogleEventTime | undefined) {
  if (!time) {
    return null;
  }

  if (time.dateTime) {
    const parsed = new Date(time.dateTime);

    return Number.isNaN(parsed.getTime())
      ? null
      : { iso: parsed.toISOString(), allDay: false };
  }

  if (time.date) {
    const parsed = new Date(`${time.date}T00:00:00`);

    return Number.isNaN(parsed.getTime())
      ? null
      : { iso: parsed.toISOString(), allDay: true };
  }

  return null;
}

async function applyItems(
  calendarId: string,
  items: GoogleEventItem[],
): Promise<void> {
  const db = await getDatabase();
  const cachedAt = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    for (const item of items) {
      if (!item.id) {
        continue;
      }

      // Deleted or declined instances arrive as cancellations.
      if (item.status === "cancelled") {
        await db.runAsync("DELETE FROM google_events WHERE id = ?", item.id);
        continue;
      }

      const start = toBounds(item.start);
      const end = toBounds(item.end);

      if (!start || !end) {
        continue;
      }

      await db.runAsync(
        `INSERT INTO google_events
           (id, calendar_id, title, location, notes, starts_at, ends_at,
            all_day, timezone, status, google_updated_at, etag,
            recurring_event_id, cached_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           calendar_id = excluded.calendar_id,
           title = excluded.title,
           location = excluded.location,
           notes = excluded.notes,
           starts_at = excluded.starts_at,
           ends_at = excluded.ends_at,
           all_day = excluded.all_day,
           timezone = excluded.timezone,
           status = excluded.status,
           google_updated_at = excluded.google_updated_at,
           etag = excluded.etag,
           recurring_event_id = excluded.recurring_event_id,
           cached_at = excluded.cached_at`,
        item.id,
        calendarId,
        item.summary ?? "",
        item.location ?? null,
        item.description ?? null,
        start.iso,
        end.iso,
        start.allDay ? 1 : 0,
        item.start?.timeZone ?? null,
        item.status ?? null,
        item.updated ?? null,
        item.etag ?? null,
        item.recurringEventId ?? null,
        cachedAt,
      );
    }
  });
}

async function readSyncToken(calendarId: string) {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ sync_token: string | null }>(
    "SELECT sync_token FROM google_sync_state WHERE calendar_id = ?",
    calendarId,
  );

  return row?.sync_token ?? null;
}

async function writeSyncState(calendarId: string, syncToken: string | null) {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO google_sync_state (calendar_id, sync_token, last_synced_at)
     VALUES (?, ?, ?)
     ON CONFLICT(calendar_id) DO UPDATE SET
       sync_token = excluded.sync_token,
       last_synced_at = excluded.last_synced_at`,
    calendarId,
    syncToken,
    new Date().toISOString(),
  );
}

async function clearSyncState(calendarId: string) {
  const db = await getDatabase();
  await db.runAsync(
    "DELETE FROM google_sync_state WHERE calendar_id = ?",
    calendarId,
  );
}

async function clearCalendarEvents(calendarId: string) {
  const db = await getDatabase();
  await db.runAsync(
    "DELETE FROM google_events WHERE calendar_id = ?",
    calendarId,
  );
}

async function syncCalendar(calendarId: string, retried = false) {
  const syncToken = await readSyncToken(calendarId);
  const now = Date.now();
  // A token sync must not include time bounds; a full sync stays in the
  // rolling window the calendar screen shows.
  const timeMin = syncToken
    ? undefined
    : new Date(now - WINDOW_BACK_DAYS * DAY_MS).toISOString();
  const timeMax = syncToken
    ? undefined
    : new Date(now + WINDOW_FORWARD_DAYS * DAY_MS).toISOString();

  let pageToken: string | undefined;
  let nextSyncToken: string | null = null;

  try {
    do {
      const page = await listGoogleEvents({
        calendarId,
        syncToken,
        pageToken,
        timeMin,
        timeMax,
      });

      await applyItems(calendarId, page.items);
      pageToken = page.nextPageToken;

      if (page.nextSyncToken) {
        nextSyncToken = page.nextSyncToken;
      }
    } while (pageToken);

    await writeSyncState(calendarId, nextSyncToken ?? syncToken);
  } catch (error) {
    if (!retried && error instanceof GoogleApiError && error.status === 410) {
      // The token expired (or the calendar was reset): start over.
      await clearSyncState(calendarId);
      await clearCalendarEvents(calendarId);
      await syncCalendar(calendarId, true);
      return;
    }

    throw error;
  }
}

/** Bring every selected Google calendar up to date. */
export async function syncGoogleEvents(): Promise<void> {
  const db = await getDatabase();
  const calendars = await db.getAllAsync<{ id: string }>(
    "SELECT id FROM google_calendars WHERE selected = 1",
  );

  for (const calendar of calendars) {
    await syncCalendar(calendar.id);
  }

  // Forget caches and tokens for calendars removed from the account.
  await db.runAsync(
    `DELETE FROM google_events
     WHERE calendar_id NOT IN (SELECT id FROM google_calendars)`,
  );
  await db.runAsync(
    `DELETE FROM google_sync_state
     WHERE calendar_id NOT IN (SELECT id FROM google_calendars)`,
  );
}

/** Cached Google events overlapping a range, from selected calendars. */
export async function listCachedGoogleEvents(
  startIso: string,
  endIso: string,
): Promise<GoogleEvent[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<GoogleEventRow>(
    `SELECT e.*, c.color AS calendar_color
     FROM google_events e
     JOIN google_calendars c ON c.id = e.calendar_id
     WHERE c.selected = 1
       AND e.starts_at < ?
       AND e.ends_at > ?
     ORDER BY e.starts_at ASC`,
    endIso,
    startIso,
  );

  return rows.map(mapEvent);
}
