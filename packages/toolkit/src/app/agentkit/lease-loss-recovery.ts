import type { AgentThreadState } from "@agent-native/agentkit";
import {
  isPersistableAttachmentUrl,
  type AgentMessage,
  type FilePart,
  type AgentRequestAttachment,
} from "@agent-native/agentkit/protocol";

export function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

export function isInlineDataUrl(value: unknown): value is string {
  return typeof value === "string" && /^data:/i.test(value.trim());
}

export function isDurableAttachmentUrl(value: unknown): value is string {
  return isPersistableAttachmentUrl(value);
}

export function hasDurableFilePart(value: unknown): value is FilePart {
  const filePart = asRecord(value);
  return (
    filePart?.type === "file" &&
    typeof filePart.name === "string" &&
    filePart.data === undefined &&
    (isDurableAttachmentUrl(filePart.url) ||
      (typeof filePart.fileId === "string" &&
        filePart.fileId.trim().length > 0 &&
        !isInlineDataUrl(filePart.fileId)))
  );
}

function parseRetryRequestAttachments(value: unknown): {
  attachments: AgentRequestAttachment[];
  unavailable: boolean;
} {
  if (value === undefined) return { attachments: [], unavailable: false };
  if (!Array.isArray(value)) return { attachments: [], unavailable: true };
  const attachments: AgentRequestAttachment[] = [];
  let unavailable = false;
  for (const candidate of value) {
    const record = asRecord(candidate);
    if (
      record?.type !== "image" ||
      typeof record.name !== "string" ||
      !isDurableAttachmentUrl(record.url) ||
      record.data !== undefined
    ) {
      unavailable = true;
      continue;
    }
    attachments.push({
      type: "image",
      name: record.name,
      ...(typeof record.contentType === "string"
        ? { contentType: record.contentType }
        : {}),
      url: record.url,
      ...(typeof record.referenceUrl === "string"
        ? { referenceUrl: record.referenceUrl }
        : {}),
    });
  }
  return { attachments, unavailable };
}

export function submittedRunIdOf(message: AgentMessage): string | undefined {
  const custom = asRecord(asRecord(message.metadata)?.custom);
  const id = custom?.submittedRunId ?? custom?.submittedTurnId;
  return typeof id === "string" ? id : undefined;
}

/** The user message a run answers, when the server recorded which. */
export function userMessageForRun(
  messages: readonly AgentMessage[],
  runId: string,
): AgentMessage | undefined {
  return [...messages]
    .reverse()
    .find(
      (message) =>
        message.role === "user" && submittedRunIdOf(message) === runId,
    );
}

export function retryAttachments(message: AgentMessage | undefined) {
  const custom = asRecord(asRecord(message?.metadata)?.custom);
  const fileParts = message?.parts.filter((part) => part.type === "file") ?? [];
  const parsed = parseRetryRequestAttachments(
    custom?.agentNativeRetryRequestAttachments,
  );
  return {
    fileParts,
    requestAttachments: parsed.attachments,
    hasUnavailableAttachment:
      custom?.agentNativeRetryAttachmentsUnavailable === true ||
      fileParts.some((part) => !hasDurableFilePart(part)) ||
      parsed.unavailable,
  };
}

// A run id has no chronological meaning. If history can't establish a unique
// latest failure, a successor might continue a different turn.
export function canStartLeaseLossSuccessor(
  thread: AgentThreadState,
  runId: string,
): boolean {
  const failed = Object.values(thread.runs).find((run) => run.id === runId);
  if (failed?.status !== "failed") return false;
  const startedAt = failed.startedAt;
  if (
    Object.values(thread.runs).some(
      (other) =>
        other.id !== runId &&
        (!startedAt || !other.startedAt || other.startedAt >= startedAt),
    )
  )
    return false;
  const prompt =
    userMessageForRun(thread.messages, runId) ??
    thread.messages.findLast((message) => message.role === "user");
  return !retryAttachments(prompt).hasUnavailableAttachment;
}
