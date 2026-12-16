import { getSetting, putSetting } from "@agent-native/core/settings";

/**
 * Durable paused-state event for a mailbox: one row per account, rewritten only
 * when the state changes, so a dead-man reads "since when and why" without
 * counting refusals. The shape is fixed (version 1) and agreed with the fleet
 * reader; an unreadable or unknown-version row is the reader's error state, never
 * "not paused".
 */
export type PausedStateName = "paused" | "backing-off" | "clear";
export type PausedStateReason =
  | "latch"
  | "runtime-row"
  | "gmail-429"
  | "background-refused"
  | "unreadable-setting";

export interface PausedStateEvent {
  version: 1;
  account: string;
  state: PausedStateName;
  reason: PausedStateReason | null;
  since: string;
  episodeId: string;
  lastChangeAt: string;
  clearedAt: string | null;
  retryAfterMs: number | null;
}

export interface PausedStateStore {
  read(account: string): Promise<PausedStateEvent | null>;
  write(account: string, event: PausedStateEvent): Promise<void>;
}

export const PAUSED_STATE_KEY_PREFIX = "mail2.pausedState:";

export const settingsPausedStateStore: PausedStateStore = {
  async read(account) {
    const value = await getSetting(PAUSED_STATE_KEY_PREFIX + account, {
      bypassCache: true,
    });
    return value == null ? null : (value as unknown as PausedStateEvent);
  },
  async write(account, event) {
    await putSetting(
      PAUSED_STATE_KEY_PREFIX + account,
      event as unknown as Record<string, unknown>,
    );
  },
};

// A clear answer is remembered briefly so the hot path skips the database; another
// instance may have started an episode since, so it is re-read after this long.
const CLEAR_RECHECK_MS = 30_000;
const lastWritten = new Map<string, { state: PausedStateName; at: number }>();

export function resetPausedStateForTests(): void {
  lastWritten.clear();
}

/**
 * Record the account's state. Returns true when this call changed the stored
 * episode (entered, switched, or left one), false when it was the same state
 * again. A write failure is thrown to the caller, which must not hide it.
 */
export async function notePausedState(
  input: {
    account: string;
    state: PausedStateName;
    reason?: PausedStateReason;
    retryAfterMs?: number;
    now?: () => Date;
  },
  store: PausedStateStore = settingsPausedStateStore,
): Promise<boolean> {
  const account = input.account.trim().toLowerCase();
  // The hot path (every Gmail call) must not touch the database while nothing changes.
  const known = lastWritten.get(account);
  if (
    input.state === "clear" &&
    known?.state === "clear" &&
    Date.now() - known.at < CLEAR_RECHECK_MS
  )
    return false;
  const current = await store.read(account);
  const at = (input.now?.() ?? new Date()).toISOString();
  if (current?.version === 1 && current.state === input.state) {
    lastWritten.set(account, { state: input.state, at: Date.now() });
    return false;
  }
  if (!current && input.state === "clear") {
    lastWritten.set(account, { state: "clear", at: Date.now() });
    return false;
  }
  const continuing = current?.version === 1 && current.state !== "clear";
  const event: PausedStateEvent =
    input.state === "clear"
      ? {
          version: 1,
          account,
          state: "clear",
          reason: null,
          since: at,
          episodeId: current?.episodeId ?? `${account}@${at}`,
          lastChangeAt: at,
          clearedAt: at,
          retryAfterMs: null,
        }
      : {
          version: 1,
          account,
          state: input.state,
          reason: input.reason ?? "background-refused",
          since: continuing && current ? current.since : at,
          episodeId:
            continuing && current
              ? current.episodeId
              : `${account}@${at}:${input.reason ?? "background-refused"}`,
          lastChangeAt: at,
          clearedAt: current?.clearedAt ?? null,
          retryAfterMs: input.retryAfterMs ?? null,
        };
  await store.write(account, event);
  lastWritten.set(account, { state: input.state, at: Date.now() });
  return true;
}
