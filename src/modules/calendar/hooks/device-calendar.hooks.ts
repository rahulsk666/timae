import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  getCalendarPermission,
  refreshDeviceCalendars,
  refreshDeviceEvents,
  requestCalendarPermission,
  setDeviceCalendarSelected,
} from "../services/device-calendar.service";

export const calendarPermissionKey = ["calendar-permission"] as const;
export const deviceCalendarsKey = ["device-calendars"] as const;
export const deviceEventsKey = ["device-events"] as const;

export function useCalendarPermission() {
  return useQuery({
    queryKey: calendarPermissionKey,
    queryFn: getCalendarPermission,
    staleTime: 60_000,
  });
}

export function useRequestCalendarPermission() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: requestCalendarPermission,
    onSuccess: (state) => {
      queryClient.setQueryData(calendarPermissionKey, state);

      if (state === "granted") {
        queryClient.invalidateQueries({ queryKey: deviceCalendarsKey });
      }
    },
  });
}

/**
 * Device calendars with their keep/toggle state. Enabled only after
 * permission is granted; the first fetch also copies the device list
 * into the local table.
 */
export function useDeviceCalendars(enabled: boolean) {
  return useQuery({
    queryKey: deviceCalendarsKey,
    queryFn: refreshDeviceCalendars,
    enabled,
    staleTime: 60_000,
  });
}

/**
 * Events for the visible month: refresh the rolling cache from the
 * device, then return what the cache holds for the range.
 */
export function useDeviceMonthEvents(
  startIso: string,
  endIso: string,
  enabled: boolean,
) {
  return useQuery({
    queryKey: [...deviceEventsKey, startIso, endIso],
    queryFn: () => refreshDeviceEvents(startIso, endIso),
    enabled,
    staleTime: 60_000,
  });
}

export function useToggleDeviceCalendar() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      selected,
    }: {
      id: string;
      selected: boolean;
    }) => setDeviceCalendarSelected(id, selected),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: deviceCalendarsKey });
      // Unselected calendars must disappear from the agenda and dots.
      queryClient.invalidateQueries({ queryKey: deviceEventsKey });
    },
  });
}
