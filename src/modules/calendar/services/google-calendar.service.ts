import { getDatabase } from "@/db";

import {
  listGoogleCalendars,
  type GoogleCalendarSummary,
} from "../api/google-calendar.api";

export type GoogleCalendar = GoogleCalendarSummary & {
  selected: boolean;
};

type GoogleCalendarRow = {
  id: string;
  summary: string;
  color: string | null;
  primary_calendar: number;
  access_role: string;
  selected: number;
};

function mapCalendar(row: GoogleCalendarRow): GoogleCalendar {
  return {
    id: row.id,
    summary: row.summary,
    color: row.color,
    primary: row.primary_calendar === 1,
    accessRole: row.access_role,
    selected: row.selected === 1,
  };
}

export async function listStoredGoogleCalendars(): Promise<
  GoogleCalendar[]
> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<GoogleCalendarRow>(
    `SELECT * FROM google_calendars
     ORDER BY primary_calendar DESC, summary COLLATE NOCASE`,
  );

  return rows.map(mapCalendar);
}

/**
 * Pull the account's calendar list into the local table.
 *
 * Selections are preserved across refreshes. A newly seen calendar is
 * selected only when it is the primary one, so importing does not
 * suddenly pull in holidays or shared calendars.
 */
export async function refreshGoogleCalendars(): Promise<GoogleCalendar[]> {
  const remote = await listGoogleCalendars();
  const db = await getDatabase();
  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    for (const calendar of remote) {
      await db.runAsync(
        `INSERT INTO google_calendars
           (id, summary, color, primary_calendar, access_role,
            selected, synced_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           summary = excluded.summary,
           color = excluded.color,
           primary_calendar = excluded.primary_calendar,
           access_role = excluded.access_role,
           synced_at = excluded.synced_at`,
        calendar.id,
        calendar.summary,
        calendar.color,
        calendar.primary ? 1 : 0,
        calendar.accessRole,
        calendar.primary ? 1 : 0,
        now,
      );
    }

    if (remote.length === 0) {
      await db.runAsync("DELETE FROM google_calendars");
    } else {
      const placeholders = remote.map(() => "?").join(", ");
      await db.runAsync(
        `DELETE FROM google_calendars WHERE id NOT IN (${placeholders})`,
        ...remote.map((calendar) => calendar.id),
      );
    }
  });

  return listStoredGoogleCalendars();
}

export async function setGoogleCalendarSelected(
  id: string,
  selected: boolean,
) {
  const db = await getDatabase();
  await db.runAsync(
    "UPDATE google_calendars SET selected = ? WHERE id = ?",
    selected ? 1 : 0,
    id,
  );
}

export async function clearGoogleCalendarData() {
  const db = await getDatabase();

  await db.withTransactionAsync(async () => {
    await db.runAsync("DELETE FROM google_events");
    await db.runAsync("DELETE FROM google_sync_state");
    await db.runAsync("DELETE FROM google_calendars");
  });
}
