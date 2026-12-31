import { Link, NavLink, Outlet } from "react-router-dom";

export function Layout() {
  return (
    <>
      <header className="header">
        <nav aria-label="Main">
          <NavLink to="/" end>
            To-Dos
          </NavLink>
          <NavLink to="/archive">Archive</NavLink>
        </nav>
        <Link to="/todos/new" className="button primary">
          Add To-Do
        </Link>
      </header>
      <main>
        <Outlet />
      </main>
    </>
  );
}
