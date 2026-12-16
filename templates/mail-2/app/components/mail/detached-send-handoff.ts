import type { z } from "zod";

import type { GmailSendMessageSchema } from "../../../shared/gmail-outbox";
import type { PendingMailSend } from "../../hooks/use-mail-compose-drafts";
import { tryCallActionKeepalive } from "../../lib/mail-action-hooks";

const STORAGE_KEY = "mail-2:detached-send-handoff:v1";
const VERSION = 1;
export const DETACHED_SEND_HANDOFF_TTL_MS = 120_000;
const CLOCK_SKEW_MS = 5_000;
const POLL_DELAYS_MS = [
  0, 500, 1_000, 1_500, 2_000, 2_000, 2_000, 3_000, 3_000, 5_000,
] as const;

export interface DetachedSendHandoff {
  version: 1;
  scope: string;
  accountEmail: string;
  mutationId: string;
  composeMode?: "new" | "reply" | "forward";
  markDoneThreadId: string | null;
  providerDraftId: string | null;
  providerMessageId: string | null;
  reminder?: { until: string; replyRule: "if-no-reply" | "regardless" };
  threadId?: string;
  replyBaselineMessageIds?: string[];
  keepaliveAccepted: boolean;
  createdAt: number;
}

export interface DetachedSendFlushEntry {
  scope: string;
  accountEmail: string;
  attempt: PendingMailSend;
  outgoing: z.infer<typeof GmailSendMessageSchema>;
  flushed: boolean;
  cancelled: boolean;
  persistFallbackPendingSend: () => void;
}

function getSessionStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch (error) {
    console.warn(
      "Session storage unavailable for detached send handoff",
      error,
    );
    return null;
  }
}

export function detachedSendPollDelayMs(attempt: number): number {
  if (attempt <= 0) return POLL_DELAYS_MS[0];
  const index = Math.min(attempt, POLL_DELAYS_MS.length - 1);
  return POLL_DELAYS_MS[index] ?? 5_000;
}

export function isDetachedSendHandoffExpired(
  handoff: Pick<DetachedSendHandoff, "createdAt">,
  now = Date.now(),
): boolean {
  return (
    now - handoff.createdAt > DETACHED_SEND_HANDOFF_TTL_MS ||
    handoff.createdAt > now + CLOCK_SKEW_MS
  );
}

export function buildDetachedSendHandoff(
  scope: string,
  attempt: PendingMailSend,
  keepaliveAccepted: boolean,
  now = Date.now(),
): DetachedSendHandoff {
  return {
    version: VERSION,
    scope,
    accountEmail: attempt.accountEmail,
    mutationId: attempt.mutationId,
    ...(attempt.composeMode ? { composeMode: attempt.composeMode } : {}),
    markDoneThreadId: attempt.markDoneThreadId,
    providerDraftId: attempt.providerDraftId,
    providerMessageId: attempt.providerMessageId,
    ...(attempt.reminder ? { reminder: attempt.reminder } : {}),
    ...(attempt.message?.threadId
      ? { threadId: attempt.message.threadId }
      : {}),
    ...(attempt.replyBaselineMessageIds
      ? { replyBaselineMessageIds: [...attempt.replyBaselineMessageIds] }
      : {}),
    keepaliveAccepted,
    createdAt: now,
  };
}

export function writeDetachedSendHandoff(
  handoff: DetachedSendHandoff,
): boolean {
  const store = getSessionStorage();
  if (!store) return false;
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(handoff));
    return true;
  } catch (error) {
    console.warn("Persisting detached send handoff failed", error);
    return false;
  }
}

function parseDetachedSendHandoff(raw: string): DetachedSendHandoff | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    console.warn("Parsing detached send handoff failed", error);
    return null;
  }
  if (!parsed || typeof parsed !== "object") return null;
  const candidate = parsed as Record<string, unknown>;
  if (
    candidate.version !== VERSION ||
    typeof candidate.scope !== "string" ||
    !candidate.scope ||
    typeof candidate.accountEmail !== "string" ||
    !candidate.accountEmail ||
    typeof candidate.mutationId !== "string" ||
    !candidate.mutationId ||
    typeof candidate.createdAt !== "number" ||
    !Number.isFinite(candidate.createdAt) ||
    typeof candidate.keepaliveAccepted !== "boolean"
  ) {
    return null;
  }
  const rawReminder =
    candidate.reminder && typeof candidate.reminder === "object"
      ? (candidate.reminder as Record<string, unknown>)
      : null;
  const reminder: DetachedSendHandoff["reminder"] =
    rawReminder &&
    typeof rawReminder.until === "string" &&
    (rawReminder.replyRule === "if-no-reply" ||
      rawReminder.replyRule === "regardless")
      ? { until: rawReminder.until, replyRule: rawReminder.replyRule }
      : undefined;
  return {
    version: VERSION,
    scope: candidate.scope,
    accountEmail: candidate.accountEmail,
    mutationId: candidate.mutationId,
    ...(candidate.composeMode === "new" ||
    candidate.composeMode === "reply" ||
    candidate.composeMode === "forward"
      ? { composeMode: candidate.composeMode }
      : {}),
    markDoneThreadId:
      typeof candidate.markDoneThreadId === "string"
        ? candidate.markDoneThreadId
        : null,
    providerDraftId:
      typeof candidate.providerDraftId === "string"
        ? candidate.providerDraftId
        : null,
    providerMessageId:
      typeof candidate.providerMessageId === "string"
        ? candidate.providerMessageId
        : null,
    ...(reminder ? { reminder } : {}),
    ...(typeof candidate.threadId === "string" && candidate.threadId
      ? { threadId: candidate.threadId }
      : {}),
    ...(Array.isArray(candidate.replyBaselineMessageIds) &&
    candidate.replyBaselineMessageIds.every((id) => typeof id === "string")
      ? { replyBaselineMessageIds: candidate.replyBaselineMessageIds }
      : {}),
    keepaliveAccepted: candidate.keepaliveAccepted,
    createdAt: candidate.createdAt,
  };
}

