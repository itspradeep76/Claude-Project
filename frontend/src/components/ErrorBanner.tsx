import { Link } from "react-router-dom";
import { errorMessage, type ApiFailure } from "../api/client";

export function ErrorBanner({ error, onRetry }: { error: ApiFailure; onRetry?: () => void }) {
  return (
    <div className="banner" role="alert">
      <p>{errorMessage(error)}</p>
      {error.code === "TODO_NOT_FOUND" && <Link to="/">Back to your to-dos</Link>}
      {error.code === "UNREACHABLE" && onRetry && (
        <button type="button" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  );
}
