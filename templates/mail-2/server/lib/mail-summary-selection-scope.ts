import {
  getCurrentRequestBrowserTabId,
  readAppStateForCurrentTab,
} from "@agent-native/core/application-state";
import {
  getRequestOrgId,
  getRequestUserEmail,
} from "@agent-native/core/server";
import { z } from "zod";

import {
  mailSummarySelectionSchema,
  type MailSummarySelection,
} from "../../shared/mail-summary-scope.js";
import { requireMail2GmailReadAccess } from "./gmail-connection.js";
import { MailSummaryScopeError } from "./mail-summary-scope.js";

/**
 * The UI may send only the identity it already owns. The connection id is
 * resolved on the server from the authenticated caller and never accepted as
 * input, so a browser cannot point the private read at another connection.
 */
export const mailSummarySelectionInputSchema = mailSummarySelectionSchema.omit({
  connectionId: true,
});

export type MailSummarySelectionInput = z.infer<
  typeof mailSummarySelectionInputSchema
>;

function identity() {
  const ownerEmail = getRequestUserEmail()?.trim().toLowerCase();
  // Require a tab BEFORE any app-state helper that permits unscoped state.
  const browserTabId = getCurrentRequestBrowserTabId();
  if (!ownerEmail || !browserTabId) throw new MailSummaryScopeError();
  return { ownerEmail, browserTabId, orgId: getRequestOrgId() ?? null };
}

async function assertCurrentSelection(selection: MailSummarySelectionInput) {
  // Require the tab again so a missing tab cannot fall back to unscoped state.
  identity();
  const [mailSelection, navigation] = await Promise.all([
    readAppStateForCurrentTab("mail-selection"),
    readAppStateForCurrentTab("navigation"),
  ]);
  if (
    mailSelection?.selectedThreadId !== selection.threadId ||
    mailSelection.source !== "gmail" ||
    (navigation?.destination ?? navigation?.view) !== "mail"
  )
    throw new MailSummaryScopeError();
}

/**
 * UI-only adapter: resolves the connection id for the currently selected
 * conversation. It never reads a body and never persists state; it only
 * returns the caller-provided identity plus the server-resolved connection id.
 */
export async function resolveMailSummarySelection(
  input: MailSummarySelectionInput,
): Promise<MailSummarySelection> {
  try {
    const parsed = mailSummarySelectionInputSchema.safeParse(input);
    if (!parsed.success) throw new MailSummaryScopeError();
    const actual = identity();
    await assertCurrentSelection(parsed.data);
    const access = await requireMail2GmailReadAccess(
      actual.ownerEmail,
      parsed.data.accountEmail,
    );
    // The lookup yields: re-check the same identity and selection afterwards.
    const after = identity();
    if (
      after.ownerEmail !== actual.ownerEmail ||
      after.orgId !== actual.orgId ||
      after.browserTabId !== actual.browserTabId
    )
      throw new MailSummaryScopeError();
    await assertCurrentSelection(parsed.data);
    return { ...parsed.data, connectionId: access.connection.id };
  } catch {
    throw new MailSummaryScopeError();
  }
}
