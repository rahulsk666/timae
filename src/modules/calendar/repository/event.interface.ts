import type {
  CalendarEvent,
  CreateEventInput,
  UpdateEventInput,
} from "../schema/event.types";

export type EventRepository = {
  listUpcoming(
    cloudUserId: string | null,
    fromIso: string,
    limit?: number,
  ): Promise<CalendarEvent[]>;
  listInRange(
    cloudUserId: string | null,
    startIso: string,
    endIso: string,
  ): Promise<CalendarEvent[]>;
  create(
    cloudUserId: string | null,
    input: CreateEventInput,
  ): Promise<CalendarEvent>;
  update(
    id: string,
    input: UpdateEventInput,
  ): Promise<CalendarEvent | null>;
  /** Remember which device-calendar event mirrors this one. */
  setDeviceLink(
    id: string,
    link: { deviceEventId: string | null; deviceCalendarId: string | null },
  ): Promise<void>;
  /** Remember the Google Calendar mirror; this part syncs. */
  setGoogleLink(
    id: string,
    link: {
      googleEventId: string | null;
      googleCalendarId: string | null;
      googleEtag: string | null;
      googleUpdatedAt: string | null;
    },
  ): Promise<void>;
  remove(id: string): Promise<void>;
};
