import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { errorMessage, toFailure, type ApiFailure } from "../api/client";
import { createTodo, updateTodo } from "../api/todos";
import { ErrorBanner } from "../components/ErrorBanner";
import { TodoFields } from "../components/TodoFields";
import { useTodo } from "../hooks/useTodos";
import type { TodoInput } from "../types/todo";
import {
  DESCRIPTION_LIMIT,
  DESCRIPTION_TOO_LONG,
  TITLE_LIMIT,
  TITLE_TOO_LONG,
  normalise,
  textLength,
  validate,
  type FieldErrors,
} from "../utils/validation";

const BLANK: TodoInput = { title: "", description: "", due_date: "" };
const FIELD_ORDER = ["title", "description", "due_date"] as const;

export function TodoForm() {
  const { id } = useParams();
  return id ? <EditTodo key={id} id={id} /> : <Form initial={BLANK} />;
}

function EditTodo({ id }: { id: string }) {
  const { data: todo, error, loading, reload } = useTodo(id);
  const [conflict, setConflict] = useState<string>();

  if (todo?.is_archived) {
    return <Navigate to={`/todos/${id}`} replace state={{ notice: conflict }} />;
  }
  if (!todo) {
    return (
      <>
        {error && <ErrorBanner error={error} onRetry={() => void reload()} />}
        {loading && <p>Loading…</p>}
      </>
    );
  }
  // The form copies `initial` once, so a later reload never overwrites typed input.
  return (
    <Form
      id={id}
      initial={{ title: todo.title, description: todo.description, due_date: todo.due_date }}
      onConflict={(message) => {
        setConflict(message);
        void reload();
      }}
    />
  );
}

interface FormProps {
  id?: string;
  initial: TodoInput;
  onConflict?: (message: string) => void;
}

function Form({ id, initial, onConflict }: FormProps) {
  const navigate = useNavigate();
  const [values, setValues] = useState(initial);
  const [submitted, setSubmitted] = useState(false);
  const [badDate, setBadDate] = useState(false);
  const [serverErrors, setServerErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState<ApiFailure | null>(null);
  const [saving, setSaving] = useState(false);
  const [focusRequest, setFocusRequest] = useState(0);
  const refs = {
    title: useRef<HTMLInputElement>(null),
    description: useRef<HTMLTextAreaElement>(null),
    due_date: useRef<HTMLInputElement>(null),
  };
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const titleTooLong = textLength(values.title) > TITLE_LIMIT;
  const descriptionTooLong = textLength(values.description) > DESCRIPTION_LIMIT;

  // Length messages show while typing; the rest only after a save attempt.
  const errors: FieldErrors = { ...(submitted ? validate(values, badDate) : {}), ...serverErrors };
  if (titleTooLong) errors.title = TITLE_TOO_LONG;
  if (descriptionTooLong) errors.description = DESCRIPTION_TOO_LONG;

  useEffect(() => {
    if (focusRequest === 0) return;
    const first = FIELD_ORDER.find((field) => errors[field]);
    if (first) refs[first].current?.focus();
    // Only a new save attempt may move focus, not typing.
  }, [focusRequest]);

  const change = (field: keyof TodoInput, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setServerErrors((current) => ({ ...current, [field]: undefined }));
    if (field === "due_date") setBadDate(false);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const bad = refs.due_date.current?.validity.badInput ?? false;
    setBadDate(bad);
    setSubmitted(true);
    setServerErrors({});
    setFailure(null);
    if (Object.keys(validate(values, bad)).length > 0) {
      setFocusRequest((n) => n + 1);
      return;
    }
    setSaving(true);
    try {
      if (id) await updateTodo(id, normalise(values));
      else await createTodo(normalise(values));
      if (mounted.current) navigate(id ? `/todos/${id}` : "/");
    } catch (error) {
      if (!mounted.current) return;
      const next = toFailure(error);
      setSaving(false);
      if (next.fields) {
        setServerErrors(next.fields);
        setFocusRequest((n) => n + 1);
      } else {
        setFailure(next);
        if (next.status === 409) onConflict?.(errorMessage(next));
      }
    }
  };

  return (
    <>
      <h1>{id ? "Edit To-Do" : "Add To-Do"}</h1>
      {failure && <ErrorBanner error={failure} />}
      {failure?.code === "UNREACHABLE" && (
        <p>Your change may already have been saved. Check your to-dos before saving again.</p>
      )}
      <form onSubmit={submit} noValidate>
        <TodoFields values={values} errors={errors} refs={refs} onChange={change} />
        <div className="actions">
          <button
            type="submit"
            className="primary"
            disabled={saving || titleTooLong || descriptionTooLong}
          >
            Save
          </button>
          <Link to={id ? `/todos/${id}` : "/"} className="button">
            Cancel
          </Link>
        </div>
      </form>
    </>
  );
}
