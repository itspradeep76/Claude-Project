# Technical Requirements Document: Simple To-Do App

| Item    | Detail                        |
|---------|-------------------------------|
| Version | 1.0                           |
| Date    | 2026-12-19                    |
| Status  | Draft                         |
| Source  | `PRD-Todo-App.md` version 1.0 |

---

## 1. Overview and Scope

A single-user to-do app that runs locally: a React single-page app talking to a FastAPI REST API, with to-dos held in the backend's memory.

**In scope:** FR-1 to FR-21, EC-1 to EC-14, and the views and empty states in PRD Section 11.

**Out of scope:** permanent deletion, persistent storage, login, multiple users, Docker, cloud deployment, success-metric tracking (PRD Section 13), and everything in PRD Sections 3 (Non-Goals) and 14.

> **Known deviation from the PRD.** The PRD says to-dos are kept permanently (G-4, US-11, Section 7). In v1 they are stored in memory only, so **all to-dos are lost when the backend stops or restarts**, including automatic reloads during development. The app still offers no way to delete a to-do. Database persistence is the first v2 item.

### Technology

| Layer    | Choice |
|----------|--------|
| Backend  | Python 3.12+, FastAPI, Pydantic v2, Uvicorn |
| Frontend | React, TypeScript (`strict`), Vite, React Router, plain CSS |
| Testing  | pytest with FastAPI `TestClient`; Vitest with React Testing Library |

---

## 2. Architecture

```mermaid
flowchart LR
    subgraph Browser
        UI[Views and components] --> Hooks[Hooks] --> Client[API client]
    end
    Client -- "/api, JSON, X-Client-Date" --> Proxy[Vite dev server<br/>localhost:5173]
    Proxy --> API
    subgraph Backend["FastAPI, 127.0.0.1:8000"]
        API[Routers and schemas] --> Service[TodoService<br/>business rules] --> Repo[[TodoRepository<br/>interface]]
        Repo -.implemented by.-> Mem[InMemoryTodoRepository]
    end
```

Principles:
- The backend owns all business rules, including overdue status, sorting and counts. The frontend displays what it is given.
- Only the repository knows how data is stored. Routers and the service never touch the underlying dictionary.
- The frontend validates forms for quick feedback; the backend validates again and is authoritative.

---

## 3. Project Folder Structure

```text
project/
├── backend/
│   ├── app/
│   │   ├── main.py              # app factory, middleware, error handlers
│   │   ├── api/
│   │   │   ├── todos.py         # to-do and archive routes
│   │   │   └── dependencies.py  # client date, service and repository wiring
│   │   ├── schemas.py           # Pydantic request and response models
│   │   ├── domain.py            # Todo entity, domain errors
│   │   ├── service.py           # TodoService
│   │   └── repository/
│   │       ├── base.py          # TodoRepository protocol
│   │       └── memory.py        # InMemoryTodoRepository
│   ├── tests/
│   ├── requirements.txt
│   └── requirements-dev.txt     # includes pytest, httpx
├── frontend/
│   ├── src/
│   │   ├── api/                 # client.ts, todos.ts
│   │   ├── types/todo.ts
│   │   ├── hooks/
│   │   ├── views/               # MainList, TodoForm, TodoDetail, Archive
│   │   ├── components/
│   │   ├── utils/               # date.ts, validation.ts
│   │   ├── styles/
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── package.json
│   └── vite.config.ts
├── PRD-Todo-App.md
└── TRD.md
```

---

## 4. Data Model

### Todo entity (backend, immutable dataclass)

| Field          | Type               | Set by | Notes |
|----------------|--------------------|--------|-------|
| `id`           | `str` (UUID4)      | System | |
| `title`        | `str`              | User   | 1–120 characters |
| `description`  | `str`              | User   | 1–2,000 characters, line breaks kept |
| `due_date`     | `date`             | User   | Past, present and future allowed |
| `is_completed` | `bool`             | System | Starts `False` |
| `is_archived`  | `bool`             | System | Starts `False` |
| `created_on`   | `date`             | System | Client's local date; never changes |
| `created_seq`  | `int`              | System | Increasing number; orders same-day to-dos. Internal only |
| `completed_on` | `date \| None`     | System | Set on complete, cleared on mark not complete |
| `archived_on`  | `date \| None`     | System | Set on archive, cleared on restore |
| `archive_seq`  | `int \| None`      | System | Increasing number; orders the archive. Internal only |

