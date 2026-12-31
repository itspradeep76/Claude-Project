import type { RefObject } from "react";
import type { TodoInput } from "../types/todo";
import { DESCRIPTION_LIMIT, TITLE_LIMIT, textLength, type FieldErrors } from "../utils/validation";

export interface FieldRefs {
  title: RefObject<HTMLInputElement | null>;
  description: RefObject<HTMLTextAreaElement | null>;
  due_date: RefObject<HTMLInputElement | null>;
}

interface Props {
  values: TodoInput;
  errors: FieldErrors;
  refs: FieldRefs;
  onChange: (field: keyof TodoInput, value: string) => void;
}

/** No `maxLength` on purpose: it would silently cut pasted text. */
export function TodoFields({ values, errors, refs, onChange }: Props) {
  const describe = (field: keyof TodoInput, countId?: string) => ({
    "aria-invalid": errors[field] ? true : undefined,
    "aria-describedby":
      [errors[field] && `${field}-error`, countId].filter(Boolean).join(" ") || undefined,
  });
  const error = (field: keyof TodoInput) =>
    errors[field] && (
      <p className="field-error" id={`${field}-error`}>
        {errors[field]}
      </p>
    );
  const count = (field: "title" | "description", limit: number) => (
    <p className="count" id={`${field}-count`}>
      {textLength(values[field]).toLocaleString("en-GB")} / {limit.toLocaleString("en-GB")}
    </p>
  );

  return (
    <>
      <div className="field">
        <label htmlFor="title">
          Title <span className="required">(required)</span>
        </label>
        <input
          id="title"
          type="text"
          required
          ref={refs.title}
          value={values.title}
          onChange={(e) => onChange("title", e.target.value)}
          {...describe("title", "title-count")}
        />
        {count("title", TITLE_LIMIT)}
        {error("title")}
      </div>
      <div className="field">
        <label htmlFor="description">
          Description <span className="required">(required)</span>
        </label>
        <textarea
          id="description"
          rows={8}
          required
          ref={refs.description}
          value={values.description}
          onChange={(e) => onChange("description", e.target.value)}
          {...describe("description", "description-count")}
        />
        {count("description", DESCRIPTION_LIMIT)}
        {error("description")}
      </div>
      <div className="field">
        <label htmlFor="due_date">
          Due Date <span className="required">(required)</span>
        </label>
        <input
          id="due_date"
          type="date"
          required
          max="9999-12-31"
          ref={refs.due_date}
          value={values.due_date}
          onChange={(e) => onChange("due_date", e.target.value)}
          {...describe("due_date")}
        />
        {error("due_date")}
      </div>
    </>
  );
}
