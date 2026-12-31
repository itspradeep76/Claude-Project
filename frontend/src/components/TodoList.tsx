import type { Todo } from "../types/todo";
import { TodoItem } from "./TodoItem";

interface Props {
  todos: Todo[];
  busy: ReadonlySet<string>;
  onAction: React.ComponentProps<typeof TodoItem>["onAction"];
}

export function TodoList({ todos, busy, onAction }: Props) {
  return (
    <ul className="list">
      {todos.map((todo) => (
        <TodoItem key={todo.id} todo={todo} busy={busy.has(todo.id)} onAction={onAction} />
      ))}
    </ul>
  );
}
