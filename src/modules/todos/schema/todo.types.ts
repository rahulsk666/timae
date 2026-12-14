import type { SyncRecord } from "@/db/types";

export type Todo = SyncRecord & {
  title: string;
  notes: string | null;
  /** Local calendar day the todo belongs to (`yyyy-MM-dd`). */
  dueDate: string;
  completedAt: string | null;
  priority: number;
  position: number;
};

export type CreateTodoInput = {
  title: string;
  notes?: string | null;
  dueDate?: string;
  priority?: number;
};

export type UpdateTodoInput = Partial<
  Pick<Todo, "title" | "notes" | "dueDate" | "priority" | "position">
> & {
  completedAt?: string | null;
};
