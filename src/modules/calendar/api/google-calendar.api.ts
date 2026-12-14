import { getGoogleAccessToken } from "../services/google-auth.service";

/**
 * Minimal Google Calendar REST client.
 *
 * Every call goes through the access token from the auth service, which
 * refreshes it from the SecureStore refresh token when needed.
 */

const BASE_URL = "https://www.googleapis.com/calendar/v3";

export class GoogleApiError extends Error {
  status: number;

  constructor(status: number) {
    super(`Google Calendar request failed (${status})`);
    this.status = status;
  }
}

export type GoogleCalendarSummary = {
  id: string;
  summary: string;
  color: string | null;
  primary: boolean;
  accessRole: string;
};

export type GoogleEventTime = {
  date?: string;
  dateTime?: string;
  timeZone?: string;
};

export type GoogleEventItem = {
  id: string;
  status?: string;
  summary?: string;
  location?: string;
  description?: string;
  start?: GoogleEventTime;
  end?: GoogleEventTime;
  updated?: string;
  etag?: string;
  recurringEventId?: string;
  originalStartTime?: GoogleEventTime;
};

export type GoogleEventsPage = {
  items: GoogleEventItem[];
  nextPageToken?: string;
  nextSyncToken?: string;
};

type CalendarListResponse = {
  items?: {
    id?: string;
    summary?: string;
    backgroundColor?: string;
    primary?: boolean;
    accessRole?: string;
    deleted?: boolean;
  }[];
};

async function authorizedFetch(path: string, init?: RequestInit) {
  const token = await getGoogleAccessToken();

  if (!token) {
    throw new Error("Not connected to Google Calendar");
  }

  const response = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    throw new GoogleApiError(response.status);
  }

  return response;
}

export async function listGoogleCalendars(): Promise<
  GoogleCalendarSummary[]
> {
  const response = await authorizedFetch("/users/me/calendarList");
  const data = (await response.json()) as CalendarListResponse;

  return (data.items ?? [])
    .filter((item) => item.id && !item.deleted)
    .map((item) => ({
      id: item.id as string,
      summary: item.summary ?? item.id ?? "Calendar",
      color: item.backgroundColor ?? null,
      primary: item.primary ?? false,
      accessRole: item.accessRole ?? "reader",
    }));
}

/**
 * One page of events. With a `syncToken` Google returns every change
 * since that token (including cancellations); without one, the call is a
 * windowed full sync and must not pass a token in the same request.
 */
export async function listGoogleEvents(params: {
  calendarId: string;
  syncToken?: string | null;
  pageToken?: string;
  timeMin?: string;
  timeMax?: string;
}): Promise<GoogleEventsPage> {
  const search = new URLSearchParams();
  search.set("singleEvents", "true");
  search.set("showDeleted", "true");
  search.set("maxResults", "2500");

  if (params.syncToken) {
    search.set("syncToken", params.syncToken);
  } else {
    search.set("orderBy", "startTime");

    if (params.timeMin) {
      search.set("timeMin", params.timeMin);
    }

    if (params.timeMax) {
      search.set("timeMax", params.timeMax);
    }
  }

  if (params.pageToken) {
    search.set("pageToken", params.pageToken);
  }

  const response = await authorizedFetch(
    `/calendars/${encodeURIComponent(params.calendarId)}/events?${search.toString()}`,
  );

  const data = (await response.json()) as GoogleEventsPage;

  return {
    items: data.items ?? [],
    nextPageToken: data.nextPageToken,
    nextSyncToken: data.nextSyncToken,
  };
}

export type GoogleEventInput = {
  summary: string;
  description?: string;
  location?: string;
  start: { dateTime: string; timeZone?: string };
  end: { dateTime: string; timeZone?: string };
};

export async function getGoogleEvent(
  calendarId: string,
  eventId: string,
): Promise<GoogleEventItem> {
  const response = await authorizedFetch(
    `/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`,
  );

  return (await response.json()) as GoogleEventItem;
}

export async function insertGoogleEvent(
  calendarId: string,
  body: GoogleEventInput,
): Promise<GoogleEventItem> {
  const response = await authorizedFetch(
    `/calendars/${encodeURIComponent(calendarId)}/events`,
    { method: "POST", body: JSON.stringify(body) },
  );

  return (await response.json()) as GoogleEventItem;
}

export async function patchGoogleEvent(
  calendarId: string,
  eventId: string,
  body: Partial<GoogleEventInput>,
): Promise<GoogleEventItem> {
  const response = await authorizedFetch(
    `/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`,
    { method: "PATCH", body: JSON.stringify(body) },
  );

  return (await response.json()) as GoogleEventItem;
}

export async function deleteGoogleEvent(
  calendarId: string,
  eventId: string,
): Promise<void> {
  await authorizedFetch(
    `/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`,
    { method: "DELETE" },
  );
}
