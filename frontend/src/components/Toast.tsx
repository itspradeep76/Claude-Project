import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { errorMessage, toFailure } from "../api/client";
import { runAction } from "../api/todos";
import { notifyDataChanged } from "../hooks/refresh";

export const TOAST_MS = 8000;

interface ToastData {
  id: number;
  message: string;
  undoId?: string;
}

const ToastContext = createContext<(todoId: string) => void>(() => {});

/** Returns a function that confirms an archive and offers Undo. */
export const useArchivedToast = () => useContext(ToastContext);

/** Sits at the app root so that Undo survives navigation. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastData | null>(null);
  const nextId = useRef(0);

  const show = useCallback((message: string, undoId?: string) => {
    nextId.current += 1;
    setToast({ id: nextId.current, message, undoId });
  }, []);
  const showArchived = useCallback((todoId: string) => show("To-do archived.", todoId), [show]);
  const dismiss = useCallback(
    (id: number) => setToast((current) => (current?.id === id ? null : current)),
    [],
  );

  const undo = useCallback(
    async (todoId: string) => {
      try {
        await runAction(todoId, "restore");
        setToast(null);
      } catch (error) {
        show(errorMessage(toFailure(error)));
      }
      notifyDataChanged();
    },
    [show],
  );

  return (
    <ToastContext.Provider value={showArchived}>
      {children}
      {/* Always in the DOM, so screen readers announce what appears inside it. */}
      <div role="status" className="toast-region">
        {toast && <Toast key={toast.id} toast={toast} onDismiss={dismiss} onUndo={undo} />}
      </div>
    </ToastContext.Provider>
  );
}

interface ToastProps {
  toast: ToastData;
  onDismiss: (id: number) => void;
  onUndo: (todoId: string) => Promise<void>;
}

function Toast({ toast, onDismiss, onUndo }: ToastProps) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [undoing, setUndoing] = useState(false);
  const remaining = useRef(TOAST_MS);
  const paused = hovered || focused || undoing;

  useEffect(() => {
    if (paused) return;
    const started = Date.now();
    const timer = setTimeout(() => onDismiss(toast.id), remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current -= Date.now() - started;
    };
  }, [paused, toast.id, onDismiss]);

  return (
    <div
      className="toast"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      <span>{toast.message}</span>
      {toast.undoId && (
        <button
          type="button"
          disabled={undoing}
          onClick={() => {
            setUndoing(true);
            void onUndo(toast.undoId!);
          }}
        >
          Undo
        </button>
      )}
    </div>
  );
}
