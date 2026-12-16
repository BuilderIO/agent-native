import { useCallback, useEffect, useRef, useState } from "react";

import type { InboxThreadMessage } from "../../../shared/thread-detail";

export interface OptimisticSendInput {
  scope: string | null;
  threadId: string | null;
  messages: InboxThreadMessage[] | undefined;
}
export interface OptimisticSendStage {
  threadId: string;
  message: InboxThreadMessage;
  consumedMessageId?: string | null;
}
export interface OptimisticSendResult {
  messages: InboxThreadMessage[] | undefined;
  stage: (input: OptimisticSendStage) => string;
  confirm: (id: string, sentMessageId?: string) => void;
  remove: (id: string) => void;
  consume: (id: string, messageId: string | null) => void;
}
interface Overlay extends OptimisticSendStage {
  id: string;
  scope: string;
  baseline: Set<string> | null;
  confirmed: boolean;
  sentMessageId?: string;
}
interface Consumed {
  scope: string;
  threadId: string;
  messageId: string;
}

function matchingMessage(
  entry: Overlay,
  messages: InboxThreadMessage[],
  claimed: Set<string>,
): InboxThreadMessage | undefined {
  if (!entry.confirmed) return undefined;
  return messages.find((candidate) => {
    // A complete baseline is required for content matching; a known provider
    // id is sufficient by itself unless it was already present at send time.
    if (claimed.has(candidate.id) || entry.baseline?.has(candidate.id))
      return false;
    if (entry.sentMessageId) return candidate.id === entry.sentMessageId;
    const original = entry.message;
    return Boolean(
      entry.baseline &&
      original.fromEmail &&
      original.inReplyTo &&
      candidate.fromEmail === original.fromEmail &&
      candidate.bodyText === original.bodyText &&
      candidate.inReplyTo === original.inReplyTo,
    );
  });
}

/** A transient reader overlay; mail bodies never leave component memory. */
export function useOptimisticSend({
  scope,
  threadId,
  messages,
}: OptimisticSendInput): OptimisticSendResult {
  const [entries, setEntries] = useState<Overlay[]>([]);
  const [consumed, setConsumed] = useState<Consumed[]>([]);
  const serial = useRef(0);
  const current = useRef({
    scope,
    threadId,
    messages,
    cached: undefined as InboxThreadMessage[] | undefined,
  });
  if (
    current.current.scope !== scope ||
    current.current.threadId !== threadId
  ) {
    current.current = { scope, threadId, messages, cached: messages };
  } else {
    current.current.messages = messages;
    if (messages !== undefined) current.current.cached = messages;
  }
  const cachedMessages = messages ?? current.current.cached;
  const visible = entries.filter(
    (entry) => entry.scope === scope && entry.threadId === threadId,
  );
  const reconciled: Overlay[] = [];
  const claimed = new Set<string>();
  if (messages) {
    for (const entry of [...visible].sort(
      (a, b) =>
        Number(Boolean(b.sentMessageId)) - Number(Boolean(a.sentMessageId)),
    )) {
      const match = matchingMessage(entry, messages, claimed);
      if (match) {
        claimed.add(match.id);
        reconciled.push(entry);
      }
    }
  }
  const shown = visible.filter((entry) => !reconciled.includes(entry));
  const hidden = new Set([
    ...consumed
      .filter((item) => item.scope === scope && item.threadId === threadId)
      .map((item) => item.messageId),
    ...visible.flatMap((entry) =>
      entry.consumedMessageId ? [entry.consumedMessageId] : [],
    ),
  ]);
  const selected =
    hidden.size && cachedMessages
      ? cachedMessages.filter((message) => !hidden.has(message.id))
      : cachedMessages;
  useEffect(() => {
    setEntries((previous) => previous.filter((entry) => entry.scope === scope));
    setConsumed((previous) => previous.filter((item) => item.scope === scope));
  }, [scope]);
  useEffect(() => {
    if (!reconciled.length) return;
    const ids = new Set(reconciled.map((entry) => entry.id));
    const settled = reconciled.flatMap((entry) =>
      entry.consumedMessageId
        ? [
            {
              scope: entry.scope,
              threadId: entry.threadId,
              messageId: entry.consumedMessageId,
            },
          ]
        : [],
    );
    if (settled.length) setConsumed((previous) => [...previous, ...settled]);
    setEntries((previous) =>
      previous
        .filter((entry) => !ids.has(entry.id))
        .map((entry) => {
          if (
            entry.scope !== scope ||
            entry.threadId !== threadId ||
            entry.sentMessageId ||
            !entry.baseline
          )
            return entry;
          return {
            ...entry,
            baseline: new Set([...entry.baseline, ...claimed]),
          };
        }),
    );
  }, [scope, threadId, messages, entries]);

  const stage = useCallback(
    ({ threadId: target, message, consumedMessageId }: OptimisticSendStage) => {
      const id = `optimistic-send-${++serial.current}`;
      const snapshot = current.current;
      const activeScope = snapshot.scope;
      if (activeScope) {
        const baseline =
          snapshot.threadId === target ? snapshot.cached : undefined;
        setEntries((previous) => [
          ...previous.filter((entry) => entry.scope === activeScope),
          {
            id,
            scope: activeScope,
            threadId: target,
            message,
            ...(consumedMessageId ? { consumedMessageId } : {}),
            baseline:
              baseline === undefined
                ? null
                : new Set(baseline.map((item) => item.id)),
            confirmed: false,
          },
        ]);
      }
      return id;
    },
    [],
  );
  const confirm = useCallback((id: string, sentMessageId?: string) => {
    const activeScope = current.current.scope;
    setEntries((previous) =>
      previous.map((entry) =>
        entry.id === id && entry.scope === activeScope
          ? {
              ...entry,
              confirmed: true,
              ...(sentMessageId ? { sentMessageId } : {}),
            }
          : entry,
      ),
    );
  }, []);
  const consume = useCallback((id: string, messageId: string | null) => {
    setEntries((previous) =>
      previous.map((entry) =>
        entry.id === id ? { ...entry, consumedMessageId: messageId } : entry,
      ),
    );
  }, []);
  const remove = useCallback((id: string) => {
    setEntries((previous) => previous.filter((entry) => entry.id !== id));
  }, []);
  return {
    messages: shown.length
      ? [...(selected ?? []), ...shown.map((entry) => entry.message)]
      : selected,
    stage,
    confirm,
    remove,
    consume,
  };
}
