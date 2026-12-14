import * as Calendar from "expo-calendar";
import { Platform } from "react-native";

import { getDatabase } from "@/db";

/**
 * Bridge between the device's calendar database and Timae's rolling
 * local cache.
 *
 * Nothing here is ever uploaded: device events are copied into
 * `device_events` only so the month view can render them instantly and
 * keep working offline. The cache is refreshed for the visible month
 * and pruned to a window around today.
 */

export type CalendarPermissionState =
  | "unavailable"
  | "undetermined"
  | "granted"
  | "denied";

export type DeviceCalendar = {
  id: string;
  title: string;
  source: string | null;
  color: string | null;
  selected: boolean;
};

export type DeviceEvent = {
  id: string;
  deviceEventId: string;
  calendarId: string;
  title: string;
  location: string | null;
  notes: string | null;
  startsAt: string;
  endsAt: string;
  allDay: boolean;
  timezone: string | null;
  status: string | null;
};

type DeviceCalendarRow = {
  id: string;
  title: string;
  source: string | null;
  color: string | null;
  selected: number;
};

type DeviceEventRow = {
  id: string;
  device_event_id: string;
  calendar_id: string;
  title: string;
  location: string | null;
  notes: string | null;
  starts_at: string;
  ends_at: string;
  all_day: number;
  timezone: string | null;
  status: string | null;
};

const DAY_MS = 24 * 60 * 60 * 1000;

/** How far around today the cache is allowed to grow. */
const CACHE_BACK_DAYS = 62;
const CACHE_FORWARD_DAYS = 186;

function isSupported() {
  return Platform.OS === "ios" || Platform.OS === "android";
}

function mapCalendar(row: DeviceCalendarRow): DeviceCalendar {
  return {
    id: row.id,
    title: row.title,
    source: row.source,
    color: row.color,
    selected: row.selected === 1,
  };
}

function mapEvent(row: DeviceEventRow): DeviceEvent {
  return {
    id: row.id,
    deviceEventId: row.device_event_id,
    calendarId: row.calendar_id,
    title: row.title,
    location: row.location,
    notes: row.notes,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    allDay: row.all_day === 1,
    timezone: row.timezone,
    status: row.status,
  };
}

function toIso(value: string | Date) {
  return new Date(value).toISOString();
}

export async function getCalendarPermission(): Promise<CalendarPermissionState> {
  if (!isSupported()) {
    return "unavailable";
  }

  try {
    const { status, granted } = await Calendar.getCalendarPermissions();

    if (granted || status === "granted") {
      return "granted";
    }

    return status === "denied" ? "denied" : "undetermined";
  } catch {
    // Expo Go and other builds without the native module land here.
    return "unavailable";
  }
}

export async function requestCalendarPermission(): Promise<CalendarPermissionState> {
  if (!isSupported()) {
    return "unavailable";
  }

  try {
    const { status, granted } = await Calendar.requestCalendarPermissions();

    if (granted || status === "granted") {
      return "granted";
    }

    return status === "denied" ? "denied" : "undetermined";
  } catch {
    return "unavailable";
  }
}

export async function listDeviceCalendars(): Promise<DeviceCalendar[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<DeviceCalendarRow>(
    "SELECT * FROM device_calendars ORDER BY title COLLATE NOCASE",
  );

  return rows.map(mapCalendar);
}

/**
 * Copy the device's calendar list into the local table and return it.
 *
 * Calendars keep their previous selection; new ones start selected so
 * the first import shows something. Calendars deleted on the device are
 * removed from the cache.
 */
export async function refreshDeviceCalendars(): Promise<DeviceCalendar[]> {
  if (!isSupported()) {
    return [];
  }

  const calendars = await Calendar.getCalendars(Calendar.EntityTypes.EVENT);
  const db = await getDatabase();
  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    for (const calendar of calendars) {
      await db.runAsync(
        `INSERT INTO device_calendars
           (id, title, source, color, selected, synced_at)
         VALUES (?, ?, ?, ?, 1, ?)
         ON CONFLICT(id) DO UPDATE SET
           title = excluded.title,
           source = excluded.source,
           color = excluded.color,
           synced_at = excluded.synced_at`,
        calendar.id,
        calendar.title,
        calendar.source?.name ?? null,
        calendar.color ?? null,
        now,
      );
    }

    if (calendars.length === 0) {
      await db.runAsync("DELETE FROM device_calendars");
    } else {
      const placeholders = calendars.map(() => "?").join(", ");
      await db.runAsync(
        `DELETE FROM device_calendars WHERE id NOT IN (${placeholders})`,
        ...calendars.map((calendar) => calendar.id),
      );
    }
  });

  return listDeviceCalendars();
}

export async function setDeviceCalendarSelected(
  id: string,
  selected: boolean,
) {
  const db = await getDatabase();
  await db.runAsync(
    "UPDATE device_calendars SET selected = ? WHERE id = ?",
    selected ? 1 : 0,
    id,
  );
}

/**
 * Re-read the device events overlapping `[startIso, endIso)` into the
 * cache, then prune the cache to the rolling window.
 *
 * Replacing the range (instead of merging) means events moved or
 * deleted on the device disappear from Timae on the next refresh.
 */
export async function refreshDeviceEvents(
  startIso: string,
  endIso: string,
): Promise<DeviceEvent[]> {
  if (!isSupported()) {
    return [];
  }

  const db = await getDatabase();
  const selected = await db.getAllAsync<{ id: string }>(
    "SELECT id FROM device_calendars WHERE selected = 1",
  );

  let events: Calendar.ExpoCalendarEvent[] = [];

  if (selected.length > 0) {
    events = await Calendar.listEvents(
      selected.map((calendar) => calendar.id),
      new Date(startIso),
      new Date(endIso),
    );
  }

  const cachedAt = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      "DELETE FROM device_events WHERE starts_at < ? AND ends_at > ?",
      endIso,
      startIso,
    );

    for (const event of events) {
      const startsAt = toIso(event.startDate);
      const endsAt = toIso(event.endDate);
      // Recurring instances can share a device id, so the cache key
      // includes the instance start.
      const id = `${event.id}|${startsAt}`;

      await db.runAsync(
        `INSERT OR REPLACE INTO device_events
           (id, device_event_id, calendar_id, title, location, notes,
            starts_at, ends_at, all_day, timezone, status, cached_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        id,
        event.id,
        event.calendarId,
        event.title ?? "",
        event.location ?? null,
        event.notes ?? null,
        startsAt,
        endsAt,
        event.allDay ? 1 : 0,
        event.timeZone ?? null,
        event.status ?? null,
        cachedAt,
      );
    }

    const now = Date.now();
    const back = new Date(now - CACHE_BACK_DAYS * DAY_MS).toISOString();
    const forward = new Date(now + CACHE_FORWARD_DAYS * DAY_MS).toISOString();

    await db.runAsync(
      "DELETE FROM device_events WHERE ends_at < ? OR starts_at > ?",
      back,
      forward,
    );
  });

  return listCachedDeviceEvents(startIso, endIso);
}

export async function listCachedDeviceEvents(
  startIso: string,
  endIso: string,
): Promise<DeviceEvent[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<DeviceEventRow>(
    `SELECT * FROM device_events
     WHERE starts_at < ? AND ends_at > ?
     ORDER BY starts_at ASC`,
    endIso,
    startIso,
  );

  return rows.map(mapEvent);
}

/** Drop the cache when calendar access is turned off or deselected. */
export async function clearDeviceEventCache() {
  const db = await getDatabase();
  await db.runAsync("DELETE FROM device_events");
}
