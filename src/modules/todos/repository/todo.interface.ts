import type {
  CreateTodoInput,
  Todo,
  UpdateTodoInput,
} from "../schema/todo.types";

export type TodoRepository = {
  listToday(cloudUserId: string | null, today: string): Promise<Todo[]>;
  listForDay(cloudUserId: string | null, day: string): Promise<Todo[]>;
  create(cloudUserId: string | null, input: CreateTodoInput): Promise<Todo>;
  update(id: string, input: UpdateTodoInput): Promise<Todo | null>;
  setCompleted(id: string, completed: boolean): Promise<Todo | null>;
  remove(id: string): Promise<void>;
};
