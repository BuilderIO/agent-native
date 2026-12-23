export const MAIL_DISCONNECTED_TEXT = "Gmail is not connected";

const MAIL_ROW =
  /\[data-(?:mail-row-index|inbox-thread-id|mail-thread-id|thread-id)(?=[\]\s~|^$*=])/;

export function mailContentTarget(
  step: {
    expectText?: string;
    expectVisible?: string;
    expectAttr?: string;
    expectValue?: string;
    click?: string;
    ifVisible?: string;
  },
  app: string,
): string | null {
  if (app !== "mail-2") return null;
  const target =
    step.expectVisible ??
    step.expectAttr ??
    step.expectValue ??
    step.expectText ??
    step.click ??
    step.ifVisible;
  if (
    !target ||
    target.includes(MAIL_DISCONNECTED_TEXT) ||
    target.includes("Connect Gmail")
  )
    return null;
  return MAIL_ROW.test(target) || /\bQA conversation\b/.test(target)
    ? target
    : null;
}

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

function isTimeoutError(error: unknown): boolean {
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

export async function assertMailConnected(
  page: MailPage,
  app: string,
  step: Parameters<typeof mailContentTarget>[0],
  timeout: number,
): Promise<boolean | undefined> {
  const mailTarget = mailContentTarget(step, app);
  if (mailTarget === null) return undefined;
  const stepTarget =
    step.expectText === undefined
      ? page.locator(mailTarget)
      : page.getByText(mailTarget);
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
