import { useCallback, useEffect, useRef, useState } from "react";
import { toFailure, type ApiFailure } from "../api/client";
import { useAutoReload } from "./refresh";

interface State<T> {
  key: string;
  data: T | null;
  error: ApiFailure | null;
  loading: boolean;
}

/**
 * Loads one resource, identified by `key`. A newer load aborts the older one,
 * so an out-of-date response is never shown. A reload keeps the current data.
 */
export function useResource<T>(key: string, fetcher: (signal: AbortSignal) => Promise<T>) {
  const [state, setState] = useState<State<T>>({ key, data: null, error: null, loading: true });
  const controller = useRef<AbortController | null>(null);
  const latest = useRef({ key, fetcher });
  latest.current = { key, fetcher };

  const reload = useCallback(async () => {
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    const { key, fetcher } = latest.current;
    setState((s) =>
      s.key === key ? { ...s, loading: true } : { key, data: null, error: null, loading: true },
    );
    try {
      const data = await fetcher(current.signal);
      if (!current.signal.aborted) setState({ key, data, error: null, loading: false });
    } catch (error) {
      if (current.signal.aborted) return;
      const failure = toFailure(error);
      // A to-do that no longer exists must not stay on screen.
      setState((s) => ({
        key,
        data: failure.status === 404 ? null : s.data,
        error: failure,
        loading: false,
      }));
    }
  }, []);

  useEffect(() => {
    void reload();
    return () => controller.current?.abort();
  }, [key, reload]);

  useAutoReload(() => void reload());

  const fresh = state.key === key;
  return {
    data: fresh ? state.data : null,
    error: fresh ? state.error : null,
    loading: fresh ? state.loading : true,
    reload,
  };
}
