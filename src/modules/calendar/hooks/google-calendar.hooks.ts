import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  connectGoogleCalendar,
  disconnectGoogleCalendar,
  getGoogleAccountEmail,
  isGoogleCalendarConnected,
} from "../services/google-auth.service";
import {
  clearGoogleCalendarData,
  listStoredGoogleCalendars,
  refreshGoogleCalendars,
  setGoogleCalendarSelected,
} from "../services/google-calendar.service";
import {
  listCachedGoogleEvents,
  syncGoogleEvents,
} from "../services/google-event-sync.service";

export type GoogleConnection = {
  connected: boolean;
  email: string | null;
};

export const googleCalendarKeys = {
  all: ["google-calendar"] as const,
  connection: ["google-calendar", "connection"] as const,
  calendars: ["google-calendar", "calendars"] as const,
  events: ["google-calendar", "events"] as const,
};

async function readConnection(): Promise<GoogleConnection> {
  const connected = await isGoogleCalendarConnected();

  return {
    connected,
    email: connected ? await getGoogleAccountEmail() : null,
  };
}

export function useGoogleConnection() {
  return useQuery({
    queryKey: googleCalendarKeys.connection,
    queryFn: readConnection,
    staleTime: 30_000,
  });
}

export function useConnectGoogleCalendar() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: connectGoogleCalendar,
    onSuccess: (result) => {
      if (!result) {
        // Consent sheet dismissed; keep the previous state.
        return;
      }

      queryClient.invalidateQueries({ queryKey: googleCalendarKeys.all });
    },
  });
}

export function useDisconnectGoogleCalendar() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      await disconnectGoogleCalendar();
      await clearGoogleCalendarData();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: googleCalendarKeys.all });
    },
  });
}

/**
 * The Google calendar list, refreshed from Google when possible and
 * otherwise read from the local copy.
 */
export function useGoogleCalendars(enabled: boolean) {
  return useQuery({
    queryKey: googleCalendarKeys.calendars,
    queryFn: async () => {
      try {
        return await refreshGoogleCalendars();
      } catch (error) {
        const stored = await listStoredGoogleCalendars();

        if (stored.length > 0) {
          return stored;
        }

        throw error;
      }
    },
    enabled,
    staleTime: 60_000,
    retry: false,
  });
}

export function useToggleGoogleCalendar() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      selected,
    }: {
      id: string;
      selected: boolean;
    }) => setGoogleCalendarSelected(id, selected),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: googleCalendarKeys.calendars });
      queryClient.invalidateQueries({ queryKey: googleCalendarKeys.events });
    },
  });
}

/**
 * Google events for a range: sync incrementally first, then read the
 * cache. A failed sync still shows what was cached (for example offline).
 */
export function useGoogleMonthEvents(
  startIso: string,
  endIso: string,
  enabled: boolean,
) {
  return useQuery({
    queryKey: [...googleCalendarKeys.events, startIso, endIso],
    queryFn: async () => {
      try {
        await syncGoogleEvents();
      } catch {
        // Keep showing the cached events; Settings owns the connection
        // state and any reconnect prompt.
      }

      return listCachedGoogleEvents(startIso, endIso);
    },
    enabled,
    staleTime: 60_000,
  });
}
