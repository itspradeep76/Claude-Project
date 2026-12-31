import type { Counts } from "../types/todo";

export function CountsBar({ counts }: { counts: Counts }) {
  return (
    <ul className="counts" aria-label="Counts">
      <li>Active: {counts.active}</li>
      <li>Completed: {counts.completed}</li>
      <li>Overdue: {counts.overdue}</li>
    </ul>
  );
}
