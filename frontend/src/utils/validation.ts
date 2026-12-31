import type { TodoInput } from "../types/todo";
import { parseISODate } from "./date";

export const TITLE_LIMIT = 120;
export const DESCRIPTION_LIMIT = 2000;

export type FieldErrors = Partial<Record<keyof TodoInput, string>>;

export function normalise(input: TodoInput): TodoInput {
  const clean = (text: string) => text.replace(/\r\n/g, "\n").trim();
  return {
    title: clean(input.title),
    description: clean(input.description),
    due_date: input.due_date,
  };
}

/** Length in Unicode code points, matching Python's len() on the backend. */
export function textLength(value: string): number {
  return [...value.replace(/\r\n/g, "\n").trim()].length;
}

export const TITLE_TOO_LONG = `Title must be ${TITLE_LIMIT} characters or fewer.`;
export const DESCRIPTION_TOO_LONG = "Description must be 2,000 characters or fewer.";

/** `badDate` is true when the date input holds a partial or impossible date (its value is ""). */
export function validate(input: TodoInput, badDate = false): FieldErrors {
  const errors: FieldErrors = {};
  const titleLength = textLength(input.title);
  const descriptionLength = textLength(input.description);

  if (titleLength === 0) errors.title = "Title is required.";
  else if (titleLength > TITLE_LIMIT) errors.title = TITLE_TOO_LONG;

  if (descriptionLength === 0) errors.description = "Description is required.";
  else if (descriptionLength > DESCRIPTION_LIMIT) errors.description = DESCRIPTION_TOO_LONG;

  if (badDate) errors.due_date = "Enter a valid date.";
  else if (input.due_date === "") errors.due_date = "Due Date is required.";
  else if (!parseISODate(input.due_date)) errors.due_date = "Enter a valid date.";

  return errors;
}
