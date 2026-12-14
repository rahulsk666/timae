import {
  deleteGoogleEvent,
  getGoogleEvent,
  insertGoogleEvent,
  patchGoogleEvent,
  type GoogleEventInput,
  type GoogleEventItem,
} from "../api/google-calendar.api";
import type { CalendarEvent } from "../schema/event.types";
import { listStoredGoogleCalendars } from "./google-calendar.service";

/**
 * Push a Timae event into Google Calendar and remember the link.
 *
 * Before patching an already-linked event, the Google copy is fetched
 * and its etag compared with the one stored locally. If someone edited
 * it in Google Calendar, `GoogleStaleWriteError` is thrown instead of
 * silently overwriting their change.
 */

export type GoogleLink = {
  googleEventId: string | null;
  googleCalendarId: string | null;
  googleEtag: string | null;
  googleUpdatedAt: string | null;
};

export class GoogleStaleWriteError extends Error {
  remote: GoogleEventItem;

  constructor(remote: GoogleEventItem) {
    super("Google Calendar event changed since it was linked");
    this.remote = remote;
  }
}

async function writableCalendarId(preferred?: string | null) {
  const calendars = await listStoredGoogleCalendars();
  const writable = calendars.filter(
    (calendar) =>
      calendar.accessRole === "owner" || calendar.accessRole === "writer",
  );

  if (preferred && writable.some((calendar) => calendar.id === preferred)) {
    return preferred;
  }

  const target = writable.find((calendar) => calendar.primary) ?? writable[0];

  if (!target) {
    throw new Error("No writable Google calendar");
  }

  return target.id;
}

function eventBody(event: CalendarEvent): GoogleEventInput {
  const timeZone = event.timezone || undefined;

  return {
    summary: event.title,
    description: event.description ?? "",
    location: event.location ?? "",
    start: { dateTime: event.startsAt, timeZone },
    end: { dateTime: event.endsAt, timeZone },
  };
}

function toLink(calendarId: string, remote: GoogleEventItem): GoogleLink {
  return {
    googleEventId: remote.id,
    googleCalendarId: calendarId,
    googleEtag: remote.etag ?? null,
    googleUpdatedAt: remote.updated ?? null,
  };
}

function remoteChanged(event: CalendarEvent, remote: GoogleEventItem) {
  if (event.googleEtag && remote.etag) {
    return remote.etag !== event.googleEtag;
  }

  if (event.googleUpdatedAt && remote.updated) {
    return (
      new Date(remote.updated).getTime() !==
      new Date(event.googleUpdatedAt).getTime()
    );
  }

  return false;
}

export async function exportEventToGoogle(
  event: CalendarEvent,
  options: { force?: boolean } = {},
): Promise<GoogleLink> {
  if (event.googleEventId && event.googleCalendarId) {
    let remote: GoogleEventItem | null = null;

    try {
      remote = await getGoogleEvent(
        event.googleCalendarId,
        event.googleEventId,
      );
    } catch {
      // Deleted in Google Calendar: fall through and create a new copy.
      remote = null;
    }

    if (remote) {
      if (!options.force && remoteChanged(event, remote)) {
        throw new GoogleStaleWriteError(remote);
      }

      const patched = await patchGoogleEvent(
        event.googleCalendarId,
        event.googleEventId,
        eventBody(event),
      );

      return toLink(event.googleCalendarId, patched);
    }
  }

  const calendarId = await writableCalendarId(event.googleCalendarId);
  const created = await insertGoogleEvent(calendarId, eventBody(event));

  return toLink(calendarId, created);
}

/** Best-effort removal of the Google mirror (event deleted in Timae). */
export async function removeGoogleMirror(
  event: Pick<CalendarEvent, "googleEventId" | "googleCalendarId">,
) {
  if (!event.googleEventId || !event.googleCalendarId) {
    return;
  }

  try {
    await deleteGoogleEvent(event.googleCalendarId, event.googleEventId);
  } catch {
    // Already deleted, or the token lost access; nothing else to do.
  }
}
