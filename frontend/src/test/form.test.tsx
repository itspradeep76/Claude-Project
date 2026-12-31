import { fireEvent, screen } from "@testing-library/react";
import { apiError, fakeApi } from "./fakeApi";
import { fakeClock, renderApp } from "./render";

beforeEach(() => fakeClock(2026, 12, 30));

const save = () => screen.getByRole("button", { name: "Save" });
const title = () => screen.getByLabelText(/^Title/);
const description = () => screen.getByLabelText(/^Description/);
const due = () => screen.getByLabelText(/^Due Date/);

describe("T-12 form", () => {
  it("FR-1 FR-3 creates a trimmed to-do and shows it in the list", async () => {
    const api = fakeApi();
    const { user } = renderApp("/todos/new");
    await user.type(title(), "  Pay bill  ");
    await user.type(description(), "Online");
    fireEvent.change(due(), { target: { value: "2027-01-02" } });
    await user.click(save());
    expect(await screen.findByRole("link", { name: "Pay bill" })).toBeInTheDocument();
    expect(api.calls.find((c) => c.method === "POST")!.body).toEqual({
      title: "Pay bill",
      description: "Online",
      due_date: "2027-01-02",
    });
  });

  it("FR-2 shows required messages, focuses the first invalid field and saves nothing", async () => {
    const api = fakeApi();
    const { user } = renderApp("/todos/new");
    await user.type(title(), "   ");
    await user.click(save());
    expect(screen.getByText("Title is required.")).toBeInTheDocument();
    expect(screen.getByText("Description is required.")).toBeInTheDocument();
    expect(screen.getByText("Due Date is required.")).toBeInTheDocument();
    expect(title()).toHaveFocus();
    expect(title()).toHaveAccessibleDescription(/Title is required\./);
    expect(api.calls).toHaveLength(0);
  });

  it("FR-2 states the limits, blocks Save and never cuts text", () => {
    fakeApi();
    renderApp("/todos/new");
    fireEvent.change(title(), { target: { value: "x".repeat(121) } });
    expect(screen.getByText("Title must be 120 characters or fewer.")).toBeInTheDocument();
    expect(title()).not.toHaveAttribute("maxlength");
    expect(title()).toHaveValue("x".repeat(121));
    expect(save()).toBeDisabled();
    fireEvent.change(title(), { target: { value: "😀".repeat(120) } });
    expect(save()).toBeEnabled();
    fireEvent.change(description(), { target: { value: "x".repeat(2001) } });
    expect(screen.getByText("Description must be 2,000 characters or fewer.")).toBeInTheDocument();
    expect(save()).toBeDisabled();
  });

  it("FR-2 keeps the input and shows server field messages on 422", async () => {
    const api = fakeApi([{ title: "Old" }]);
    api.overrides.push((method) =>
      method === "PUT"
        ? apiError(422, "VALIDATION_ERROR", { due_date: "Enter a valid date." })
        : undefined,
    );
    const { user } = renderApp("/todos/id-1/edit");
    await user.type(await screen.findByLabelText(/^Title/), " new");
    await user.click(save());
    expect(await screen.findByText("Enter a valid date.")).toBeInTheDocument();
    expect(title()).toHaveValue("Old new");
    expect(due()).toHaveFocus();
  });

  it("FR-10 saves an edit and shows the new date", async () => {
    fakeApi([{ title: "Bill" }]);
    const { user } = renderApp("/todos/id-1/edit");
    fireEvent.change(await screen.findByLabelText(/^Due Date/), {
      target: { value: "2027-03-01" },
    });
    await user.click(save());
    expect(await screen.findByText("1 Mar 2027")).toBeInTheDocument();
  });

  it("FR-10 does not save a cleared title", async () => {
    const api = fakeApi([{ title: "Bill" }]);
    const { user } = renderApp("/todos/id-1/edit");
    await user.clear(await screen.findByLabelText(/^Title/));
    await user.click(save());
    expect(screen.getByText("Title is required.")).toBeInTheDocument();
    expect(api.calls.some((c) => c.method === "PUT")).toBe(false);
  });

  it("FR-10 EC-14 Cancel saves nothing", async () => {
    const api = fakeApi([{ title: "Bill" }]);
    const { user } = renderApp("/todos/id-1/edit");
    await user.type(await screen.findByLabelText(/^Title/), " changed");
    await user.click(screen.getByRole("link", { name: "Cancel" }));
    expect(await screen.findByRole("heading", { name: "Bill" })).toBeInTheDocument();
    expect(api.calls.some((c) => c.method !== "GET")).toBe(false);
  });

  it("does not overwrite typed input when the window regains focus", async () => {
    const api = fakeApi([{ title: "Bill" }]);
    const { user } = renderApp("/todos/id-1/edit");
    await user.type(await screen.findByLabelText(/^Title/), " typed");
    api.todos[0]!.title = "Changed elsewhere";
    fireEvent.focus(window);
    await vi.waitFor(() => expect(api.calls).toHaveLength(2));
    expect(title()).toHaveValue("Bill typed");
  });

  it("FR-15 redirects the edit route of an archived to-do to its detail", async () => {
    fakeApi([{ title: "Old", is_archived: true }]);
    renderApp("/todos/id-1/edit");
    expect(await screen.findByRole("button", { name: "Restore" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save" })).not.toBeInTheDocument();
  });
});
