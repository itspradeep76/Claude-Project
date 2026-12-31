import type { ApiError } from "../types/todo";
import { toLocalISODate } from "../utils/date";

export const TIMEOUT_MS = 10_000;

export class ApiFailure extends Error implements ApiError {
  constructor(
    readonly code: string,
    message: string,
    readonly status: number | null = null,
    readonly fields?: ApiError["fields"],
  ) {
    super(message);
    this.name = "ApiFailure";
  }
}

const UNREACHABLE = "Can't reach the server. Check that the backend is running.";
const UNEXPECTED = "Something went wrong. Please try again.";

interface RequestOptions {
  method?: "GET" | "POST" | "PUT";
  body?: unknown;
  signal?: AbortSignal;
}

/**
 * Sends one request. Every failure is thrown as an ApiFailure, except an abort
 * requested by the caller, which is re-thrown so it can be ignored.
 */
export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, signal } = options;
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal?.aborted) abort();
  signal?.addEventListener("abort", abort);
  const timer = setTimeout(abort, TIMEOUT_MS);

  const headers: Record<string, string> = { "X-Client-Date": toLocalISODate() };
  if (body !== undefined) headers["Content-Type"] = "application/json";

  try {
    const response = await fetch(`/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    const text = await response.text();
    const payload = parseJson(text);

    if (response.ok) {
      if (payload === undefined) throw new ApiFailure("UNEXPECTED", UNEXPECTED, response.status);
      return payload as T;
    }

    const error = (payload as { error?: ApiError } | undefined)?.error;
    if (error?.code) {
      throw new ApiFailure(error.code, error.message, response.status, error.fields);
    }
    // A 5xx without the error format is what the Vite proxy returns when the backend is down.
    if (response.status >= 500) throw new ApiFailure("UNREACHABLE", UNREACHABLE, response.status);
    throw new ApiFailure("UNEXPECTED", UNEXPECTED, response.status);
  } catch (error) {
    if (error instanceof ApiFailure) throw error;
    if (signal?.aborted) throw error;
    throw new ApiFailure("UNREACHABLE", UNREACHABLE);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
  }
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

export function toFailure(error: unknown): ApiFailure {
  return error instanceof ApiFailure ? error : new ApiFailure("UNEXPECTED", UNEXPECTED);
}

/** The text shown to the user for a failure (TRD section 9). */
export function errorMessage(error: ApiFailure): string {
  switch (error.code) {
    case "UNREACHABLE":
      return UNREACHABLE;
    case "TODO_NOT_FOUND":
      return "This to-do can't be found. The server may have restarted.";
    case "TODO_ARCHIVED":
    case "INVALID_TRANSITION":
      return "This to-do has changed. The view has been refreshed.";
    case "VALIDATION_ERROR":
      return error.message;
    default:
      return UNEXPECTED;
  }
}