export function readDetachedSendHandoff(
  scope: string | null | undefined,
  accountEmail: string | null | undefined,
  now = Date.now(),
): DetachedSendHandoff | null {
  const store = getSessionStorage();
  if (!store || !scope || !accountEmail) return null;
  let raw: string | null = null;
  try {
    raw = store.getItem(STORAGE_KEY);
  } catch (error) {
    console.warn("Reading detached send handoff failed", error);
    return null;
  }
  if (!raw) return null;
  const handoff = parseDetachedSendHandoff(raw);
  if (!handoff || isDetachedSendHandoffExpired(handoff, now)) {
    clearDetachedSendHandoff();
    return null;
  }
  if (
    handoff.scope !== scope ||
    handoff.accountEmail.toLowerCase() !== accountEmail.toLowerCase()
  ) {
    return null;
  }
  return handoff;
}

export function clearDetachedSendHandoff(mutationId?: string): void {
  const store = getSessionStorage();
  if (!store) return;
  try {
    if (mutationId) {
      const raw = store.getItem(STORAGE_KEY);
      if (!raw) return;
      const existing = parseDetachedSendHandoff(raw);
      if (existing && existing.mutationId !== mutationId) return;
    }
    store.removeItem(STORAGE_KEY);
  } catch (error) {
    console.warn("Clearing detached send handoff failed", error);
    return;
  }
}

export function handoffToPendingSend(
  handoff: DetachedSendHandoff,
): PendingMailSend {
  return {
    mutationId: handoff.mutationId,
    accountEmail: handoff.accountEmail,
    ...(handoff.composeMode ? { composeMode: handoff.composeMode } : {}),
    markDoneThreadId: handoff.markDoneThreadId,
    providerDraftId: handoff.providerDraftId,
    providerMessageId: handoff.providerMessageId,
    ...(handoff.reminder ? { reminder: handoff.reminder } : {}),
    ...(handoff.replyBaselineMessageIds
      ? { replyBaselineMessageIds: handoff.replyBaselineMessageIds }
      : {}),
    ...(handoff.threadId
      ? {
          message: {
            to: [],
            cc: [],
            bcc: [],
            subject: "",
            bodyText: "",
            threadId: handoff.threadId,
          },
        }
      : {}),
  };
}

export type DetachedSendKeepaliveSender = (
  actionName: "send-gmail-message",
  params: {
    accountEmail: string;
    clientMutationId: string;
    reminder?: { until: string; replyRule: "if-no-reply" | "regardless" };
    message: z.infer<typeof GmailSendMessageSchema>;
  },
  options?: { headers?: Record<string, string> },
) =>
  | { accepted: true; bodyBytes: number; completion: Promise<unknown> }
  | { accepted: false; bodyBytes: number; reason: string; completion: null };

export function flushDetachedSendOnPageHide(
  entry: DetachedSendFlushEntry | null | undefined,
  keepaliveSender: DetachedSendKeepaliveSender = tryCallActionKeepalive,
  now = Date.now(),
): { dispatched: boolean; keepaliveAccepted: boolean } {
  if (!entry || entry.flushed || entry.cancelled || !entry.scope) {
    return { dispatched: false, keepaliveAccepted: false };
  }
  entry.flushed = true;
  const keepalive = keepaliveSender(
    "send-gmail-message",
    {
      accountEmail: entry.accountEmail,
      clientMutationId: entry.attempt.mutationId,
      ...(entry.attempt.reminder ? { reminder: entry.attempt.reminder } : {}),
      message: entry.outgoing,
    },
    {
      headers: {
        "X-Agent-Native-Interactive": "1",
      },
    },
  );
  if (keepalive.accepted) {
    void keepalive.completion.then(
      () => undefined,
      () => undefined,
    );
  } else {
    entry.persistFallbackPendingSend();
  }
  writeDetachedSendHandoff(
    buildDetachedSendHandoff(
      entry.scope,
      entry.attempt,
      keepalive.accepted,
      now,
    ),
  );
  return { dispatched: true, keepaliveAccepted: keepalive.accepted };
}
