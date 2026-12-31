import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { ErrorBanner } from "../components/ErrorBanner";
import { StatusLabel } from "../components/StatusLabel";
import { useArchivedToast } from "../components/Toast";
import { useTodoActions } from "../hooks/useTodoActions";
import { useTodo } from "../hooks/useTodos";
import { formatDate } from "../utils/date";

export function TodoDetail() {
  const { id = "" } = useParams();
  // Keyed so that action errors from one to-do never show on another.
  return <Detail key={id} id={id} />;
}

function Detail({ id }: { id: string }) {
  const { data: todo, error, loading, reload } = useTodo(id);
  const actions = useTodoActions(reload);
  const showArchived = useArchivedToast();
  const navigate = useNavigate();
  const notice = (useLocation().state as { notice?: string } | null)?.notice;
  const busy = actions.busy.has(id);

  const archive = async () => {
    if (await actions.run(id, "archive")) {
      showArchived(id);
      navigate("/");
    }
  };

  return (
    <>
      {notice && (
        <div className="banner" role="alert">
          <p>{notice}</p>
        </div>
      )}
      {error && <ErrorBanner error={error} onRetry={() => void reload()} />}
      {actions.error && actions.error.code !== error?.code && (
        <ErrorBanner error={actions.error} onRetry={() => void reload()} />
      )}
      {!todo && loading && <p>Loading…</p>}
      {todo && (
        <article className={todo.is_completed ? "detail done" : "detail"}>
          <h1 className="item-title">{todo.title}</h1>
          <p className="meta">
            <StatusLabel todo={todo} />
            {todo.is_archived && <span className="label">Archived</span>}
          </p>
          <p className="description">{todo.description}</p>
          <dl>
            <dt>Due Date</dt>
            <dd>{formatDate(todo.due_date)}</dd>
            <dt>Status</dt>
            <dd>{todo.is_completed ? "Completed" : "Not completed"}</dd>
            <dt>Created On</dt>
            <dd>{formatDate(todo.created_on)}</dd>
            {todo.completed_on && (
              <>
                <dt>Completed On</dt>
                <dd>{formatDate(todo.completed_on)}</dd>
              </>
            )}
            {todo.archived_on && (
              <>
                <dt>Archived On</dt>
                <dd>{formatDate(todo.archived_on)}</dd>
              </>
            )}
          </dl>
          <div className="actions">
            {todo.is_archived ? (
              <button type="button" disabled={busy} onClick={() => actions.run(id, "restore")}>
                Restore
              </button>
            ) : (
              <>
                <Link to={`/todos/${todo.id}/edit`} className="button">
                  Edit
                </Link>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => actions.run(id, todo.is_completed ? "incomplete" : "complete")}
                >
                  {todo.is_completed ? "Mark not complete" : "Mark complete"}
                </button>
                <button type="button" disabled={busy} onClick={archive}>
                  Archive
                </button>
              </>
            )}
          </div>
        </article>
      )}
    </>
  );
}
