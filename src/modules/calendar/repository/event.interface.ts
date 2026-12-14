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
  remove(id: string): Promise<void>;
};
