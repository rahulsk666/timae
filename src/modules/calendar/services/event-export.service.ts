import * as Calendar from "expo-calendar";
import { Platform } from "react-native";

import type { CalendarEvent } from "../schema/event.types";
import { getCalendarPermission } from "./device-calendar.service";

/**
 * One-way export of a Timae event into the device calendar.
 *
 * The device copy is a convenience mirror: Timae stays the source of
 * truth and remembers the device event id locally (never synced).
 */

export type DeviceExportLink = {
  deviceEventId: string;
  deviceCalendarId: string;
};

async function pickWritableCalendar() {
  if (Platform.OS === "ios") {
    try {
      const calendar = Calendar.getDefaultCalendarSync();

      if (calendar?.allowsModifications) {
        return calendar;
      }
    } catch {
      // Fall through to scanning the calendar list.
    }
  }

  const calendars = await Calendar.getCalendars(Calendar.EntityTypes.EVENT);

  return calendars.find((calendar) => calendar.allowsModifications) ?? null;
}

function eventDetails(event: CalendarEvent) {
  return {
    title: event.title,
    startDate: new Date(event.startsAt),
    endDate: new Date(event.endsAt),
    allDay: event.allDay,
    location: event.location ?? undefined,
    notes: event.description ?? undefined,
    alarms:
      event.reminderMinutes != null
        ? [{ relativeOffset: -event.reminderMinutes }]
        : [],
  };
}

export async function exportEventToDevice(
  event: CalendarEvent,
): Promise<DeviceExportLink> {
  const permission = await getCalendarPermission();

  if (permission !== "granted") {
    throw new Error("Calendar access is off");
  }

  // Keep an existing mirror in sync instead of creating duplicates.
  if (event.deviceEventId) {
    try {
      const existing = await Calendar.ExpoCalendarEvent.get(
        event.deviceEventId,
      );
      await existing.update(eventDetails(event));

      return {
        deviceEventId: existing.id,
        deviceCalendarId: existing.calendarId,
      };
    } catch {
      // The device copy was deleted; create a fresh one below.
    }
  }

  const calendar = await pickWritableCalendar();

  if (!calendar) {
    throw new Error("No writable calendar on this device");
  }

  const created = await calendar.createEvent(eventDetails(event));

  return {
    deviceEventId: created.id,
    deviceCalendarId: created.calendarId,
  };
}

export async function removeExportedDeviceEvent(deviceEventId: string) {
  try {
    const existing = await Calendar.ExpoCalendarEvent.get(deviceEventId);
    await existing.delete();
  } catch {
    // Already gone, or the app may no longer read that calendar.
  }
}
