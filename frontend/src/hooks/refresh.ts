import { useEffect, useRef } from "react";
import { toLocalISODate } from "../utils/date";

const DATA_CHANGED = "todos:changed";
const DATE_CHECK_MS = 60_000;

/** Tells mounted views to reload, for changes made outside them (such as Undo). */
export function notifyDataChanged(): void {
  window.dispatchEvent(new Event(DATA_CHANGED));
}

/** Calls `reload` on window focus, on a local date change (EC-4) and on outside changes. */
export function useAutoReload(reload: () => void): void {
  const latest = useRef(reload);
  latest.current = reload;

  useEffect(() => {
    let today = toLocalISODate();
    const run = () => {
      today = toLocalISODate();
      latest.current();
    };
    const timer = setInterval(() => {
      if (toLocalISODate() !== today) run();
    }, DATE_CHECK_MS);
    window.addEventListener("focus", run);
    window.addEventListener(DATA_CHANGED, run);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", run);
      window.removeEventListener(DATA_CHANGED, run);
    };
  }, []);
}
