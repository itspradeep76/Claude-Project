import { Link } from "react-router-dom";
import type { Filter } from "../types/todo";

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "completed", label: "Completed" },
];

export function FilterTabs({ selected }: { selected: Filter }) {
  return (
    <nav className="filters" aria-label="Filter to-dos">
      {FILTERS.map(({ value, label }) => (
        <Link
          key={value}
          to={value === "all" ? "/" : `/?filter=${value}`}
          aria-current={value === selected ? "true" : undefined}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
