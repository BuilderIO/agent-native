import { getRequestContext } from "./request-context.js";

export interface RequestMemo {
  key: object;
  startedAt: number;
}

const REQUEST_MEMO_MAX_AGE_MS = 5_000;

/** A new memo for one unit of work: an HTTP request or an agent tool call. */
export function createRequestMemo(): RequestMemo {
  return { key: {}, startedAt: Date.now() };
}

/**
 * The WeakMap key for per-request read memos (settings, secrets, memberships).
 *
 * `runWithRequestContext` copies the context it is given whenever it carries a
 * user, so keying a memo on the context object starts every nested call with
 * an empty memo. The request boundary creates a `requestMemo` that nested
 * contexts inherit; contexts outside one fall back to their own object.
 *
 * The key changes after `REQUEST_MEMO_MAX_AGE_MS` (5 s): a chat turn or an
 * event stream is one request that runs for minutes, and a value another
 * request changes meanwhile must reach it.
 *
 * Memos keyed here must key each entry on its full identity (scope, owner,
 * email), never on "the current user": one request resolves several identities.
 */
export function requestMemoKey(): object | undefined {
  const ctx = getRequestContext();
  if (!ctx || typeof ctx !== "object") return undefined;
  const memo = ctx.requestMemo;
  if (!memo) return ctx;
  const now = Date.now();
  if (now - memo.startedAt > REQUEST_MEMO_MAX_AGE_MS) {
    memo.key = {};
    memo.startedAt = now;
  }
  return memo.key;
}
