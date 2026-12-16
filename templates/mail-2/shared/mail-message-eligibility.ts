const HIDDEN_MESSAGE_HEADER_RE = /^x-[a-z0-9-]+-hidden-message$/i;
const TRIGGERED_REMINDER_ID_HEADER_RE = /^x-[a-z0-9-]+-triggered-reminder-id$/i;
const TRIGGERED_REMINDER_LAST_MESSAGE_ID_HEADER_RE =
  /^x-[a-z0-9-]+-triggered-reminder-last-message-id$/i;
const SYSTEM_REMINDER_SENDER_RE = /^reminder@/i;

export function isHiddenMessageHeaderName(name: string): boolean {
  const normalized = name.trim().toLowerCase();
  return (
    normalized === "x-mail-hidden-message" ||
    HIDDEN_MESSAGE_HEADER_RE.test(normalized)
  );
}

export function isTriggeredReminderIdHeaderName(name: string): boolean {
  const normalized = name.trim().toLowerCase();
  return (
    normalized === "x-mail-triggered-reminder-id" ||
    TRIGGERED_REMINDER_ID_HEADER_RE.test(normalized)
  );
}

export function isTriggeredReminderLastMessageIdHeaderName(
  name: string,
): boolean {
  const normalized = name.trim().toLowerCase();
  return (
    normalized === "x-mail-triggered-reminder-last-message-id" ||
    TRIGGERED_REMINDER_LAST_MESSAGE_ID_HEADER_RE.test(normalized)
  );
}

export function isSystemReminderSender(
  fromEmail: string | null | undefined,
): boolean {
  return SYSTEM_REMINDER_SENDER_RE.test((fromEmail ?? "").trim());
}

export interface MailSplitEvidence {
  hidden: boolean;
  triggeredReminder: boolean;
  automatedHeaders?: boolean;
  aiMatches?: string[] | undefined;
}

export function mailSplitEvidenceFromHeaders(
  headers: readonly { name: string; value: string }[],
): MailSplitEvidence {
  let hidden = false;
  let triggeredReminder = false;
  let automatedHeaders = false;
  for (const header of headers) {
    const name = header.name.trim().toLowerCase();
    const value = header.value.trim();
    if (
      ([
        "list-id",
        "list-unsubscribe",
        "x-auto-response-suppress",
        "feedback-id",
      ].includes(name) &&
        value) ||
      (name === "precedence" && /\b(bulk|list|junk)\b/i.test(value)) ||
      (name === "auto-submitted" && value && value.toLowerCase() !== "no")
    )
      automatedHeaders = true;
    if (isHiddenMessageHeaderName(header.name))
      hidden ||= header.value.trim().toLowerCase() === "true";
    if (isTriggeredReminderIdHeaderName(header.name))
      triggeredReminder ||= Boolean(header.value.trim());
  }
  return {
    hidden,
    triggeredReminder,
    ...(automatedHeaders ? { automatedHeaders: true } : {}),
  };
}
