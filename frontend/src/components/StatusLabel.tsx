import type { Todo } from "../types/todo";

export function StatusLabel({ todo }: { todo: Todo }) {
  if (todo.is_completed) return <span className="label completed">Completed</span>;
  if (todo.due_status === "overdue") return <span className="label overdue">Overdue</span>;
  if (todo.due_status === "due_today") return <span className="label due-today">Due Today</span>;
  return null;
}