`created_on` is what the user sees. Because it has no time of day, FR-5's "oldest first" uses `created_seq`, which the repository assigns when the to-do is added.

The API also returns a computed, never stored, field `due_status`:

| Condition (only when not completed and not archived) | `due_status` |
|------------------------------------------------------|--------------|
| `due_date < today`                                   | `"overdue"`  |
| `due_date == today`                                  | `"due_today"`|
| Otherwise, or completed, or archived                 | `null`       |

### Validation rules

| Field | Rule | Message |
|-------|------|---------|
| Title | Required; not blank after trimming | "Title is required." |
| Title | At most 120 characters after trimming | "Title must be 120 characters or fewer." |
| Description | Required; not blank after trimming | "Description is required." |
| Description | At most 2,000 characters after trimming | "Description must be 2,000 characters or fewer." |
| Due Date | Required | "Due Date is required." |
| Due Date | A real date in `YYYY-MM-DD` form | "Enter a valid date." |

- Leading and trailing whitespace is removed before saving. Internal whitespace and line breaks are kept; `\r\n` is normalised to `\n`.
- Length is counted in Unicode code points on both sides (`len()` in Python, `[...value].length` in TypeScript).
- Request models use `extra="forbid"`, so system fields cannot be set by a client.
- `due_date` must be validated as a `YYYY-MM-DD` string; Pydantic's default lax mode would also accept timestamps.

### Today's date

The browser sends its local date in the header `X-Client-Date: YYYY-MM-DD` on **every** `/api` request, computed from local date parts (never `toISOString()`, which gives the UTC date). The backend uses it for `due_status`, `created_on`, `completed_on` and `archived_on`. A missing or invalid header returns `400`.

---

## 5. State Transitions

| State     | `is_archived` | `is_completed` |
|-----------|---------------|----------------|
| Active    | false         | false          |
| Completed | false         | true           |
| Archived  | true          | either         |

| Action            | Allowed from      | Effect | Otherwise |
|-------------------|-------------------|--------|-----------|
| Create            | (new)             | Active; sets `created_on`, `created_seq` | |
| Edit              | Active, Completed | Updates title, description, due date | `409 TODO_ARCHIVED` |
| Mark complete     | Active            | `is_completed = true`, `completed_on = today` | `409` |
| Mark not complete | Completed         | `is_completed = false`, `completed_on = null` | `409` |
| Archive           | Active, Completed | `is_archived = true`, sets `archived_on`, `archive_seq` | `409` |
| Restore           | Archived          | `is_archived = false`, clears `archived_on`, `archive_seq`; completion fields unchanged | `409` |
| Delete            | **Never**         | Not implemented anywhere | |

`409` code: `TODO_ARCHIVED` when the to-do is archived, otherwise `INVALID_TRANSITION`. A rejected action changes nothing.

---

## 6. REST API

Base path `/api`. All bodies are JSON.

| Method | Path | Body | Success | Errors |
|--------|------|------|---------|--------|
| GET    | `/api/todos?filter=all\|active\|completed` | | 200 list and counts | 400, 422 |
| POST   | `/api/todos` | TodoInput | 201 Todo | 400, 422 |
| GET    | `/api/todos/{id}` | | 200 Todo (including archived) | 400, 404 |
| PUT    | `/api/todos/{id}` | TodoInput | 200 Todo | 400, 404, 409, 422 |
| POST   | `/api/todos/{id}/complete` | | 200 Todo | 400, 404, 409 |
| POST   | `/api/todos/{id}/incomplete` | | 200 Todo | 400, 404, 409 |
| POST   | `/api/todos/{id}/archive` | | 200 Todo | 400, 404, 409 |
| POST   | `/api/todos/{id}/restore` | | 200 Todo | 400, 404, 409 |
| GET    | `/api/archive?limit=50&cursor=` | | 200 page | 400, 422 |

