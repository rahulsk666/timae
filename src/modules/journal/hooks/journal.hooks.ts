import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { useAuthState } from "@/modules/auth/hooks/auth.hook";

import type {
  CreateJournalEntryInput,
  JournalEntry,
  UpdateJournalEntryInput,
} from "../schema/journal.types";
import { journalRepository } from "../repository/journal.repository";

export const journalKeys = {
  all: ["journal"] as const,
  workspace: (cloudUserId: string | null) =>
    ["journal", cloudUserId ?? "guest"] as const,
  recent: (cloudUserId: string | null) =>
    ["journal", cloudUserId ?? "guest", "recent"] as const,
};

export function useRecentJournalEntries() {
  const { userId } = useAuthState();

  return useQuery({
    queryKey: journalKeys.recent(userId),
    queryFn: () => journalRepository.listRecent(userId),
  });
}

export function useCreateJournalEntry() {
  const { userId } = useAuthState();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateJournalEntryInput) =>
      journalRepository.create(userId, input),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: journalKeys.workspace(userId),
      });
    },
  });
}

export function useUpdateJournalEntry() {
  const { userId } = useAuthState();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      input,
    }: {
      id: string;
      input: UpdateJournalEntryInput;
    }) => journalRepository.update(id, input),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: journalKeys.workspace(userId),
      });
    },
  });
}

export function useDeleteJournalEntry() {
  const { userId } = useAuthState();
  const queryClient = useQueryClient();
  const queryKey = journalKeys.recent(userId);

  return useMutation({
    mutationFn: (id: string) => journalRepository.remove(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey });

      const previous = queryClient.getQueryData<JournalEntry[]>(queryKey);

      queryClient.setQueryData<JournalEntry[]>(queryKey, (entries) =>
        entries?.filter((entry) => entry.id !== id),
      );

      return { previous };
    },
    onError: (_error, _id, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKey, context.previous);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({
        queryKey: journalKeys.workspace(userId),
      });
    },
  });
}
