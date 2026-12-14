import { getGoogleAccessToken } from "../services/google-auth.service";

/**
 * Minimal Google Calendar REST client.
 *
 * Every call goes through the access token from the auth service, which
 * refreshes it from the SecureStore refresh token when needed.
 */

const BASE_URL = "https://www.googleapis.com/calendar/v3";

export type GoogleCalendarSummary = {
  id: string;
  summary: string;
  color: string | null;
  primary: boolean;
  accessRole: string;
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

async function authorizedFetch(path: string) {
  const token = await getGoogleAccessToken();

  if (!token) {
    throw new Error("Not connected to Google Calendar");
  }

  const response = await fetch(`${BASE_URL}${path}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
  });

  if (response.status === 401) {
    throw new Error("Google Calendar authorization expired");
  }

  if (!response.ok) {
    throw new Error(`Google Calendar request failed (${response.status})`);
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