**There is no `DELETE` route.** A `DELETE` request to an existing path returns `405`.

### Ordering, counts and paging
- Main list: `(due_date, created_seq)` ascending. Default filter is `all`. Not paginated.
- Counts cover all non-archived to-dos, whatever the filter. `active` includes overdue ones.
- Archive: `archive_seq` descending (most recently archived first). `limit` is 1–100, default 50. `next_cursor` is an opaque string, `null` on the last page. A cursor stays correct when items are restored between pages. An invalid cursor returns `422`.

### Examples

Create:

```http
POST /api/todos
X-Client-Date: 2026-12-19
Content-Type: application/json

{ "title": "Pay electricity bill", "description": "Use the online portal", "due_date": "2026-12-22" }
```

```http
HTTP/1.1 201 Created

{
  "id": "7f1c9a4e-2b6d-4c1e-9f3a-5d8e1a2b3c4d",
  "title": "Pay electricity bill",
  "description": "Use the online portal",
  "due_date": "2026-12-22",
  "is_completed": false,
  "is_archived": false,
  "created_on": "2026-12-19",
  "completed_on": null,
  "archived_on": null,
  "due_status": null
}
```

List (`GET /api/todos?filter=all`):

```json
{
  "items": [ { "id": "…", "title": "…", "due_status": "overdue" } ],
  "counts": { "active": 4, "completed": 2, "overdue": 1 }
}
```

Items are full Todo objects (abbreviated above).

Archive page:

```json
{ "items": [ { "id": "…", "is_archived": true, "archived_on": "2026-12-19" } ], "next_cursor": null }
```

### Error format

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Please correct the highlighted fields.",
    "fields": { "title": "Title is required." }
  }
}
```

| Status | Code | When |
|--------|------|------|
| 400 | `INVALID_CLIENT_DATE`  | Header missing or invalid |
| 404 | `TODO_NOT_FOUND`       | Unknown id |
| 409 | `TODO_ARCHIVED`        | Change attempted on an archived to-do |
| 409 | `INVALID_TRANSITION`   | Action not allowed in the current state |
| 422 | `VALIDATION_ERROR`     | Invalid body or query; `fields` present for body fields |
| 500 | `INTERNAL_ERROR`       | Unexpected failure; no stack trace returned |

Override FastAPI's default `RequestValidationError` handler so every validation error uses this format and the messages in Section 4.

---

## 7. Backend Design

| Layer      | Responsibility |
|------------|----------------|
| Router     | HTTP only: parse input, call the service, map results and domain errors to responses |
| Service    | Transitions, `due_status`, filtering, sorting, counts, paging. Receives `today` as an argument and never reads the system clock |
| Repository | Store and retrieve `Todo` objects; assign sequence numbers |

```python
class TodoRepository(Protocol):
    def add(self, todo: Todo) -> Todo: ...                      # assigns created_seq
    def get(self, todo_id: str) -> Todo | None: ...
    def list(self, *, archived: bool) -> list[Todo]: ...
    def update(self, todo_id: str,
               change: Callable[[Todo], Todo]) -> Todo | None: ...  # atomic
    def next_archive_seq(self) -> int: ...
