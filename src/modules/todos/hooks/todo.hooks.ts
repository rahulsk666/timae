import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { todayKey } from "@/lib/date";
import { useAuthState } from "@/modules/auth/hooks/auth.hook";
import {
  cancelTodoReminder,
  scheduleTodoReminder,
} from "@/modules/notifications/services/notification.service";

import type { CreateTodoInput, Todo } from "../schema/todo.types";
import { todoRepository } from "../repository/todo.repository";

export const todoKeys = {
  all: ["todos"] as const,
  workspace: (cloudUserId: string | null) =>
    ["todos", cloudUserId ?? "guest"] as const,
  today: (cloudUserId: string | null, day: string) =>
    ["todos", cloudUserId ?? "guest", "today", day] as const,
};

export function useTodayTodos() {
  const { userId } = useAuthState();
  const day = todayKey();

  return useQuery({
    queryKey: todoKeys.today(userId, day),
    queryFn: () => todoRepository.listToday(userId, day),
  });
}

export function useCreateTodo() {
  const { userId } = useAuthState();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateTodoInput) =>
      todoRepository.create(userId, input),
    onSuccess: (todo) => {
      queryClient.invalidateQueries({
        queryKey: todoKeys.workspace(userId),
      });

      // Silent: the permission prompt belongs to Settings, not to
      // creating a todo.
      void scheduleTodoReminder(todo, { requestPermission: false });
    },
  });
}

export function useToggleTodo() {
  const { userId } = useAuthState();
  const queryClient = useQueryClient();
  const day = todayKey();
  const queryKey = todoKeys.today(userId, day);

  return useMutation({
    mutationFn: ({ id }: { id: string; completed: boolean }) =>
      todoRepository.setCompleted(id, true),
    onMutate: async ({ id }) => {
      await queryClient.cancelQueries({ queryKey });

      const previous = queryClient.getQueryData<Todo[]>(queryKey);

      // Completing removes the row from Today immediately; the
      // repository write and invalidation follow in the background.
      queryClient.setQueryData<Todo[]>(queryKey, (todos) =>
        todos?.filter((todo) => todo.id !== id),
      );

      return { previous };
    },
    onError: (_error, _input, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKey, context.previous);
      }
    },
    onSuccess: (todo) => {
      if (todo?.completedAt) {
        void cancelTodoReminder(todo.id);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({
        queryKey: todoKeys.workspace(userId),
      });
    },
  });
}

export function useDeleteTodo() {
  const { userId } = useAuthState();
  const queryClient = useQueryClient();
  const day = todayKey();
  const queryKey = todoKeys.today(userId, day);

  return useMutation({
    mutationFn: (id: string) => todoRepository.remove(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey });

      const previous = queryClient.getQueryData<Todo[]>(queryKey);

      queryClient.setQueryData<Todo[]>(queryKey, (todos) =>
        todos?.filter((todo) => todo.id !== id),
      );

      return { previous };
    },
    onError: (_error, _id, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKey, context.previous);
      }
    },
    onSuccess: (_data, id) => {
      void cancelTodoReminder(id);
    },
    onSettled: () => {
      queryClient.invalidateQueries({
        queryKey: todoKeys.workspace(userId),
      });
    },
  });
}
