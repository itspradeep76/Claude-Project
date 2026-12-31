import type { ArchivePage, Filter, Todo, TodoInput, TodoListResponse } from "../types/todo";
import { request } from "./client";

const path = (id: string) => `/todos/${encodeURIComponent(id)}`;

export const listTodos = (filter: Filter, signal?: AbortSignal) =>
  request<TodoListResponse>(`/todos?filter=${filter}`, { signal });

export const getTodo = (id: string, signal?: AbortSignal) => request<Todo>(path(id), { signal });

export const createTodo = (input: TodoInput) =>
  request<Todo>("/todos", { method: "POST", body: input });

export const updateTodo = (id: string, input: TodoInput) =>
  request<Todo>(path(id), { method: "PUT", body: input });

export type TodoAction = "complete" | "incomplete" | "archive" | "restore";

export const runAction = (id: string, action: TodoAction) =>
  request<Todo>(`${path(id)}/${action}`, { method: "POST" });

export function listArchive(cursor: string | null, limit: number, signal?: AbortSignal) {
  const query = new URLSearchParams({ limit: String(limit) });
  if (cursor) query.set("cursor", cursor);
  return request<ArchivePage>(`/archive?${query}`, { signal });
}
