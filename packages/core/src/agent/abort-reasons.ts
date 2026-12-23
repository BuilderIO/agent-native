export const SERVER_OWNED_ABORT_REASONS = new Set([
  "no_progress",
  "run_timeout",
  "background_automation_hard_timeout",
]);

/**
 * Finalization skips the terminal write for this reason because the worker's
 * fence is already stale; an abort for lost ownership spelled any other way
 * makes finalization attempt a fenced write that must fail.
 */
export const EXECUTION_LEASE_LOST_ABORT_REASON = "execution_lease_lost";

export const EXECUTION_LEASE_LOST_ERROR = {
  code: `aborted_${EXECUTION_LEASE_LOST_ABORT_REASON}`,
  message:
    "The agent run stopped because the server lost track of it. Unsaved output may be missing.",
  retryable: false,
} as const;

/** A person (or a newer run they started) asked this run to stop. */
export function isRequestedStopAbortReason(reason: string): boolean {
  return (
    reason === "user" ||
    reason === "abort" ||
    reason === "displaced" ||
    reason.startsWith("user_")
  );
}

export function clientAbortReason(raw: unknown): string {
  if (typeof raw !== "string") return "user";
  const reason = raw.trim();
  if (!/^[a-z0-9_-]{1,64}$/i.test(reason)) return "user";
  // Lease loss belongs to the worker. Keep the existing cancellation outcome
  // for external run loops while rejecting client claims to this reason.
  const normalized = reason.toLowerCase();
  return normalized === EXECUTION_LEASE_LOST_ABORT_REASON ||
    SERVER_OWNED_ABORT_REASONS.has(normalized)
    ? "user"
    : reason;
}
