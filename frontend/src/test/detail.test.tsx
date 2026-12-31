import { screen } from "@testing-library/react";
import { fakeApi } from "./fakeApi";
import { fakeClock, renderApp } from "./render";

beforeEach(() => fakeClock(2026, 12, 30));

const controls = () =>
  [...screen.getByRole("article").querySelectorAll("button, a")].map((el) => el.textContent);

describe("T-13 detail", () => {
  it("FR-21 shows the full description with line breaks and the applicable dates", async () => {
    fakeApi([
      {
        title: "Bill",
        description: "one\ntwo",
        is_completed: true,
        completed_on: "2026-12-20",
      },
    ]);
    renderApp("/todos/id-1");
    await screen.findByRole("heading", { name: "Bill" });
    expect(document.querySelector(".description")!.textContent).toBe("one\ntwo");
    expect(screen.getByText("1 Dec 2026")).toBeInTheDocument();
    expect(screen.getByText("20 Dec 2026")).toBeInTheDocument();
    expect(screen.queryByText("Archived On")).not.toBeInTheDocument();
  });

  it("FR-17 offers edit, complete and archive for an open to-do, and nothing else", async () => {
    fakeApi([{ title: "Bill" }]);
    renderApp("/todos/id-1");
    await screen.findByRole("article");
    expect(controls()).toEqual(["Edit", "Mark complete", "Archive"]);
  });

  it("FR-15 FR-17 offers only Restore for an archived to-do", async () => {
    fakeApi([{ title: "Old", is_archived: true, archived_on: "2026-12-28" }]);
    renderApp("/todos/id-1");
    await screen.findByRole("article");
    expect(controls()).toEqual(["Restore"]);
    expect(screen.getByText("28 Dec 2026")).toBeInTheDocument();
  });

  it("FR-11 returns to the main list after archiving", async () => {
    fakeApi([{ title: "Bill" }]);
    const { user } = renderApp("/todos/id-1");
    await user.click(await screen.findByRole("button", { name: "Archive" }));
    expect(await screen.findByRole("heading", { name: "Your To-Dos" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Undo" })).toBeInTheDocument();
  });
});
