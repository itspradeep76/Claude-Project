import { Link } from "react-router-dom";
import type { TodoAction } from "../api/todos";
import type { Todo } from "../types/todo";
import { formatDate } from "../utils/date";
import { StatusLabel } from "./StatusLabel";

interface Props {
  todo: Todo;
  busy: boolean;
  onAction: (todo: Todo, action: TodoAction) => void;
}

export function TodoItem({ todo, busy, onAction }: Props) {
  return (
    <li className={todo.is_completed ? "item done" : "item"}>
      <div className="item-body">
        <h2 className="item-title">
          <Link to={`/todos/${todo.id}`}>{todo.title}</Link>
        </h2>
        <p className="preview">{todo.description.replace(/\s+/g, " ")}</p>
        <p className="meta">
          <span>Due {formatDate(todo.due_date)}</span>
          <StatusLabel todo={todo} />
        </p>
      </div>
      <div className="actions">
        <button
          type="button"
          disabled={busy}
          aria-label={`${todo.is_completed ? "Mark not complete" : "Mark complete"}: ${todo.title}`}
          onClick={() => onAction(todo, todo.is_completed ? "incomplete" : "complete")}
        >
          {todo.is_completed ? "Mark not complete" : "Mark complete"}
        </button>
        <button
          type="button"
          disabled={busy}
          aria-label={`Archive: ${todo.title}`}
          onClick={() => onAction(todo, "archive")}
        >
          Archive
        </button>
      </div>
    </li>
  );
}
