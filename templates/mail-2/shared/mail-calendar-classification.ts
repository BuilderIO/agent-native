import type {
  MailCalendarMetadata,
  MailSyncThread,
} from "./mail-local-types.js";

type CalendarMessage = MailCalendarMetadata["messages"][number];
export type MailCalendarOutcome = "no-match" | "classified" | "unknown";

export class CalendarMetadataStaleError extends Error {
  readonly code = "mail_calendar_metadata_stale";
}

const CALENDAR_EVENT_METHODS = new Set([
  "REQUEST",
  "REPLY",
  "CANCEL",
  "COUNTER",
  "REFRESH",
  "ADD",
  "DECLINECOUNTER",
]);

function isCalendarEventMethod(method: string | null | undefined): boolean {
  return (
    typeof method === "string" &&
    CALENDAR_EVENT_METHODS.has(method.toUpperCase())
  );
}

function isIcsAttachment(attachment: { mimeType: string }): boolean {
  return (
    attachment.mimeType === "text/calendar" ||
    attachment.mimeType === "application/ics"
  );
}

export function classifyCalendarSplit(
  messages: readonly CalendarMessage[],
  matchedMessageIds: readonly string[],
): MailCalendarOutcome {
  const ids = new Set(messages.map((message) => message.messageId));
  if (
    ids.size !== messages.length ||
    matchedMessageIds.some((id) => !ids.has(id))
  )
    throw new Error("Calendar match references invalid message metadata.");
  if (matchedMessageIds.length === 0) return "no-match";

  const filtered = messages.filter(
    (message) => !message.hidden && !message.triggeredReminder,
  );
  const eligibleMessages = filtered.length > 0 ? filtered : messages;
  const nonAutoreplyCount = eligibleMessages.filter(
    (message) => !message.isAutoreply,
  ).length;
  const uniqueMatchedCount = new Set(matchedMessageIds).size;
  const isFullMatch = uniqueMatchedCount >= nonAutoreplyCount;
  if (!isFullMatch) return "no-match";

  let hasIcs = false;
  for (const message of eligibleMessages) {
    for (const attachment of message.attachments) {
      if (attachment.inline) continue;
      const ics = isIcsAttachment(attachment);
      if (ics || attachment.filename.toLowerCase().endsWith(".ics")) {
        hasIcs = true;
      }
      if (ics) {
        if (isCalendarEventMethod(attachment.calendarMethod)) {
          return "classified";
        }
      }
    }
  }

  return hasIcs ? "no-match" : "classified";
}

export function mergeCalendarMetadata<
  T extends {
    id: string;
    historyId: string | null;
    messages: Array<{ id: string }>;
  },
>(
  thread: T,
  result: Pick<MailCalendarMetadata, "threadId" | "historyId" | "messages">,
): T & {
  messages: Array<T["messages"][number] & { calendar: CalendarMessage }>;
} {
  if (
    thread.id !== result.threadId ||
    !thread.historyId ||
    thread.historyId !== result.historyId
  )
    throw new CalendarMetadataStaleError(
      "Calendar metadata belongs to a stale thread.",
    );
  const byId = new Map(
    result.messages.map((message) => [message.messageId, message]),
  );
  if (
    byId.size !== result.messages.length ||
    byId.size !== thread.messages.length ||
    new Set(thread.messages.map((message) => message.id)).size !==
      thread.messages.length
  )
    throw new CalendarMetadataStaleError(
      "Calendar metadata does not match the thread messages.",
    );
  const messages = thread.messages.map((message) => {
    const calendar = byId.get(message.id);
    if (!calendar)
      throw new CalendarMetadataStaleError(
        "Calendar metadata does not match the thread messages.",
      );
    return { ...message, calendar };
  });
  return { ...thread, messages };
}

export function preserveCalendarMetadata<
  T extends {
    id: string;
    historyId: string | null;
    messages: Array<{ id: string; calendar?: CalendarMessage | undefined }>;
  },
>(previous: T | undefined, next: T): T {
  if (
    !previous ||
    !next.historyId ||
    previous.historyId !== next.historyId ||
    previous.messages.length !== next.messages.length ||
    next.messages.every((message) => message.calendar)
  )
    return next;
  const prior = new Map(
    previous.messages.map((message) => [message.id, message.calendar]),
  );
  if (
    prior.size !== previous.messages.length ||
    next.messages.some((message) => !prior.get(message.id)) ||
    new Set(next.messages.map((message) => message.id)).size !==
      next.messages.length
  )
    return next;
  return {
    ...next,
    messages: next.messages.map((message) => ({
      ...message,
      calendar: message.calendar ?? prior.get(message.id)!,
    })),
  };
}

export function indexCalendarAttachments<T extends MailSyncThread>(
  thread: T,
): T {
  if (
    !thread.messages.length ||
    thread.messages.some((message) => !message.calendar)
  )
    return thread;
  return {
    ...thread,
    item: {
      ...thread.item,
      attachmentMetadata: thread.messages.flatMap((message) =>
        message.calendar!.attachments.map(({ filename, mimeType }) => ({
          filename,
          mimeType,
        })),
      ),
    },
  };
}
