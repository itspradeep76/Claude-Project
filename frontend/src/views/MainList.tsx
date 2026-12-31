import { useSearchParams } from "react-router-dom";
import type { TodoAction } from "../api/todos";
import { CountsBar } from "../components/CountsBar";
import { EmptyState } from "../components/EmptyState";
import { ErrorBanner } from "../components/ErrorBanner";
import { FilterTabs } from "../components/FilterTabs";
import { useArchivedToast } from "../components/Toast";
import { TodoList } from "../components/TodoList";
import { useTodoActions } from "../hooks/useTodoActions";
import { useTodos } from "../hooks/useTodos";
import type { Filter, Todo } from "../types/todo";

const EMPTY: Record<Filter, string> = {
  all: "You have no to-dos yet. Add your first one to get started.",
  active: "Nothing outstanding. You're all caught up!",
  completed: "No completed to-dos yet.",
};

export function MainList() {
  const [params] = useSearchParams();
  const param = params.get("filter");
  const filter: Filter = param === "active" || param === "completed" ? param : "all";
  const { data, error, loading, reload } = useTodos(filter);
  const actions = useTodoActions(reload);
  const showArchived = useArchivedToast();

  const onAction = async (todo: Todo, action: TodoAction) => {
    if ((await actions.run(todo.id, action)) && action === "archive") showArchived(todo.id);
  };

  return (
    <>
      <h1>Your To-Dos</h1>
      {data && <CountsBar counts={data.counts} />}
      <FilterTabs selected={filter} />
      {error && <ErrorBanner error={error} onRetry={() => void reload()} />}
      {actions.error && actions.error.code !== error?.code && (
        <ErrorBanner error={actions.error} onRetry={() => void reload()} />
      )}
      {!data && loading && <p>Loading…</p>}
      {data && data.items.length > 0 && (
        <TodoList todos={data.items} busy={actions.busy} onAction={onAction} />
      )}
      {data && data.items.length === 0 && !error && <EmptyState message={EMPTY[filter]} />}
    </>
  );
}
