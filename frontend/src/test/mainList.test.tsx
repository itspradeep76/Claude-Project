import { screen, waitFor, within } from "@testing-library/react";
import { fakeApi } from "./fakeApi";
import { fakeClock, renderApp } from "./render";

beforeEach(() => fakeClock(2026, 12, 30));

const item = async (title: string) =>
  (await screen.findByRole("link", { name: title })).closest("li")!;

describe("T-11 main list", () => {
  it("FR-4 FR-5 shows non-archived to-dos in due date order with a one-line preview", async () => {
    fakeApi([
      { title: "Later", due_date: "2027-01-05", description: "line one\nline two" },
      { title: "Sooner", due_date: "2026-12-31" },
      { title: "Gone", is_archived: true },
    ]);
    renderApp();
    await screen.findByRole("link", { name: "Later" });
    const headings = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(headings).toEqual(["Sooner", "Later"]);
    expect(screen.getByText("line one line two")).toBeInTheDocument();
    expect(screen.getByText("Due 5 Jan 2027")).toBeInTheDocument();
  });

  it("FR-6 labels overdue and due today, but never a completed to-do", async () => {
    fakeApi([
      { title: "Late", due_date: "2026-12-29" },
      { title: "Now", due_date: "2026-12-30" },
      { title: "Done", due_date: "2026-12-29", is_completed: true },
    ]);
    renderApp();
    expect(within(await item("Late")).getByText("Overdue")).toBeInTheDocument();
    expect(within(await item("Now")).getByText("Due Today")).toBeInTheDocument();
    expect(within(await item("Now")).queryByText("Overdue")).not.toBeInTheDocument();
    expect(within(await item("Done")).getByText("Completed")).toBeInTheDocument();
    expect(within(await item("Done")).queryByText("Overdue")).not.toBeInTheDocument();
  });

  it("FR-7 FR-8 FR-9 completes and reopens a to-do in one action", async () => {
    const api = fakeApi([{ title: "Bill" }]);
    const { user } = renderApp();
    await user.click(await screen.findByRole("button", { name: "Mark complete: Bill" }));
    const reopen = await screen.findByRole("button", { name: "Mark not complete: Bill" });
    expect(await item("Bill")).toHaveClass("done");
    expect(api.todos[0]!.completed_on).toBe("2026-12-30");
    await user.click(reopen);
    await screen.findByRole("button", { name: "Mark complete: Bill" });
    expect(api.todos[0]!.completed_on).toBeNull();
  });

  it("FR-18 FR-19 filters the list and keeps counts for all non-archived to-dos", async () => {
    fakeApi([
      { title: "A1", due_date: "2026-12-01" },
      { title: "A2", due_date: "2027-02-01" },
      { title: "A3", due_date: "2027-02-01" },
      { title: "A4", due_date: "2027-02-01" },
      { title: "C1", is_completed: true },
      { title: "C2", is_completed: true },
    ]);
    const { user } = renderApp();
    await screen.findByRole("link", { name: "A1" });
    const counts = () => screen.getByRole("list", { name: "Counts" }).textContent;
    expect(counts()).toBe("Active: 4Completed: 2Overdue: 1");
    expect(screen.getByRole("link", { name: "All" })).toHaveAttribute("aria-current", "true");

    await user.click(screen.getByRole("link", { name: "Completed" }));
    await screen.findByRole("link", { name: "C1" });
    expect(screen.queryByRole("link", { name: "A1" })).not.toBeInTheDocument();
    expect(counts()).toBe("Active: 4Completed: 2Overdue: 1");

    await user.click(screen.getByRole("link", { name: "Active" }));
    await screen.findByRole("link", { name: "A1" });
    expect(screen.queryByRole("link", { name: "C1" })).not.toBeInTheDocument();
  });

  it.each([
    ["/", "You have no to-dos yet. Add your first one to get started."],
    ["/?filter=active", "Nothing outstanding. You're all caught up!"],
    ["/?filter=completed", "No completed to-dos yet."],
  ])("FR-20 shows the empty state for %s", async (route, message) => {
    fakeApi();
    renderApp(route);
    expect(await screen.findByText(message)).toBeInTheDocument();
  });

  it("FR-11 removes an archived to-do straight away", async () => {
    fakeApi([{ title: "Bill" }]);
    const { user } = renderApp();
    await user.click(await screen.findByRole("button", { name: "Archive: Bill" }));
    await waitFor(() =>
      expect(screen.queryByRole("link", { name: "Bill" })).not.toBeInTheDocument(),
    );
    expect(screen.getByRole("status")).toHaveTextContent("To-do archived.");
  });
});
