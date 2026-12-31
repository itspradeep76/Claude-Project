import { act, screen, waitFor } from "@testing-library/react";
import { TOAST_MS } from "../components/Toast";
import { fakeApi } from "./fakeApi";
import { fakeClock, renderApp } from "./render";

beforeEach(() => fakeClock(2026, 12, 30));

const archived = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    title: `Old ${i + 1}`,
    is_archived: true,
    archived_on: "2026-12-28",
  }));
const rows = () => screen.queryAllByRole("heading", { level: 2 });

describe("T-14 archive", () => {
  it("FR-13 FR-14 lists newest first with status and Archived On, restore only", async () => {
    fakeApi([...archived(1), { ...archived(1)[0], title: "Newer", is_completed: true }]);
    renderApp("/archive");
    await screen.findByRole("link", { name: "Newer" });
    expect(rows().map((h) => h.textContent)).toEqual(["Newer", "Old 1"]);
    expect(screen.getByText("Completed")).toBeInTheDocument();
    expect(screen.getByText("Not completed")).toBeInTheDocument();
    expect(screen.getAllByText("Archived On 28 Dec 2026")).toHaveLength(2);
    const buttons = screen.getAllByRole("button").map((b) => b.textContent);
    expect(buttons).toEqual(["Restore", "Restore"]);
  });

  it("FR-20 shows the empty archive message", async () => {
    fakeApi();
    renderApp("/archive");
    expect(
      await screen.findByText("Nothing archived yet. Archived to-dos will appear here."),
    ).toBeInTheDocument();
  });

  it("FR-13 EC-12 loads more, and a restore keeps the pages already loaded", async () => {
    fakeApi(archived(120));
    const { user } = renderApp("/archive");
    await user.click(await screen.findByRole("button", { name: "Load more" }));
    await waitFor(() => expect(rows()).toHaveLength(100));
    await user.click(screen.getByRole("button", { name: "Load more" }));
    await waitFor(() => expect(rows()).toHaveLength(120));
    expect(screen.queryByRole("button", { name: "Load more" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Restore: Old 1" }));
    await waitFor(() => expect(rows()).toHaveLength(119));
  });

  it("FR-16 restores a to-do to the main list", async () => {
    fakeApi([{ title: "Old", is_archived: true, is_completed: true }]);
    const { user } = renderApp("/archive");
    await user.click(await screen.findByRole("button", { name: "Restore: Old" }));
    await screen.findByText(/Nothing archived yet/);
    await user.click(screen.getByRole("link", { name: "To-Dos" }));
    expect(
      await screen.findByRole("button", { name: "Mark not complete: Old" }),
    ).toBeInTheDocument();
  });

  it("FR-12 Undo restores the to-do, even after navigating", async () => {
    fakeApi([{ title: "Bill" }]);
    const { user } = renderApp();
    await user.click(await screen.findByRole("button", { name: "Archive: Bill" }));
    const undo = await screen.findByRole("button", { name: "Undo" });
    await user.click(screen.getByRole("link", { name: "Archive" }));
    await screen.findByRole("link", { name: "Bill" });
    await user.click(undo);
    expect(await screen.findByText(/Nothing archived yet/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Undo" })).not.toBeInTheDocument();
  });

  it("FR-12 the Undo message lasts 8 seconds and pauses while hovered", async () => {
    fakeApi([{ title: "Bill" }]);
    const { user } = renderApp();
    await user.click(await screen.findByRole("button", { name: "Archive: Bill" }));
    const message = await screen.findByText("To-do archived.");
    await user.hover(message);
    await act(() => vi.advanceTimersByTimeAsync(TOAST_MS * 2));
    expect(message).toBeInTheDocument();
    await user.unhover(message);
    await act(() => vi.advanceTimersByTimeAsync(TOAST_MS));
    expect(screen.queryByText("To-do archived.")).not.toBeInTheDocument();
  });
});
