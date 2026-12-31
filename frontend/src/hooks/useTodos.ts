import { getTodo, listTodos } from "../api/todos";
import type { Filter } from "../types/todo";
import { useResource } from "./useResource";

export const useTodos = (filter: Filter) =>
  useResource(filter, (signal) => listTodos(filter, signal));

export const useTodo = (id: string) => useResource(id, (signal) => getTodo(id, signal));
