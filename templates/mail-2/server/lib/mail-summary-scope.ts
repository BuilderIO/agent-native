import { randomUUID } from "node:crypto";

import { DEFAULT_TOOL_RESULT_CHARS } from "@agent-native/core/action";
import {
  compareAndSetAppState,
  getCurrentRequestBrowserTabId,
  readAppStateForCurrentTab,
  writeAppStateForCurrentTab,
} from "@agent-native/core/application-state";
import {
  getRequestOrgId,
  getRequestUserEmail,
} from "@agent-native/core/server";
import { getRequestRunContext } from "@agent-native/core/server/request-context";
import { z } from "zod";

import {
  mailSummaryActionScopeSchema,
  mailSummarySelectionSchema,
  type MailSummaryActionScope,
  type MailSummarySelection,
} from "../../shared/mail-summary-scope.js";
import { requireMail2GmailReadAccess } from "./gmail-connection.js";
import { getGmailThread } from "./gmail-inbox.js";
import { readMailDemoGate } from "./mail-demo-mode.js";

const SELECTION_KEY = "mail-summary-selection";
const REQUEST_KEY = "mail-summary-request";
const REQUEST_TTL_MS = 60_000;
const MAX_SUMMARY_TEXT_CHARACTERS = 40_000;

const requestSchema = mailSummarySelectionSchema.extend({
  requestId: z.string().uuid(),
  ownerEmail: z.string().email(),
  orgId: z.string().nullable(),
  browserTabId: z.string().min(1),
  grantId: z.string().min(1),
  expiresAt: z.number().finite(),
  runId: z.string().min(1).nullable(),
});
type SummaryRequest = z.infer<typeof requestSchema>;

// This error deliberately holds no provider response, message body, or cause.
export class MailSummaryScopeError extends Error {
  readonly code = "mail_summary_scope_changed";
  constructor() {
    super("Unable to summarize conversation.");
    this.name = "MailSummaryScopeError";
  }
}

function identity() {
  const ownerEmail = getRequestUserEmail()?.trim().toLowerCase();
  const browserTabId = getCurrentRequestBrowserTabId();
  if (!ownerEmail || !browserTabId) throw new MailSummaryScopeError();
  return { ownerEmail, browserTabId, orgId: getRequestOrgId() ?? null };
}

async function currentSelection(): Promise<MailSummarySelection> {
  // Require a tab BEFORE the helper that otherwise permits unscoped state.
  identity();
  const [selection, navigation, summarySelection] = await Promise.all([
    readAppStateForCurrentTab("mail-selection"),
    readAppStateForCurrentTab("navigation"),
    readAppStateForCurrentTab(SELECTION_KEY),
  ]);
  const parsed = mailSummarySelectionSchema.safeParse(summarySelection);
  if (
    !parsed.success ||
    selection?.selectedThreadId !== parsed.data.threadId ||
    selection.source !== "gmail" ||
    (navigation?.destination ?? navigation?.view) !== "mail"
  )
    throw new MailSummaryScopeError();
  return parsed.data;
}

function sameSelection(a: MailSummarySelection, b: MailSummarySelection) {
  return (
    a.threadId === b.threadId &&
    a.accountEmail === b.accountEmail &&
    a.connectionId === b.connectionId &&
    a.nonce === b.nonce
  );
}

async function validateRequest(expected: SummaryRequest): Promise<boolean> {
  try {
    const actual = identity();
    if (
      actual.ownerEmail !== expected.ownerEmail ||
      actual.orgId !== expected.orgId ||
      actual.browserTabId !== expected.browserTabId ||
      Date.now() >= expected.expiresAt
    )
      return false;
    const [selection, stored] = await Promise.all([
      currentSelection(),
      readAppStateForCurrentTab(REQUEST_KEY),
    ]);
    const parsed = requestSchema.safeParse(stored);
    if (
      !parsed.success ||
      parsed.data.requestId !== expected.requestId ||
      parsed.data.runId !== expected.runId ||
      !sameSelection(selection, expected) ||
      !sameSelection(parsed.data, expected) ||
      parsed.data.ownerEmail !== expected.ownerEmail ||
      parsed.data.orgId !== expected.orgId ||
      parsed.data.browserTabId !== expected.browserTabId ||
      parsed.data.expiresAt !== expected.expiresAt ||
      parsed.data.grantId !== expected.grantId
    )
      return false;
    const access = await requireMail2GmailReadAccess(
      actual.ownerEmail,
      expected.accountEmail,
    );
    return (
      access.connection.id === expected.connectionId &&
      access.grantId === expected.grantId &&
      // Connection lookup may yield; check selection and grant again afterward.
      sameSelection(await currentSelection(), expected) &&
      JSON.stringify(await readAppStateForCurrentTab(REQUEST_KEY)) ===
        JSON.stringify(stored) &&
      identity().ownerEmail === expected.ownerEmail &&
      identity().orgId === expected.orgId &&
      identity().browserTabId === expected.browserTabId &&
      Date.now() < expected.expiresAt
    );
  } catch {
    return false;
  }
}

