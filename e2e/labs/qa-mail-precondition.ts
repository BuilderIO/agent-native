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

/**
 * Requires at least one connected account in a `get-mail-connection-state`
 * response. A malformed response throws a distinct error so an unreadable
 * state is never reported as "disconnected" or treated as success. Messages
 * never include account addresses or connection ids.
 */
export function requireConnectedMailAccount(
  response: unknown,
  assertion: string,
): void {
  const accounts = (response as { accounts?: unknown } | null)?.accounts;
  if (
    !Array.isArray(accounts) ||
    accounts.some(
      (a) =>
        typeof a !== "object" ||
        a === null ||
        typeof (a as { status?: unknown }).status !== "string",
    )
  )
    throw new Error(
      `QA mail connection state unreadable: get-mail-connection-state returned an unexpected shape while checking "${assertion}".`,
    );
  if (accounts.some((a) => (a as { status: string }).status === "connected"))
    return;
  const statuses = [
    ...new Set(accounts.map((a) => (a as { status: string }).status)),
  ];
  throw new Error(
    `QA precondition: Mail-2 has no connected Gmail account (${
      statuses.length ? `statuses: ${statuses.join(", ")}` : "no accounts"
    }) so "${assertion}" cannot be satisfied; the QA user needs a connected mailbox with rows.`,
  );
}
