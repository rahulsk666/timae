import { todoLocalRepository } from "./todo.local.repository";
import type { TodoRepository } from "./todo.interface";

export const todoRepository: TodoRepository = todoLocalRepository;
