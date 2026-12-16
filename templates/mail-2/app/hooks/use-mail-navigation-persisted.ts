import { readClientAppState } from "@agent-native/core/client/application-state";
import { useQuery } from "@tanstack/react-query";

import { TAB_ID } from "../lib/tab-id";

const NAVIGATION_READ_ATTEMPTS = 8;
const NAVIGATION_READ_BASE_MS = 500;
const NAVIGATION_READ_MAX_MS = 8_000;
const NAVIGATION_READ_JITTER_RATIO = 0.25;

export type MailNavigationPersistence = "pending" | "persisted" | "failed";

export function computeNavigationReadDelayMs(
  attempt: number,
  random: () => number = Math.random,
): number {
  const base = Math.min(
    NAVIGATION_READ_MAX_MS,
    NAVIGATION_READ_BASE_MS * 2 ** attempt,
  );
  const clampedRandom = Math.min(1, Math.max(0, random()));
  return Math.round(base + base * NAVIGATION_READ_JITTER_RATIO * clampedRandom);
}

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(done, ms);
    function done() {
      clearTimeout(timer);
      signal.removeEventListener("abort", done);
      resolve();
    }
    signal.addEventListener("abort", done);
  });
}

async function readNavigationPersistence(
  signal: AbortSignal,
): Promise<MailNavigationPersistence> {
  const lastAttempt = NAVIGATION_READ_ATTEMPTS - 1;
  for (let attempt = 0; attempt <= lastAttempt; attempt += 1) {
    try {
      if ((await readClientAppState("navigation")) !== null) {
        return "persisted";
      }
    } catch (error) {
      if (attempt === lastAttempt) throw error;
    }
    if (attempt === lastAttempt) break;
    await wait(computeNavigationReadDelayMs(attempt), signal);
    if (signal.aborted) throw new DOMException("Aborted", "AbortError");
  }
  return "failed";
}

/**
 * Whether this tab's navigation state has reached the server. Reads that the
 * server answers from that state (a 409 until Mail is the active view) wait
 * for it, since a new tab writes it after a debounce.
 */
export function useMailNavigationPersisted(
  enabled = true,
): MailNavigationPersistence {
  const query = useQuery({
    queryKey: ["mail-navigation-persisted", TAB_ID],
    queryFn: ({ signal }) => readNavigationPersistence(signal),
    enabled,
    staleTime: (current) => (current.state.data === "failed" ? 0 : Infinity),
    retry: false,
  });
  if (query.isError) return "failed";
  return query.data ?? "pending";
}
