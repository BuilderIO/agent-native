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
export function mailContentTarget(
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

// Static wording on purpose: QA_TARGET text must never reach the receipt.
export function mailDisconnectedPreconditionError(): Error {
  return new Error(
    `QA precondition: Mail-2 shows "${MAIL_DISCONNECTED_TEXT}"; the QA user needs a connected mailbox with rows.`,
  );
}

export class MailPreconditionStateUnreadableError extends Error {
  constructor() {
    super(
      "QA precondition state unreadable: Mail-2 showed neither the step target nor the disconnected state before the wait expired.",
    );
    this.name = "MailPreconditionStateUnreadableError";
  }
}
