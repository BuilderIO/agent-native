import { isCancelledError } from "@tanstack/react-query";

export function isMailReadCancelled(error: unknown): boolean {
  const seen = new Set<object>();
  while (error && typeof error === "object" && !seen.has(error)) {
    const { name, cause, status, statusCode, timedOut } = error as {
      name?: unknown;
      cause?: unknown;
      status?: number;
      statusCode?: number;
      timedOut?: boolean;
    };
    if (timedOut === true || (status ?? statusCode ?? 0) >= 400) return false;
    if (name === "AbortError" || isCancelledError(error)) return true;
    seen.add(error);
    error = cause;
  }
  return false;
}
