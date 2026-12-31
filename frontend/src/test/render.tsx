import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { App } from "../App";

export function renderApp(route = "/") {
  const user = userEvent.setup();
  const view = render(
    <MemoryRouter initialEntries={[route]}>
      <App />
    </MemoryRouter>,
  );
  return { user, ...view };
}

/** Freezes "now" at a local time, while still letting timers run. */
export function fakeClock(year: number, month: number, day: number, hour = 12, minute = 0) {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(new Date(year, month - 1, day, hour, minute));
}
