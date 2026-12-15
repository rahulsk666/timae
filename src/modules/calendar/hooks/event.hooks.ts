import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useEffect } from "react";

import { useAuthState } from "@/modules/auth/hooks/auth.hook";
import { reconcileLocalNotifications } from "@/modules/notifications/services/notification.service";

import type {
  CalendarEvent,
  CreateEventInput,
  UpdateEventInput,
} from "../schema/event.types";
import { eventRepository } from "../repository/event.repository";
import {
  cancelEventReminder,
  scheduleEventReminder,
} from "../services/event-reminder.service";

export const eventKeys = {
  all: ["events"] as const,
  workspace: (cloudUserId: string | null) =>
    ["events", cloudUserId ?? "guest"] as const,
  upcoming: (cloudUserId: string | null, fromIso: string) =>
    ["events", cloudUserId ?? "guest", "upcoming", fromIso] as const,
  range: (cloudUserId: string | null, startIso: string, endIso: string) =>
    ["events", cloudUserId ?? "guest", "range", startIso, endIso] as const,
};

/**
 * Upcoming events, judged from the start of today. Events that began
 * earlier but are still running are included by the repository.
 */
export function useUpcomingEvents(fromIso: string) {
  const { userId } = useAuthState();

  return useQuery({
    queryKey: eventKeys.upcoming(userId, fromIso),
    queryFn: () => eventRepository.listUpcoming(userId, fromIso),
  });
}

/** Events overlapping a range, used by the month grid and its agenda. */
export function useEventsInRange(startIso: string, endIso: string) {
  const { userId } = useAuthState();

  return useQuery({
    queryKey: eventKeys.range(userId, startIso, endIso),
    queryFn: () => eventRepository.listInRange(userId, startIso, endIso),
  });
}

export function useCreateEvent() {
  const { userId } = useAuthState();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateEventInput) =>
      eventRepository.create(userId, input),
    onSuccess: (event) => {
      queryClient.invalidateQueries({
        queryKey: eventKeys.workspace(userId),
      });
      void scheduleEventReminder(event);
    },
  });
}

export function useUpdateEvent() {
  const { userId } = useAuthState();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      input,
    }: {
      id: string;
      input: UpdateEventInput;
    }) => eventRepository.update(id, input),
    onSuccess: (event) => {
      queryClient.invalidateQueries({
        queryKey: eventKeys.workspace(userId),
      });

      if (event) {
        void scheduleEventReminder(event);
      }
    },
  });
}

export function useDeleteEvent() {
  const { userId } = useAuthState();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => eventRepository.remove(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({
        queryKey: eventKeys.workspace(userId),
      });

      const queries = queryClient.getQueriesData<CalendarEvent[]>({
        queryKey: eventKeys.workspace(userId),
      });
      const snapshots = queries.map(
        ([key, data]) => [key, data] as const,
      );

      queryClient.setQueriesData<CalendarEvent[]>(
        { queryKey: eventKeys.workspace(userId) },
        (events) => events?.filter((event) => event.id !== id),
      );

      return { snapshots };
    },
    onError: (_error, _id, context) => {
      for (const [key, data] of context?.snapshots ?? []) {
        queryClient.setQueryData(key, data);
      }
    },
    onSuccess: (_data, id) => {
      void cancelEventReminder(id);
    },
    onSettled: () => {
      queryClient.invalidateQueries({
        queryKey: eventKeys.workspace(userId),
      });
    },
  });
}

/**
 * Rebuild OS reminders from local events when the calendar opens.
 * Idempotent and silent unless notifications are already allowed.
 */
export function useEventReminderReconciliation() {
  const { userId } = useAuthState();

  useEffect(() => {
    if (!userId) {
      return;
    }

    void reconcileLocalNotifications(userId);
  }, [userId]);
}
