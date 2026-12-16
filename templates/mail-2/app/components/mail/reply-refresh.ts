/**
 * Bounded, read-only thread refresh after a confirmed reply send. It never
 * sends, retries a send, or surfaces an error: a refresh failure leaves the
 * last known body in place and a later read-only attempt may recover it.
 */
export interface ReplyThreadMessage {
  id: string;
  fromEmail?: string | undefined;
  bodyText?: string | undefined;
  inReplyTo?: string | undefined;
}

export interface ReplyThreadDetail {
  threadId?: string | undefined;
  messages: ReplyThreadMessage[];
}

/**
 * How a completed reply may be proven present in a fresh thread read.
 *
 * - `exact-id`: the provider returned the sent message id.
 * - `confirmed-status`: the provider confirmed completion without an id, so a
 * message that was absent from the complete pre-send baseline must match the
 * reply we actually submitted (own sender, exact body, correlated header).
 * - `unverified`: a legacy or malformed pending record has neither a valid id
 * nor a complete baseline. It may still be read, but it can never be
 * accepted as proof.
 */
export type ReplyVerification =
  | { mode: "exact-id"; sentMessageId: string }
  | {
      mode: "confirmed-status";
      baselineMessageIds: readonly string[];
      expected: {
        fromEmail: string;
        bodyText: string;
        inReplyTo: string;
      };
    }
  | { mode: "unverified" };

const MAX_BASELINE_IDS = 500;
const MAX_REPLY_ID_LENGTH = 512;
const MAX_REPLY_ADDRESS_LENGTH = 320;
const MAX_REPLY_BODY_LENGTH = 1_000_000;
const MAX_REPLY_HEADER_LENGTH = 2_048;

function normalizeReplyBody(text: string): string {
  return text.replace(/\r\n?/g, "\n").trim();
}

function normalizeReplyAddress(value: string): string {
  return value.trim().toLowerCase();
}

function normalizeReplyHeader(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
}

type UnknownReplyMessage = {
  id?: unknown;
  fromEmail?: unknown;
  bodyText?: unknown;
  inReplyTo?: unknown;
};

function asReplyMessage(value: unknown): UnknownReplyMessage | null {
  if (!value || typeof value !== "object") return null;
  return value as UnknownReplyMessage;
}

function isValidReplyId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= MAX_REPLY_ID_LENGTH &&
    value.trim() === value
  );
}

function isValidReplyAddress(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  return (
    trimmed.length > 0 &&
    trimmed.length <= MAX_REPLY_ADDRESS_LENGTH &&
    trimmed === value &&
    !/\s/.test(trimmed) &&
    trimmed.includes("@")
  );
}

function isValidReplyBody(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length <= MAX_REPLY_BODY_LENGTH &&
    normalizeReplyBody(value).length > 0
  );
}

function isValidReplyHeader(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= MAX_REPLY_HEADER_LENGTH &&
    value.trim() === value
  );
}

function isValidBaseline(value: unknown): value is readonly string[] {
  if (!Array.isArray(value) || value.length > MAX_BASELINE_IDS) return false;
  const seen = new Set<string>();
  for (const id of value) {
    if (!isValidReplyId(id) || seen.has(id)) return false;
    seen.add(id);
  }
  return true;
}

function isValidExpected(
  value: unknown,
): value is { fromEmail: string; bodyText: string; inReplyTo: string } {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return (
    isValidReplyAddress(record.fromEmail) &&
    isValidReplyBody(record.bodyText) &&
    isValidReplyHeader(record.inReplyTo)
  );
}

/**
 * Capture the ids already visible in the selected thread before a send. A
 * missing, mismatched, malformed, duplicated, or oversized detail returns
 * `undefined` (unknown), never a partial list: a truncated baseline could let
 * an old message masquerade as the new reply. A complete empty thread is a
 * real captured baseline and returns `[]`.
 */
export function captureReplyBaseline(
  detail: ReplyThreadDetail | undefined,
  threadId: string,
): string[] | undefined {
  try {
    if (!detail || typeof detail !== "object") return undefined;
    if (detail.threadId !== threadId) return undefined;
    if (!Array.isArray(detail.messages)) return undefined;
    if (detail.messages.length > MAX_BASELINE_IDS) return undefined;
    const ids: string[] = [];
    const seen = new Set<string>();
    for (const value of detail.messages as unknown[]) {
      const message = asReplyMessage(value);
      if (!message) return undefined;
      const id = message.id;
      if (!isValidReplyId(id)) return undefined;
      if (seen.has(id)) return undefined;
      seen.add(id);
      ids.push(id);
    }
    return ids;
  } catch {
    return undefined;
  }
}

/**
 * Choose the strongest proof the completed send actually supports. Persisted
 * metadata is untrusted: a malformed baseline or expected reply yields
 * `unverified` rather than a partial or throwing proof.
 */
