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

// Playwright's TimeoutError is only importable from the package; matching by
// name keeps this module dependency-free.
export function isTimeoutError(error: unknown): boolean {
  return error instanceof Error && error.name === "TimeoutError";
}

interface MailLocator {
  or(other: MailLocator): MailLocator;
  first(): MailLocator;
  waitFor(options: { state: "visible"; timeout: number }): Promise<unknown>;
  isVisible(): Promise<boolean>;
}

interface MailPage {
  locator(selector: string): MailLocator;
  getByText(text: string, options?: { exact?: boolean }): MailLocator;
}

/**
 * Races a Mail-2 content step's own target against the disconnected message so
 * a slow render is not misread as disconnected. Browser-only: no actions, no
 * writes. Returns undefined when the step is not a mail-content target, true
 * when the target is visible, and false when an optional `ifVisible` target is
 * absent. Throws the static disconnected error when the banner is visible, and
 * the unreadable error when a required target and the banner are both absent.
 */
export async function assertMailConnected(
  page: MailPage,
  app: string,
  step: Parameters<typeof mailContentTarget>[0],
  timeout: number,
): Promise<boolean | undefined> {
  const mailTarget = mailContentTarget(step, app);
  if (mailTarget === null) return undefined;
  const stepTarget =
    step.expectText !== undefined
      ? page.getByText(mailTarget)
      : page.locator(mailTarget);
  const disconnected = page.getByText(MAIL_DISCONNECTED_TEXT, { exact: true });
  const appeared = await stepTarget
    .or(disconnected)
    .first()
    .waitFor({ state: "visible", timeout })
    .then(
      () => true,
      (error: unknown) => {
        if (isTimeoutError(error)) return false;
        throw error;
      },
    );
  if (!appeared) {
    if (step.ifVisible !== undefined) return false;
    throw new MailPreconditionStateUnreadableError();
  }
  if (await disconnected.first().isVisible())
    throw mailDisconnectedPreconditionError();
  return true;
}
