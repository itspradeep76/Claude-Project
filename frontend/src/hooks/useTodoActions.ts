import { useCallback, useState } from "react";
import { toFailure, type ApiFailure } from "../api/client";
import { runAction, type TodoAction } from "../api/todos";

/**
 * Runs an action on a to-do and then reloads, whether it succeeded or not: after
 * a timeout or a conflict the server may differ from the screen. Never retries.
 */
export function useTodoActions(reload: () => Promise<void>) {
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  const [error, setError] = useState<ApiFailure | null>(null);

  const run = useCallback(
    async (id: string, action: TodoAction): Promise<boolean> => {
      setBusy((ids) => new Set(ids).add(id));
      setError(null);
      let succeeded = false;
      try {
        await runAction(id, action);
        succeeded = true;
      } catch (failure) {
        setError(toFailure(failure));
      }
      await reload();
      setBusy((ids) => new Set([...ids].filter((other) => other !== id)));
      return succeeded;
    },
    [reload],
  );

  return { busy, error, run };
}
