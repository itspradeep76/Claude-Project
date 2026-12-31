import { Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { ToastProvider } from "./components/Toast";
import { Archive } from "./views/Archive";
import { MainList } from "./views/MainList";
import { TodoDetail } from "./views/TodoDetail";
import { TodoForm } from "./views/TodoForm";

/** The router is supplied by the caller: the browser one in main.tsx, a memory one in tests. */
export function App() {
  return (
    <ToastProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<MainList />} />
          <Route path="/todos/new" element={<TodoForm />} />
          <Route path="/todos/:id" element={<TodoDetail />} />
          <Route path="/todos/:id/edit" element={<TodoForm />} />
          <Route path="/archive" element={<Archive />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </ToastProvider>
  );
}
