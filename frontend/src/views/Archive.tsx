import { ArchiveItem } from "../components/ArchiveItem";
import { EmptyState } from "../components/EmptyState";
import { ErrorBanner } from "../components/ErrorBanner";
import { useArchive } from "../hooks/useArchive";
import { useTodoActions } from "../hooks/useTodoActions";

export function Archive() {
  const { data, error, loading, loadingMore, reload, loadMore } = useArchive();
  const actions = useTodoActions(reload);

  return (
    <>
      <h1>Archive</h1>
      {error && <ErrorBanner error={error} onRetry={() => void reload()} />}
      {actions.error && actions.error.code !== error?.code && (
        <ErrorBanner error={actions.error} onRetry={() => void reload()} />
      )}
      {!data && loading && <p>Loading…</p>}
      {data && data.items.length > 0 && (
        <ul className="list">
          {data.items.map((todo) => (
            <ArchiveItem
              key={todo.id}
              todo={todo}
              busy={actions.busy.has(todo.id)}
              onRestore={() => void actions.run(todo.id, "restore")}
            />
          ))}
        </ul>
      )}
      {data && data.items.length === 0 && !data.next_cursor && !error && (
        <EmptyState message="Nothing archived yet. Archived to-dos will appear here." />
      )}
      {data?.next_cursor && (
        <button type="button" disabled={loadingMore} onClick={() => void loadMore()}>
          Load more
        </button>
      )}
    </>
  );
}
