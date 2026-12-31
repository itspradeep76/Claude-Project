import { act, fireEvent, screen } from "@testing-library/react";
import { TIMEOUT_MS, request } from "../api/client";
import { apiError, fakeApi } from "./fakeApi";
import { fakeClock, renderApp } from "./render";

const UNREACHABLE = "Can't reach the server. Check that the backend is running.";

beforeEach(() => fakeClock(2026, 12, 30));

describe("T-15 errors and API client", () => {
  it.each([
    ["a network error", () => Promise.reject(new TypeError("failed"))],
    ["a bare 5xx from the proxy", () => Promise.resolve(new Response("", { status: 502 }))],
  ])("shows the unreachable banner for %s, with Retry and no empty state", async (_, fail) => {
    const api = fakeApi();
    api.overrides.push(fail);
    const { user } = renderApp();
    expect(await screen.findByText(UNREACHABLE)).toBeInTheDocument();
    expect(screen.queryByText(/You have no to-dos yet/)).not.toBeInTheDocument();
    api.overrides.length = 0;
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText(/You have no to-dos yet/)).toBeInTheDocument();
  });

  it("shows the general message for a 500", async () => {
    const api = fakeApi();
    api.overrides.push(() => apiError(500, "INTERNAL_ERROR"));
    renderApp();
    expect(await screen.findByText("Something went wrong. Please try again.")).toBeInTheDocument();
  });

  it("shows the not found message with a link for a 404", async () => {
    fakeApi();
    renderApp("/todos/missing");
    expect(await screen.findByText(/This to-do can't be found/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to your to-dos" })).toHaveAttribute("href", "/");
  });

  it("on 409 explains, refreshes the view and does not retry the write", async () => {
    const api = fakeApi([{ title: "Bill" }]);
    api.overrides.push((method) => {
      if (method !== "POST") return undefined;
      api.todos[0]!.is_completed = true;
      return apiError(409, "INVALID_TRANSITION");
    });
    const { user } = renderApp();
    await user.click(await screen.findByRole("button", { name: "Mark complete: Bill" }));
    expect(
      await screen.findByText("This to-do has changed. The view has been refreshed."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Mark not complete: Bill" })).toBeInTheDocument();
    expect(api.calls.filter((c) => c.method === "POST")).toHaveLength(1);
  });

  it("times out after 10 seconds", async () => {
    vi.stubGlobal("fetch", (_: string, init: RequestInit) => {
      return new Promise((_resolve, reject) => {
        init.signal!.addEventListener("abort", () => reject(new DOMException("", "AbortError")));
      });
    });
    const result = expect(request("/todos")).rejects.toMatchObject({ code: "UNREACHABLE" });
    await vi.advanceTimersByTimeAsync(TIMEOUT_MS);
    await result;
  });

  it.each([
    [0, 5],
    [23, 55],
  ])("sends the local date in the header at %i:%i", async (hour, minute) => {
    fakeClock(2026, 12, 31, hour, minute);
    const api = fakeApi();
    renderApp();
    await screen.findByText(/You have no to-dos yet/);
    expect(api.calls[0]!.clientDate).toBe("2026-12-31");
  });

  it("EC-4 reloads when the local date changes", async () => {
    fakeClock(2026, 12, 30, 23, 59);
    fakeApi([{ title: "Bill", due_date: "2026-12-30" }]);
    renderApp();
    expect(await screen.findByText("Due Today")).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(61_000));
    expect(await screen.findByText("Overdue")).toBeInTheDocument();
  });

  it("reloads when the window regains focus", async () => {
    const api = fakeApi();
    renderApp();
    await screen.findByText(/You have no to-dos yet/);
    api.add({ title: "New elsewhere" });
    fireEvent.focus(window);
    expect(await screen.findByRole("link", { name: "New elsewhere" })).toBeInTheDocument();
  });
});
