import type { Invariant } from "../../lib/dev-invariants";

export type MailSelectionSyncStatus = "idle" | "pending" | "ready" | "error";

export type MailSelectionSyncState = {
  status: MailSelectionSyncStatus;
  threadId: string | null;
};

export type MailSelectionSyncEvent =
  | { type: "begin"; threadId: string | null }
  | { type: "succeed"; threadId: string | null }
  | { type: "fail"; threadId: string | null };

export const INITIAL_MAIL_SELECTION_SYNC_STATE: MailSelectionSyncState = {
  status: "idle",
  threadId: null,
};

export function mailSelectionSyncReducer(
  state: MailSelectionSyncState,
  event: MailSelectionSyncEvent,
): MailSelectionSyncState {
  if (event.type === "begin") {
    return { status: "pending", threadId: event.threadId };
  }

  if (state.status !== "pending" || state.threadId !== event.threadId) {
    return state;
  }

  return {
    status: event.type === "succeed" ? "ready" : "error",
    threadId: event.threadId,
  };
}

export function getMailSelectionSyncStatus(
  state: MailSelectionSyncState,
  threadId: string | null,
): MailSelectionSyncStatus {
  if (threadId === null) return "idle";
  if (state.threadId !== threadId) return "pending";
  return state.status;
}

export function canReadSelectedGmailThread(
  state: MailSelectionSyncState,
  threadId: string | null,
): boolean {
  return (
    threadId !== null && state.status === "ready" && state.threadId === threadId
  );
}

export function getMailThreadBodyLoadState(options: {
  hasMessages: boolean;
  selectionStatus: MailSelectionSyncStatus;
  queryPending: boolean;
  queryError: boolean;
}): { loading: boolean; error: boolean } {
  if (options.hasMessages) return { loading: false, error: false };
  return {
    loading:
      options.selectionStatus === "pending" ||
      (options.selectionStatus === "ready" && options.queryPending),
    error:
      options.selectionStatus === "error" ||
      (options.selectionStatus === "ready" && options.queryError),
  };
}

export function isSelectionRace(errorCode: string | undefined): boolean {
  return errorCode === "mail_thread_not_selected";
}

export function selectionRaceRetry(
  failureCount: number,
  errorCode: string | undefined,
): boolean | undefined {
  return isSelectionRace(errorCode) ? failureCount < 2 : undefined;
}

const SELECTION_RACE_FAST_RETRY_MS = 150;
const SELECTION_RACE_SLOW_RETRY_MS = 1_500;

export function selectionRaceRetryDelay(failureCount: number): number {
  return failureCount === 0
    ? SELECTION_RACE_FAST_RETRY_MS
    : SELECTION_RACE_SLOW_RETRY_MS;
}

const RATE_LIMITED_READ_MAX_WAIT_MS = 2_147_483_647 - 1_750;

function rateLimitedRetryAfterMs(error: unknown): number | undefined {
  if (!error || typeof error !== "object") return undefined;
  const { errorCode, code, retryAfterMs, details } = error as {
    code?: unknown;
    errorCode?: unknown;
    retryAfterMs?: unknown;
    details?: unknown;
  };
  if ((errorCode ?? code) !== "gmail_rate_limited") return undefined;
  const detailSeconds =
    details && typeof details === "object" && !Array.isArray(details)
      ? (details as { retryAfterSeconds?: unknown }).retryAfterSeconds
      : undefined;
  const headerDelay =
    typeof retryAfterMs === "number" && Number.isFinite(retryAfterMs)
      ? retryAfterMs
      : 0;
  const detailDelay =
    typeof detailSeconds === "number" && Number.isFinite(detailSeconds)
      ? detailSeconds * 1_000
      : 0;
  const delay = Math.max(headerDelay, detailDelay);
  return delay > 0 && delay <= RATE_LIMITED_READ_MAX_WAIT_MS
    ? delay
    : undefined;
}

export function rateLimitedReadRetry(
  failureCount: number,
  error: unknown,
): boolean | undefined {
  return rateLimitedRetryAfterMs(error) === undefined
    ? undefined
    : failureCount < 2;
}

export function rateLimitedReadRetryDelay(error: unknown): number {
  return (rateLimitedRetryAfterMs(error) ?? 0) + 250 + Math.random() * 1_500;
}

export function createRateLimitedReadGuard() {
  let retryAt = 0;
  let lastError: unknown;
  return {
    beforeSend: async () => {
      const remaining = retryAt - Date.now();
      if (remaining <= 0) return;
      const source = lastError as { message?: unknown };
      throw Object.assign(
        new Error(
          typeof source.message === "string"
            ? source.message
            : "Gmail asked us to slow down. Try again shortly.",
        ),
        {
          status: 429,
          errorCode: "gmail_rate_limited",
          code: "gmail_rate_limited",
          retryAfterMs: remaining,
          details: { retryAfterSeconds: Math.ceil(remaining / 1_000) },
        },
      );
    },
    onServerError: (error: unknown) => {
      const delay = rateLimitedRetryAfterMs(error);
      if (delay === undefined || retryAt > Date.now()) return;
      retryAt = Date.now() + delay;
      lastError = error;
    },
  };
}

const rateLimitedReadGuards = new Map<
  string,
  ReturnType<typeof createRateLimitedReadGuard>
>();

export function getRateLimitedReadGuard(scope: string) {
  const existing = rateLimitedReadGuards.get(scope);
  if (existing) return existing;
  const guard = createRateLimitedReadGuard();
  rateLimitedReadGuards.set(scope, guard);
  if (rateLimitedReadGuards.size > 200) {
    const oldest = rateLimitedReadGuards.keys().next().value;
    if (oldest !== undefined) rateLimitedReadGuards.delete(oldest);
  }
  return guard;
}

export const mailSelectionSyncInvariants: readonly Invariant<
  MailSelectionSyncState,
  MailSelectionSyncEvent
>[] = [
  {
    name: "begin always yields pending for the requested thread",
    holds: (_prev, next, event) =>
      event.type !== "begin" ||
      (next.status === "pending" && next.threadId === event.threadId),
  },
  {
    name: "succeed/fail only settle a pending sync for the same thread",
    holds: (prev, next, event) =>
      event.type === "begin" ||
      next === prev ||
      (prev.status === "pending" && prev.threadId === event.threadId),
  },
  {
    name: "a settled sync never changes thread id",
    holds: (prev, next, event) =>
      event.type === "begin" || next.threadId === prev.threadId,
  },
  {
    name: "a stale result is a true no-op (same state reference)",
    holds: (prev, next, event) =>
      event.type === "begin" ||
      (prev.status === "pending" && prev.threadId === event.threadId) ||
      next === prev,
  },
];