```

The interface has **no delete method**.

### In-memory store and concurrency
- A `dict[str, Todo]` guarded by a `threading.Lock`.
- Route handlers are plain `def`, so FastAPI runs them in a thread pool; every repository access takes the lock.
- `update` reads, applies `change` and writes while holding the lock, so two requests cannot both pass the same state check. If `change` raises, nothing is written. `change` must not call back into the repository, so fetch `next_archive_seq()` before calling `update`.
- `Todo` is frozen; changes use `dataclasses.replace`.
- One repository instance per app, created in the app factory, so each test gets a fresh store.
- **Run exactly one Uvicorn worker.** Each worker process would have its own separate data.

A database later means a new class implementing `TodoRepository` and a change to the wiring only.

---

## 8. Frontend Design

### Routes

| Route             | View       | Contents |
|-------------------|------------|----------|
| `/`               | MainList   | Counts, filters, "Add To-Do", link to Archive, items with complete/not complete and archive actions |
| `/todos/new`      | TodoForm   | Title, Description, Due Date (`<input type="date">`), Save, Cancel |
| `/todos/:id`      | TodoDetail | All fields and applicable dates. Non-archived: edit, complete/not complete, archive. Archived: restore only |
| `/todos/:id/edit` | TodoForm   | Prefilled. For an archived to-do, redirect to the detail view |
| `/archive`        | Archive    | "Archive" heading, items with title, due date, completion status, Archived On, Restore; "Load more" |

The selected filter is kept in the URL (`/?filter=active`).

### Components
`Layout`, `CountsBar`, `FilterTabs`, `TodoList`, `TodoItem`, `ArchiveItem`, `StatusLabel`, `TodoFields`, `EmptyState`, `Toast` (with Undo), `ErrorBanner`.

### Types

```ts
export type DueStatus = "overdue" | "due_today" | null;
export type Filter = "all" | "active" | "completed";

export interface Todo {
  id: string;
  title: string;
  description: string;
  due_date: string;            // YYYY-MM-DD
  is_completed: boolean;
  is_archived: boolean;
  created_on: string;
  completed_on: string | null;
  archived_on: string | null;
  due_status: DueStatus;
}

export type TodoInput = Pick<Todo, "title" | "description" | "due_date">;
export interface Counts { active: number; completed: number; overdue: number }
export interface TodoListResponse { items: Todo[]; counts: Counts }
export interface ArchivePage { items: Todo[]; next_cursor: string | null }
export interface ApiError {
  code: string;
  message: string;
  fields?: Partial<Record<keyof TodoInput, string>>;
}
```

### State and API handling
- React hooks only; no state library. `useTodos(filter)`, `useTodo(id)` and `useArchive()` return `data`, `loading`, `error` and `reload`.
- One API client adds `X-Client-Date`, sets a 10-second timeout and turns every failure into an `ApiError`.
- No optimistic updates: after a change succeeds, reload the affected data. Disable the action while its request is in flight.
- Ignore or abort out-of-date responses when the filter or route changes.
- Reload when the window regains focus, and when a once-a-minute check sees the local date has changed (EC-4).
- The toast provider sits at the app root, so Undo survives navigation. Archiving from the detail view returns to the main list. Undo calls `restore`, then reloads.

### Display rules
- Title is the most prominent text. The list preview collapses line breaks into spaces and truncates to one line with an ellipsis. The detail view uses `white-space: pre-wrap`.
- Labels: "Overdue", "Due Today" or "Completed". Completed items also have struck-through, muted titles.
- Do not put `maxlength` on inputs, because it silently cuts pasted text. Show a character count and the limit message instead, and block Save.
- Cancel, or leaving the form, discards changes without saving.
- Format dates from their parts; `new Date("YYYY-MM-DD")` is parsed as UTC and can show the wrong day.
- No wording or icon suggests deletion (no bin icons).

### Empty states

| Situation | Message |
|-----------|---------|
| All filter, none | "You have no to-dos yet. Add your first one to get started." |
| Active filter, none | "Nothing outstanding. You're all caught up!" |
| Completed filter, none | "No completed to-dos yet." |
| Archive, none | "Nothing archived yet. Archived to-dos will appear here." |

---

## 9. Error Handling

| Failure | User sees |
|---------|-----------|
| Backend unreachable or timeout (network error, or a 5xx without the error format, as the Vite proxy returns) | Banner: "Can't reach the server. Check that the backend is running." with **Retry**. Never show an empty-state message in this case |
| `422` | Messages next to each field; input is kept |
| `404` | "This to-do can't be found. The server may have restarted." with a link to the main list |
| `409` | "This to-do has changed. The view has been refreshed." and reload |
| `500` or unexpected | "Something went wrong. Please try again." |

- A failed save keeps the user on the form with their input intact.
- Writes are never retried automatically. After a timeout the change may have been applied, so reload the list before the user tries again.
- The backend logs unexpected errors with a traceback; logs must not include titles or descriptions.

---

## 10. Non-Functional Requirements

### Performance
- API responses under 200 ms locally with 100 non-archived and 10,000 archived to-dos.
- Main list renders within 1 second with 100 to-dos.

### Large archive (EC-12)
Cursor paging, 50 per page, with "Load more". Every archived to-do is reachable. Sorting the whole archive on each request is acceptable at this scale.

### Accessibility
- Aim for WCAG 2.1 AA.
- All actions work by keyboard, with visible focus.
- Inputs have labels; validation messages are linked with `aria-describedby`; focus moves to the first invalid field.
- Status is shown as text, never colour alone. The selected filter uses `aria-current`.
- The toast is announced via `role="status"`, stays for 8 seconds and pauses while hovered or focused.

### Security
- No authentication, so bind both servers to the local machine only (`127.0.0.1` / `localhost`). Never use `0.0.0.0`.
- CORS allows only `http://localhost:5173` and `http://127.0.0.1:5173`, never `*`. Requiring the custom header also forces a preflight, which blocks other websites from writing to the local API.
- Use `TrustedHostMiddleware` allowing `localhost` and `127.0.0.1`.
- Render user text as plain React text; never use `dangerouslySetInnerHTML`.

