export type DueStatus = "overdue" | "due_today" | null;
export type Filter = "all" | "active" | "completed";

export interface Todo {
  id: string;
  title: string;
  description: string;
  due_date: string; // YYYY-MM-DD
  is_completed: boolean;
  is_archived: boolean;
  created_on: string;
  completed_on: string | null;
  archived_on: string | null;
  due_status: DueStatus;
}

export type TodoInput = Pick<Todo, "title" | "description" | "due_date">;
export interface Counts {
  active: number;
  completed: number;
  overdue: number;
}
export interface TodoListResponse {
  items: Todo[];
  counts: Counts;
}
export interface ArchivePage {
  items: Todo[];
  next_cursor: string | null;
}
export interface ApiError {
  code: string;
  message: string;
  fields?: Partial<Record<keyof TodoInput, string>>;
}
