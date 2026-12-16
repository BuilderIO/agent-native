/** Durable identity for an acknowledged archive awaiting provider verification. */
export interface MailArchiveFence {
  version: 1;
  connectionId: string;
  threadId: string;
  mutationId: string;
  /** Outbox generation identifier; it does not establish provider write order. */
  createdAt: number;
  messageIds: string[];
  baseHistoryId: string;
}

/** Invalid persisted data is an error, not an absent or confirmed fence. */
export function readMailArchiveFence(
  value: unknown,
  expected: { connectionId: string; threadId: string },
): MailArchiveFence {
  let parsed: unknown = value;
  if (typeof value === "string") {
    try {
      parsed = JSON.parse(value);
    } catch {
      throw new Error("Invalid archive reconciliation record.");
    }
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
    throw new Error("Invalid archive reconciliation record.");
  const record = parsed as Record<string, unknown>;
  const nonempty = (item: unknown): item is string =>
    typeof item === "string" && item.length > 0 && item.trim() === item;
  if (
    record.version !== 1 ||
    !nonempty(record.connectionId) ||
    record.connectionId !== expected.connectionId ||
    !nonempty(record.threadId) ||
    record.threadId !== expected.threadId ||
    !nonempty(record.mutationId) ||
    typeof record.createdAt !== "number" ||
    !Number.isSafeInteger(record.createdAt) ||
    record.createdAt < 0 ||
    !nonempty(record.baseHistoryId) ||
    !/^\d+$/.test(record.baseHistoryId) ||
    !Array.isArray(record.messageIds) ||
    record.messageIds.length === 0 ||
    !record.messageIds.every(nonempty) ||
    new Set(record.messageIds).size !== record.messageIds.length
  )
    throw new Error("Invalid archive reconciliation record.");
  return {
    version: 1,
    connectionId: record.connectionId,
    threadId: record.threadId,
    mutationId: record.mutationId,
    createdAt: record.createdAt,
    baseHistoryId: record.baseHistoryId,
    messageIds: [...record.messageIds],
  };
}

/**
 * The caller must bind this result to the same fence generation in its write
 * transaction. A positive result alone never clears a persisted fence.
 */
export function archiveFenceConfirmation(
  fence: MailArchiveFence,
  observation: {
    connectionId: string;
    threadId: string;
    startedAfterAcknowledgement: boolean;
    historyId: string | null;
    messageCount: number;
    messages: ReadonlyArray<{ id: string; labelIds: readonly string[] }>;
  },
): "confirmed" | "pending" | "ambiguous" {
  if (
    !observation.startedAfterAcknowledgement ||
    observation.connectionId !== fence.connectionId ||
    observation.threadId !== fence.threadId ||
    observation.historyId === null ||
    !/^\d+$/.test(observation.historyId) ||
    BigInt(observation.historyId) < BigInt(fence.baseHistoryId) ||
    !Number.isSafeInteger(observation.messageCount) ||
    observation.messageCount <= 0 ||
    observation.messages.length !== observation.messageCount ||
    observation.messages.some(
      (message) =>
        !message.id ||
        message.id.trim() !== message.id ||
        !Array.isArray(message.labelIds) ||
        message.labelIds.some((label) => typeof label !== "string"),
    ) ||
    new Set(observation.messages.map((message) => message.id)).size !==
      observation.messages.length
  )
    return "ambiguous";
  const messages = new Map(
    observation.messages.map((message) => [message.id, message]),
  );
  if (fence.messageIds.some((id) => !messages.has(id))) return "ambiguous";
  return fence.messageIds.some((id) =>
    messages.get(id)!.labelIds.includes("INBOX"),
  )
    ? "pending"
    : "confirmed";
}