---

## 11. Testing Strategy

The service takes `today` as an argument, and API tests set it through the header, so no test depends on the real date. Frontend tests use a fake clock and a mocked `fetch`.

| ID   | Suite | Covers |
|------|-------|--------|
| T-1  | API: create | Success, defaults, immediate listing, past due date |
| T-2  | API: validation | Missing, blank, 120/121 and 2,000/2,001 characters, bad date, extra fields, error format |
| T-3  | Service: list | Sorting including same-day ties, filters, counts (4 active with 1 overdue, 2 completed) |
| T-4  | Service: due status | Yesterday, today, tomorrow; completed and archived never flagged; same data with a later `today` |
| T-5  | API: transitions | Every allowed and rejected row in Section 5; `completed_on` set and cleared |
| T-6  | API: edit | Success, re-sorting, validation, archived rejected |
| T-7  | API: archive and restore | Both completion states, exact state and position after undo, archive order |
| T-8  | API: paging | Pages have no gaps or repeats, including after a restore between pages; 10,000 items reachable |
| T-9  | API: no delete | No route accepts `DELETE`; repository has no delete method |
| T-10 | Repository | Concurrent updates: only one of two identical transitions succeeds |
| T-11 | UI: main list | Items, labels, preview, filters, counts, quick actions, all empty states |
| T-12 | UI: form | Required and length messages, input kept on failure, Cancel saves nothing |
| T-13 | UI: detail | Line breaks, dates, actions by state, no delete control |
| T-14 | UI: archive | Items, restore only, "Load more", Undo toast |
| T-15 | UI: errors and API client | Unreachable banner, 404, 409, local date in header near midnight, reload on date change |

Every acceptance criterion in PRD Section 10 must have at least one test named after its FR.

---

## 12. Setup and Run (Windows, PowerShell)

These apply once the code exists. Prerequisites: Python 3.12+ and a current Node.js LTS.

**Backend** (first terminal):

```powershell
cd backend
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements-dev.txt
.venv\Scripts\python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

**Frontend** (second terminal):

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. API docs are at `http://127.0.0.1:8000/docs`; calls there need the `X-Client-Date` header, so declare it as a header parameter for it to appear in the form.

`vite.config.ts` proxies `/api` to `http://127.0.0.1:8000`.

**Tests:**

```powershell
# from backend\
.venv\Scripts\python -m pytest

# from frontend\
npm test
```

Adding `--reload` to Uvicorn helps development, but **every reload erases all to-dos**.

---

## 13. Traceability

### Functional requirements

