export const MAIL_DISCONNECTED_TEXT = "Gmail is not connected";

const MAIL_ROW_SELECTORS = [
  "[data-mail-row-index]",
  "[data-inbox-thread-id]",
  "[data-mail-thread-id]",
];

// A step that names any of these is deliberately addressing the disconnected
// state (including selector unions), so it must run as written.
const DISCONNECTED_STATE_TARGETS = [MAIL_DISCONNECTED_TEXT, "Connect Gmail"];

/**
 * Mail-2 row/conversation steps cannot pass while the mailbox shows the
 * disconnected state. Returns the target to pre-check, or null when the step
 * does not need mailbox content or addresses the disconnected state itself.
 */
export function mailContentAssertion(
  step: {
    expectText?: string;
    expectVisible?: string;
    click?: string;
    ifVisible?: string;
  },
  app: string,
): string | null {
  if (app !== "mail-2") return null;
  const target =
    step.expectVisible ?? step.expectText ?? step.click ?? step.ifVisible;
  if (target === undefined) return null;
  if (DISCONNECTED_STATE_TARGETS.some((t) => target.includes(t))) return null;
  if (MAIL_ROW_SELECTORS.some((s) => target.includes(s))) return target;
  return target === "Inbox" || /QA conversation\b/.test(target) ? target : null;
}

export function mailDisconnectedPreconditionError(assertion: string): Error {
  return new Error(
    `QA precondition: Mail-2 shows "${MAIL_DISCONNECTED_TEXT}" so "${assertion}" cannot be satisfied; the QA user needs a connected mailbox with rows.`,
  );
}
