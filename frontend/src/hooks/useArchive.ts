import { useCallback, useEffect, useRef, useState } from "react";
import { toFailure, type ApiFailure } from "../api/client";
import { listArchive } from "../api/todos";
import type { ArchivePage } from "../types/todo";
import { useAutoReload } from "./refresh";

export const PAGE_SIZE = 50;
const MAX_PAGE_SIZE = 100;

export function useArchive() {
  const [data, setData] = useState<ArchivePage | null>(null);
  const [error, setError] = useState<ApiFailure | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const page = useRef<ArchivePage | null>(null);
  const controller = useRef(new AbortController());
  // Reloads and "Load more" run one after another, so neither overwrites the other.
  const queue = useRef(Promise.resolve());

  const enqueue = useCallback((task: (signal: AbortSignal) => Promise<ArchivePage>) => {
    const { signal } = controller.current;
    queue.current = queue.current.then(async () => {
      if (signal.aborted) return;
      try {
        const next = await task(signal);
        if (signal.aborted) return;
        page.current = next;
        setData(next);
        setError(null);
      } catch (failure) {
        if (!signal.aborted) setError(toFailure(failure));
      }
    });
    return queue.current;
  }, []);

  /** Fetches again from the start, as far as the user had already loaded. */
  const reload = useCallback(async () => {
    setLoading(true);
    await enqueue(async (signal) => {
      const wanted = Math.max(page.current?.items.length ?? 0, PAGE_SIZE);
      let items: ArchivePage["items"] = [];
      let cursor: string | null = null;
      do {
        const limit = Math.min(wanted - items.length, MAX_PAGE_SIZE);
        const next: ArchivePage = await listArchive(cursor, limit, signal);
        items = items.concat(next.items);
        cursor = next.next_cursor;
      } while (cursor && items.length < wanted);
      return { items, next_cursor: cursor };
    });
    setLoading(false);
  }, [enqueue]);

  const loadMore = useCallback(async () => {
    setLoadingMore(true);
    await enqueue(async (signal) => {
      const current = page.current!;
      if (!current.next_cursor) return current;
      const next = await listArchive(current.next_cursor, PAGE_SIZE, signal);
      return { items: current.items.concat(next.items), next_cursor: next.next_cursor };
    });
    setLoadingMore(false);
  }, [enqueue]);

  useEffect(() => {
    controller.current = new AbortController();
    void reload();
    return () => controller.current.abort();
  }, [reload]);

  useAutoReload(() => void reload());

  return { data, error, loading, loadingMore, reload, loadMore };
}
