import type { SyncRecord } from "@/db/types";

export type EventStatus = "confirmed" | "tentative" | "cancelled";

export type CalendarEvent = SyncRecord & {
  title: string;
  description: string | null;
  location: string | null;
  startsAt: string;
  endsAt: string;
  allDay: boolean;
  timezone: string;
  status: EventStatus;
  reminderMinutes: number | null;
  /** The device-calendar copy, when this event was exported. */
  deviceEventId: string | null;
  deviceCalendarId: string | null;
  /** The Google Calendar mirror, when this event was exported. */
  googleEventId: string | null;
  googleCalendarId: string | null;
  googleEtag: string | null;
  googleUpdatedAt: string | null;
};

export type CreateEventInput = {
  title: string;
  description?: string | null;
  location?: string | null;
  startsAt: string;
  endsAt: string;
  allDay?: boolean;
  timezone?: string;
  status?: EventStatus;
  reminderMinutes?: number | null;
};

export type UpdateEventInput = Partial<
  Pick<
    CalendarEvent,
    | "title"
    | "description"
    | "location"
    | "startsAt"
    | "endsAt"
    | "allDay"
    | "timezone"
    | "status"
    | "reminderMinutes"
  >
>;
