import type { Todo } from "../types/todo";

/** An in-memory stand-in for the backend, following TRD sections 4 to 6, behind a mocked fetch. */
export function fakeApi(seed: Partial<Todo>[] = []) {
  const todos: Todo[] = [];
  const calls: { method: string; url: string; clientDate: string; body: unknown }[] = [];
  const overrides: ((method: string, url: string) => Response | Promise<Response> | undefined)[] =
    [];

  const add = (partial: Partial<Todo>) => {
    const todo: Todo = {
      id: `id-${todos.length + 1}`,
      title: `Task ${todos.length + 1}`,
      description: "Details",
      due_date: "2026-12-30",
      is_completed: false,
      is_archived: false,
      created_on: "2026-12-01",
      completed_on: null,
      archived_on: null,
      due_status: null,
      ...partial,
    };
    todos.push(todo);
    return todo;
  };
  seed.forEach(add);

  const present = (todo: Todo, today: string): Todo => ({
    ...todo,
    due_status:
      todo.is_completed || todo.is_archived || todo.due_date > today
        ? null
        : todo.due_date < today
          ? "overdue"
          : "due_today",
  });

  const fetchMock = vi.fn(async (input: string, init: RequestInit = {}) => {
    const method = init.method ?? "GET";
    const clientDate = (init.headers as Record<string, string>)["X-Client-Date"]!;
    const body = init.body ? JSON.parse(init.body as string) : undefined;
    calls.push({ method, url: input, clientDate, body });

    for (const override of overrides) {
      const response = override(method, input);
      if (response) return response;
    }

    const url = new URL(input, "http://localhost");
    const [, , resource, id, action] = url.pathname.split("/");

    if (resource === "archive") {
      const archived = todos.filter((t) => t.is_archived).reverse();
      const start = Number(url.searchParams.get("cursor") ?? 0);
      const end = start + Number(url.searchParams.get("limit"));
      return json({
        items: archived.slice(start, end),
        next_cursor: end < archived.length ? String(end) : null,
      });
    }

    if (!id) {
      if (method === "POST") return json(present(add(body), clientDate), 201);
      const open = todos.filter((t) => !t.is_archived).map((t) => present(t, clientDate));
      const filter = url.searchParams.get("filter");
      return json({
        items: open
          .filter((t) => filter === "all" || t.is_completed === (filter === "completed"))
          .sort((a, b) => a.due_date.localeCompare(b.due_date)),
        counts: {
          active: open.filter((t) => !t.is_completed).length,
          completed: open.filter((t) => t.is_completed).length,
          overdue: open.filter((t) => t.due_status === "overdue").length,
        },
      });
    }

    const todo = todos.find((t) => t.id === id);
    if (!todo) return apiError(404, "TODO_NOT_FOUND");
    if (method === "PUT") Object.assign(todo, body);
    if (action === "complete") Object.assign(todo, { is_completed: true, completed_on: clientDate });
    if (action === "incomplete") Object.assign(todo, { is_completed: false, completed_on: null });
    if (action === "archive") Object.assign(todo, { is_archived: true, archived_on: clientDate });
    if (action === "restore") Object.assign(todo, { is_archived: false, archived_on: null });
    return json(present(todo, clientDate));
  });
  vi.stubGlobal("fetch", fetchMock);

  return { todos, calls, overrides, add };
}

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });

export const apiError = (status: number, code: string, fields?: Record<string, string>) =>
  json({ error: { code, message: "Please correct the highlighted fields.", fields } }, status);
