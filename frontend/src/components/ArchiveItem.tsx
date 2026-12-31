import { Link } from "react-router-dom";
import type { Todo } from "../types/todo";
import { formatDate } from "../utils/date";

interface Props {
  todo: Todo;
  busy: boolean;
  onRestore: (todo: Todo) => void;
}

export function ArchiveItem({ todo, busy, onRestore }: Props) {
  return (
    <li className={todo.is_completed ? "item done" : "item"}>
      <div className="item-body">
        <h2 className="item-title">
          <Link to={`/todos/${todo.id}`}>{todo.title}</Link>
        </h2>
        <p className="meta">
          <span>Due {formatDate(todo.due_date)}</span>
          <span>{todo.is_completed ? "Completed" : "Not completed"}</span>
          {todo.archived_on && <span>Archived On {formatDate(todo.archived_on)}</span>}
        </p>
      </div>
      <div className="actions">
        <button
          type="button"
          disabled={busy}
          aria-label={`Restore: ${todo.title}`}
          onClick={() => onRestore(todo)}
        >
          Restore
        </button>
      </div>
    </li>
  );
}
