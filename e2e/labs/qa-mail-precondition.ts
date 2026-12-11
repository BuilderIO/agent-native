export const MAIL_DISCONNECTED_TEXT = "Gmail is not connected";

const MAIL_ROW_SELECTORS = [
  "[data-mail-row-index]",
  "[data-inbox-thread-id]",
  "[data-mail-thread-id]",
];

/**
 * Mail-2 row/conversation assertions cannot pass while the mailbox shows the
 * disconnected state. Returns the assertion kind to pre-check, or null when the
 * step is not a mailbox-content assertion (including an explicit assertion of
 * the disconnected message itself).
 */
export function mailContentAssertion(
  step: { expectText?: string; expectVisible?: string },
  app: string,
): string | null {
  if (app !== "mail-2") return null;
  if (step.expectVisible !== undefined) {
    return MAIL_ROW_SELECTORS.some((s) => step.expectVisible!.includes(s))
      ? step.expectVisible
      : null;
  }
  const text = step.expectText;
  if (text === undefined || text.includes(MAIL_DISCONNECTED_TEXT)) return null;
  return text === "Inbox" || /^QA conversation\b/.test(text) ? text : null;
}

export function mailDisconnectedPreconditionError(assertion: string): Error {
  return new Error(
    `QA precondition: Mail-2 shows "${MAIL_DISCONNECTED_TEXT}" so "${assertion}" cannot be satisfied; the QA user needs a connected mailbox with rows.`,
  );
}