| Requirement | Design | Tests |
|-------------|--------|-------|
| FR-1  | `POST /api/todos`, TodoForm | T-1, T-12 |
| FR-2  | Section 4 rules, error format | T-2, T-12 |
| FR-3  | Create transition, list reload | T-1 |
| FR-4  | `GET /api/todos`, TodoItem | T-3, T-11 |
| FR-5  | `(due_date, created_seq)` sort | T-3 |
| FR-6  | `due_status`, StatusLabel | T-4, T-11 |
| FR-7  | `/complete` | T-5, T-11 |
| FR-8  | Display rules | T-11 |
| FR-9  | `/incomplete` | T-5 |
| FR-10 | `PUT /api/todos/{id}` | T-6, T-12 |
| FR-11 | `/archive` | T-7 |
| FR-12 | Toast with Undo, `/restore` | T-7, T-14 |
| FR-13 | `GET /api/archive`, Archive view | T-7, T-8, T-14 |
| FR-14 | ArchiveItem | T-14 |
| FR-15 | `409 TODO_ARCHIVED`, restore-only actions | T-5, T-13, T-14 |
| FR-16 | `/restore` | T-7 |
| FR-17 | No route, method or control | T-9, T-13 |
| FR-18 | `filter` parameter, FilterTabs | T-3, T-11 |
| FR-19 | `counts`, CountsBar | T-3, T-11 |
| FR-20 | EmptyState | T-11, T-14 |
| FR-21 | `GET /api/todos/{id}`, TodoDetail | T-13 |

### Edge cases

| Edge case | Design | Tests |
|-----------|--------|-------|
| EC-1 Past due date | Allowed; computed status | T-1, T-4 |
| EC-2 Spaces only | Trim before validating | T-2 |
| EC-3 Too long | Length rules, no `maxlength` | T-2, T-12 |
| EC-4 Due date passes | Computed per request; reload on date change | T-4, T-15 |
| EC-5 Overdue completed | `due_status` null when completed | T-4 |
| EC-6 Reopened past due | Computed status | T-4, T-5 |
| EC-7 Date moved to future | Recompute and re-sort | T-6 |
| EC-8 Restore past due | Computed status | T-7 |
| EC-9 Edit archived | `409`, no controls | T-5, T-6, T-13 |
| EC-10 Same titles | Identity is `id` | T-1 |
| EC-11 Immediate Undo | Restore keeps fields and `created_seq` | T-7, T-14 |
| EC-12 Large archive | Cursor paging | T-8 |
| EC-13 Line breaks | Display rules | T-11, T-13 |
| EC-14 Leave form | No save without Save | T-12 |

---

## 14. Known Limitations and Future Enhancements

### Limitations
- **Data is lost on backend restart** (deviation from the PRD).
- One backend worker only; no login; local use only.
- An open page updates the date status within about a minute of midnight, not instantly.
- Success metrics are not measured.

### Future enhancements
1. **Database persistence** (first v2 item): a new `TodoRepository` implementation, schema migrations, and database-side sorting and paging (which will extend the interface's `list` method).
2. Search across active and archived to-dos.
3. Export of history.
4. Authentication and hosting.
5. Other items in PRD Section 14. Permanent deletion stays excluded.

---

## 15. Assumptions and Open Points

### Decided for this TRD
| # | Point |
|---|-------|
| 1 | OQ-1 to OQ-7 follow the PRD's assumptions: Title shown first; past dates allowed; archived to-dos read-only; limits of 120 and 2,000; completed to-dos stay in the main list; no archive suggestion; no search. |
| 2 | "Today" is the browser's local date. |
| 3 | No persistence and no metric tracking in v1. |

### Assumptions made where the PRD is silent or unclear
| # | Assumption |
|---|------------|
| 4 | Input is trimmed before saving and length checks. |
| 5 | Repeating an action (for example, completing a completed to-do) is rejected with `409`. |
| 6 | "Most recently archived" means the order of the archive actions, even within one day. |
| 7 | The Undo message lasts 8 seconds. After that, restore from the Archive. |
| 8 | Archive paging uses 50 items per page. |

### Open points for the product owner
| # | Point | Current behaviour |
|---|-------|-------------------|
| 9  | If every to-do is archived, the main list says "You have no to-dos yet", which may read oddly. | PRD wording kept |
| 10 | Should the app tell the user that data is not saved across restarts? | No notice |
| 11 | The PRD's permanence promise and its "zero lost data" metric cannot be met until v2. | Accepted for v1 |
