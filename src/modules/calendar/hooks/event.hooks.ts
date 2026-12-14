import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { useAuthState } from "@/modules/auth/hooks/auth.hook";

import type {
  CalendarEvent,
  CreateEventInput,
  UpdateEventInput,
} from "../schema/event.types";
import { eventRepository } from "../repository/event.repository";

export const eventKeys = {
  all: ["events"] as const,
  workspace: (cloudUserId: string | null) =>
    ["events", cloudUserId ?? "guest"] as const,
  upcoming: (cloudUserId: string | null, fromIso: string) =>
    ["events", cloudUserId ?? "guest", "upcoming", fromIso] as const,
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

export function useCreateEvent() {
  const { userId } = useAuthState();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateEventInput) =>
      eventRepository.create(userId, input),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: eventKeys.workspace(userId),
      });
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
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: eventKeys.workspace(userId),
      });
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
    onSettled: () => {
      queryClient.invalidateQueries({
        queryKey: eventKeys.workspace(userId),
      });
    },
  });
}
