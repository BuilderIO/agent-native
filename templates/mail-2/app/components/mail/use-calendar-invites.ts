import { useEffect, useReducer } from "react";

import type { InboxMessageAttachment } from "../../../shared/thread-detail";
import { callInteractiveMailAction as callAction } from "../../lib/mail-action-hooks";
import { parseIcsInvite, type CalendarInvite } from "./calendar-invite";

export type CalendarInviteState =
  | { status: "loading" }
  | { status: "ready"; invite: CalendarInvite }
  | { status: "unavailable" }
  | { status: "error"; retry: () => void };

export function calendarInviteAttachment(
  attachments: InboxMessageAttachment[] | undefined,
) {
  return attachments?.find(
    (attachment) =>
      attachment.type.toLowerCase().includes("calendar") ||
      attachment.name.toLowerCase().endsWith(".ics"),
  );
}

function decodeBase64Url(data: string) {
  const binary = atob(data.replace(/-/g, "+").replace(/_/g, "/"));
  return new TextDecoder().decode(
    Uint8Array.from(binary, (character) => character.charCodeAt(0)),
  );
}

type AttachmentRequest = {
  accountEmail: string;
  threadId: string;
  messageId: string;
  partId: string;
};

// Parsed invites are cached per message so reopening a thread does not refetch the attachment.
const parsed = new Map<string, CalendarInviteState>();
const failed = new Map<string, AttachmentRequest>();
const inviteListeners = new Set<() => void>();

export function useCalendarInvites(
  messages: { id: string; attachments?: InboxMessageAttachment[] }[],
  scope: {
    accountEmail?: string | undefined;
    threadId?: string | undefined;
    enabled: boolean;
  },
) {
  const [, refresh] = useReducer((version: number) => version + 1, 0);
  const [retryToken, retry] = useReducer((version: number) => version + 1, 0);
  useEffect(() => {
    inviteListeners.add(refresh);
    return () => {
      inviteListeners.delete(refresh);
    };
  }, [refresh]);
  const { accountEmail, threadId, enabled } = scope;
  useEffect(() => {
    if (!enabled || !accountEmail || !threadId) return;
    for (const message of messages) {
      const attachment = calendarInviteAttachment(message.attachments);
      const key = `${accountEmail}:${threadId}:${message.id}`;
      if (!attachment?.partId || parsed.has(key)) continue;
      const request: AttachmentRequest = {
        accountEmail,
        threadId,
        messageId: message.id,
        partId: attachment.partId,
      };
      parsed.set(key, { status: "loading" });
      void callAction<{ data: string }>("get-gmail-attachment", request, {
        method: "POST",
        uiOnly: true,
      })
        .then((result) => {
          const invite = parseIcsInvite(decodeBase64Url(result.data));
          failed.delete(key);
          parsed.set(
            key,
            invite ? { status: "ready", invite } : { status: "unavailable" },
          );
        })
        .catch(() => {
          failed.set(key, request);
          parsed.delete(key);
        })
        .finally(() => {
          for (const listener of inviteListeners) listener();
        });
    }
  }, [accountEmail, threadId, enabled, messages, retryToken]);
  return (messageId: string): CalendarInviteState | undefined => {
    if (!accountEmail || !threadId) return undefined;
    const key = `${accountEmail}:${threadId}:${messageId}`;
    const state = parsed.get(key);
    if (state) return state;
    if (!failed.has(key)) return undefined;
    return {
      status: "error",
      retry: () => {
        failed.delete(key);
        parsed.delete(key);
        retry();
      },
    };
  };
}