/** UI-only caller: mint a one-use, body-free scope after explicit activation. */
export async function prepareMailSummaryScope(): Promise<MailSummaryActionScope> {
  try {
    const actual = identity();
    const selection = await currentSelection();
    const access = await requireMail2GmailReadAccess(
      actual.ownerEmail,
      selection.accountEmail,
    );
    if (
      access.connection.id !== selection.connectionId ||
      !sameSelection(await currentSelection(), selection)
    )
      throw new MailSummaryScopeError();
    const request: SummaryRequest = {
      ...selection,
      ...actual,
      requestId: randomUUID(),
      grantId: access.grantId,
      expiresAt: Date.now() + REQUEST_TTL_MS,
      runId: null,
    };
    await writeAppStateForCurrentTab(REQUEST_KEY, request);
    if (!(await validateRequest(request))) throw new MailSummaryScopeError();
    return { kind: "mail-thread-summary", requestId: request.requestId };
  } catch {
    throw new MailSummaryScopeError();
  }
}

/** UI result admission: recheck the consumed request without returning content. */
export async function isMailSummaryResultCurrent(
  scope: MailSummaryActionScope,
): Promise<boolean> {
  try {
    identity();
    const requested = mailSummaryActionScopeSchema.safeParse(scope);
    if (!requested.success) return false;
    const parsed = requestSchema.safeParse(
      await readAppStateForCurrentTab(REQUEST_KEY),
    );
    return (
      parsed.success &&
      parsed.data.requestId === requested.data.requestId &&
      parsed.data.runId !== null &&
      (await validateRequest(parsed.data))
    );
  } catch {
    return false;
  }
}

/** Private action only: no model arguments may choose or change the target. */
export async function readMailSummaryInput(context: {
  maxResultChars?: number;
  registerModelInputGuard?: (
    guard: () => boolean | Promise<boolean>,
  ) => boolean;
}): Promise<{ messages: Array<{ text: string }> }> {
  try {
    const resultLimit = context.maxResultChars ?? DEFAULT_TOOL_RESULT_CHARS;
    if (!Number.isSafeInteger(resultLimit) || resultLimit <= 0)
      throw new MailSummaryScopeError();
    identity();
    const run = getRequestRunContext();
    const scope = mailSummaryActionScopeSchema.safeParse(run?.actionScope);
    const storedRequest = await readAppStateForCurrentTab(REQUEST_KEY);
    const parsed = requestSchema.safeParse(storedRequest);
    if (
      !run?.runId ||
      !scope.success ||
      !parsed.success ||
      parsed.data.requestId !== scope.data.requestId ||
      parsed.data.runId !== null ||
      !(await validateRequest(parsed.data))
    )
      throw new MailSummaryScopeError();
    const claimed = { ...parsed.data, runId: run.runId };
    if (
      !(await compareAndSetAppState(
        `${REQUEST_KEY}:${claimed.browserTabId}`,
        storedRequest,
        claimed,
      ))
    )
      throw new MailSummaryScopeError();
    // This closure holds identifiers only, remains active through continuation,
    // and is checked inside the shared dispatch boundary before provider I/O.
    if (
      !context.registerModelInputGuard?.(() => validateRequest(claimed)) ||
      !(await validateRequest(claimed))
    )
      throw new MailSummaryScopeError();
    const detail = await getGmailThread({
      ownerEmail: claimed.ownerEmail,
      accountEmail: claimed.accountEmail,
      threadId: claimed.threadId,
      expectedConnectionId: claimed.connectionId,
    });
    if (
      detail.threadId !== claimed.threadId ||
      !(await validateRequest(claimed))
    )
      throw new MailSummaryScopeError();
    const demo = await readMailDemoGate(claimed.ownerEmail);
    const visible = demo ? await demo.keepMessages(detail) : detail;
    const messages = visible.messages.map((message) => ({
      text: message.bodyText,
    }));
    const size = messages.reduce(
      (total, message) => total + message.text.length,
      0,
    );
    if (!size || size > MAX_SUMMARY_TEXT_CHARACTERS)
      throw new MailSummaryScopeError();
    const result = { messages };
    if (JSON.stringify(result, null, 2).length > resultLimit)
      throw new MailSummaryScopeError();
    return result;
  } catch {
    throw new MailSummaryScopeError();
  }
}
