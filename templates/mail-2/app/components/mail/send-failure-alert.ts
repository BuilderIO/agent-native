/**
 * Maps a failed-send error code to the "Sorry!" alert shown when a send fails. It opens one shared
 * modal alert with the reason body and a single action: "See Message" (which returns to the draft
 * so the user can fix it) for every send failure, and "OK" (esc) for the attachment-size guard.
 */
import { actionErrorCode } from "../../lib/mail-action-hooks";

export type SendFailureAlertBody =
  | {
      kind: "text";
      /** i18n key for the body; `values` supplies the interpolation. */
      key: string;
      values?: Record<string, string | number>;
    }
  | { kind: "dlp" };

export interface SendFailureAlert {
  /**
   * Always the "Sorry!" heading.
   */
  titleKey: string;
  body: SendFailureAlertBody;
  actionKey: string;
  /** When true the action returns to the draft and focuses its body. */
  focusCompose: boolean;
}

const TITLE_KEY = "mail.compose.sendFailureTitle";
const SEE_MESSAGE_KEY = "mail.compose.sendFailureSeeMessage";
const OK_KEY = "mail.compose.sendFailureOk";

/**
 * `serviceName` is the provider's display name; this app supports only Gmail/Google, so it defaults
 * to "Gmail".
 */
export function sendFailureAlert(
  code: string | undefined,
  serviceName = "Gmail",
): SendFailureAlert {
  switch (code) {
    case "gmail_send_result_uncertain":
      return {
        titleKey: TITLE_KEY,
        body: { kind: "text", key: "mail.compose.sendStatusUnknown" },
        actionKey: SEE_MESSAGE_KEY,
        focusCompose: true,
      };
    case "gmail_paused":
      return {
        titleKey: TITLE_KEY,
        body: { kind: "text", key: "mail.compose.sendPaused" },
        actionKey: SEE_MESSAGE_KEY,
        focusCompose: true,
      };
    case "gmail_send_quota_exceeded":
      return {
        titleKey: TITLE_KEY,
        body: {
          kind: "text",
          key: "mail.compose.sendFailureQuota",
          values: { service: serviceName },
        },
        actionKey: SEE_MESSAGE_KEY,
        focusCompose: true,
      };
    case "gmail_send_mailbox_full":
      return {
        titleKey: TITLE_KEY,
        body: { kind: "text", key: "mail.compose.sendFailureMailboxFull" },
        actionKey: SEE_MESSAGE_KEY,
        focusCompose: true,
      };
    case "gmail_send_attachment_blocked":
      return {
        titleKey: TITLE_KEY,
        body: {
          kind: "text",
          key: "mail.compose.sendFailureAttachmentBlocked",
          values: { service: serviceName },
        },
        actionKey: SEE_MESSAGE_KEY,
        focusCompose: true,
      };
    case "gmail_send_policy_blocked":
      return {
        titleKey: TITLE_KEY,
        body: { kind: "dlp" },
        actionKey: SEE_MESSAGE_KEY,
        focusCompose: true,
      };
    case "gmail_sender_unavailable":
      return {
        titleKey: TITLE_KEY,
        body: {
          kind: "text",
          key: "mail.compose.sendFailureSenderUnavailable",
        },
        actionKey: SEE_MESSAGE_KEY,
        focusCompose: true,
      };
    case "gmail_send_message_too_large":
      return {
        titleKey: TITLE_KEY,
        body: { kind: "text", key: "mail.compose.sendFailureMessageTooLarge" },
        actionKey: SEE_MESSAGE_KEY,
        focusCompose: true,
      };
    case "gmail_draft_conflict":
      // The draft changed on the server since it was opened; keep the specific
      // reopen-and-copy guidance rather than the generic connection body.
      return {
        titleKey: TITLE_KEY,
        body: { kind: "text", key: "mail.compose.draftChangedElsewhere" },
        actionKey: SEE_MESSAGE_KEY,
        focusCompose: true,
      };
    default:
      return {
        titleKey: TITLE_KEY,
        body: { kind: "text", key: "mail.compose.sendFailureGeneric" },
        actionKey: SEE_MESSAGE_KEY,
        focusCompose: true,
      };
  }
}

/**
 * The attachment-size failure alert: title "Sorry!", the provider name and the
 * limit, a single esc "OK". The body copy is the same one the compose already
 * carries (`mail.compose.attachmentsTooLarge`).
 */
export function attachmentsTooLargeAlert(): SendFailureAlert {
  return {
    titleKey: TITLE_KEY,
    body: { kind: "text", key: "mail.compose.attachmentsTooLarge" },
    actionKey: OK_KEY,
    focusCompose: false,
  };
}

/** A generic request error cannot prove that the provider did not send. */
export function foregroundSendFailureDisposition(
  code: string | undefined,
): "failed" | "uncertain" | "unknown" {
  if (code === "gmail_send_result_uncertain") return "uncertain";
  return code &&
    [
      "gmail_paused",
      "gmail_rate_limited",
      "unauthenticated",
      "gmail_write_scope_required",
      "gmail_draft_conflict",
      "gmail_sender_unavailable",
      "gmail_send_attachment_blocked",
      "gmail_send_message_too_large",
      "gmail_send_quota_exceeded",
      "gmail_send_mailbox_full",
      "gmail_send_policy_blocked",
    ].includes(code)
    ? "failed"
    : "unknown";
}

export function sendRequestOutcomeUnknown(error: unknown): boolean {
  if (foregroundSendFailureDisposition(actionErrorCode(error)) === "failed")
    return false;
  const status = (error as { status?: unknown } | null)?.status;
  return typeof status !== "number" || status >= 500 || status === 408;
}

export function offlineUnknownSendAction({
  online,
  outboxReady,
  hasEntry,
}: {
  online: boolean;
  outboxReady: boolean;
  hasEntry: boolean;
}): "queue" | "report" | "progress" {
  if (online || !hasEntry) return "progress";
  return outboxReady ? "queue" : "report";
}