export function replyVerificationForAttempt(params: {
  sentMessageId?: string | null | undefined;
  baselineMessageIds?: readonly string[] | undefined;
  expected?:
    | {
        fromEmail: string;
        bodyText: string;
        inReplyTo?: string | undefined;
      }
    | undefined;
}): ReplyVerification {
  try {
    const sentMessageId =
      typeof params.sentMessageId === "string"
        ? params.sentMessageId.trim()
        : "";
    if (isValidReplyId(sentMessageId))
      return Object.freeze({ mode: "exact-id" as const, sentMessageId });
    const baseline = params.baselineMessageIds;
    const expected = params.expected;
    if (isValidBaseline(baseline) && isValidExpected(expected)) {
      return Object.freeze({
        mode: "confirmed-status" as const,
        baselineMessageIds: Object.freeze([...baseline]),
        expected: Object.freeze({
          fromEmail: expected.fromEmail,
          bodyText: expected.bodyText,
          inReplyTo: expected.inReplyTo,
        }),
      });
    }
    return Object.freeze({ mode: "unverified" as const });
  } catch {
    return Object.freeze({ mode: "unverified" as const });
  }
}

/** Validate a fresh read against the proof captured for this attempt. */
export function verifyReplyPresent(
  detail: ReplyThreadDetail,
  verification: ReplyVerification,
): boolean {
  try {
    if (!Array.isArray(detail.messages)) return false;
    if (verification.mode === "unverified") return false;
    if (verification.mode === "exact-id") {
      if (!isValidReplyId(verification.sentMessageId)) return false;
      return (detail.messages as unknown[]).some((value) => {
        const message = asReplyMessage(value);
        if (!message) return false;
        return (
          isValidReplyId(message.id) &&
          message.id === verification.sentMessageId
        );
      });
    }
    if (!isValidBaseline(verification.baselineMessageIds)) return false;
    if (!isValidExpected(verification.expected)) return false;
    const baseline = new Set(verification.baselineMessageIds);
    const expectedBody = normalizeReplyBody(verification.expected.bodyText);
    const expectedFrom = normalizeReplyAddress(verification.expected.fromEmail);
    const expectedInReplyTo = normalizeReplyHeader(
      verification.expected.inReplyTo,
    );
    return (detail.messages as unknown[]).some((value) => {
      const message = asReplyMessage(value);
      if (!message) return false;
      if (!isValidReplyId(message.id)) return false;
      if (baseline.has(message.id)) return false;
      if (typeof message.fromEmail !== "string") return false;
      if (normalizeReplyAddress(message.fromEmail) !== expectedFrom)
        return false;
      if (typeof message.bodyText !== "string") return false;
      if (normalizeReplyBody(message.bodyText) !== expectedBody) return false;
      if (normalizeReplyHeader(message.inReplyTo) !== expectedInReplyTo)
        return false;
      return true;
    });
  } catch {
    return false;
  }
}

/** A read only counts for the thread the reply was sent in. */
export function verifyReplyForThread(
  detail: ReplyThreadDetail,
  verification: ReplyVerification,
  threadId: string,
): boolean {
  try {
    if (detail.threadId !== threadId) return false;
    return verifyReplyPresent(detail, verification);
  } catch {
    return false;
  }
}

export async function refreshThreadAfterReply(options: {
  refetch: () => Promise<{
    data: ReplyThreadDetail | undefined;
  }>;
  stillSelected: () => boolean;
  hasSentMessage: (detail: ReplyThreadDetail) => boolean;
  attempts?: number;
  delayMs?: number;
  sleep?: (ms: number) => Promise<void>;
  onFailure?: () => void;
}): Promise<void> {
  const {
    refetch,
    stillSelected,
    hasSentMessage,
    attempts = 4,
    delayMs = 700,
  } = options;
  const sleep =
    options.sleep ??
    ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  let failed = false;
  for (let attempt = 0; attempt < attempts; attempt++) {
    if (!stillSelected()) return;
    try {
      const result = await refetch();
      if (!stillSelected()) return;
      if (result.data && hasSentMessage(result.data)) return;
      failed = true;
    } catch {
      // Read-only retry; never treated as a send result.
      failed = true;
    }
    if (attempt < attempts - 1) {
      await sleep(delayMs);
      if (!stillSelected()) return;
    }
  }
  if (failed) options.onFailure?.();
}

export type ReplyRefreshOwner = Readonly<{ ticket: number; actor: unknown }>;

/**
 * Per-refresh ownership. Each new refresh (a newer reply in the same thread, or
 * a retry) takes a new ticket, invalidating any held read/failure from an older
 * one. `isCurrent` also fails after the live actor object changes.
 */
export function createReplyRefreshSequencer() {
  let current: ReplyRefreshOwner = { ticket: 0, actor: null };
  return {
    next(actor: unknown): ReplyRefreshOwner {
      current = { ticket: current.ticket + 1, actor };
      return current;
    },
    isCurrent(owner: ReplyRefreshOwner, liveActor: unknown): boolean {
      return current === owner && current.actor === liveActor;
    },
    current(): ReplyRefreshOwner {
      return current;
    },
  };
}

/**
 * A retry may only proceed while the failed refresh still belongs to the
 * original actor and its owner is still current. It must not rebind to a newer
 * actor.
 */
export function shouldRetryReplyRefresh(params: {
  failure: { owner: ReplyRefreshOwner; actor: unknown } | null;
  liveActor: unknown;
  isCurrentOwner: (owner: ReplyRefreshOwner) => boolean;
}): boolean {
  const { failure } = params;
  if (!failure) return false;
  return (
    failure.actor === params.liveActor && params.isCurrentOwner(failure.owner)
  );
}

/** Consume a stored failure synchronously so a double click queues one job. */
export function consumeReplyRefreshFailure<T>(holder: {
  current: T | null;
}): T | null {
  const value = holder.current;
  holder.current = null;
  return value;
}
