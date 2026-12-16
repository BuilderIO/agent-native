import {
  getCurrentRequestBrowserTabId,
  readAppStateForCurrentTab,
} from "@agent-native/core/application-state";

import { mailSummarySelectionSchema } from "../../shared/mail-summary-scope.js";
import { readMailSummaryPreferences } from "./mail-summary-preferences.js";
import { MailSummaryScopeError } from "./mail-summary-scope.js";

async function selectedScope() {
  if (!getCurrentRequestBrowserTabId()) throw new MailSummaryScopeError();
  return mailSummarySelectionSchema.parse(
    await readAppStateForCurrentTab("mail-summary-selection"),
  );
}

/** Require account activation without reading a conversation body. */
export async function assertMailSummaryActivated(): Promise<void> {
  try {
    const selected = await selectedScope();
    const preferences = await readMailSummaryPreferences(selected.accountEmail);
    const current = await selectedScope();
    if (
      !preferences.enabled ||
      current.nonce !== selected.nonce ||
      current.threadId !== selected.threadId ||
      current.accountEmail !== selected.accountEmail ||
      current.connectionId !== selected.connectionId
    )
      throw new MailSummaryScopeError();
  } catch {
    throw new MailSummaryScopeError();
  }
}

export interface MailSummaryActivationGuardContext {
  registerModelInputGuard?: (
    guard: () => boolean | Promise<boolean>,
  ) => boolean;
}

/** Keep the activation requirement live while private input remains in a run. */
export async function registerMailSummaryActivationGuard(
  context: MailSummaryActivationGuardContext,
): Promise<void> {
  try {
    if (!context.registerModelInputGuard) throw new MailSummaryScopeError();
    await assertMailSummaryActivated();
    if (
      !context.registerModelInputGuard(async () => {
        try {
          await assertMailSummaryActivated();
          return true;
        } catch {
          return false;
        }
      })
    )
      throw new MailSummaryScopeError();
  } catch {
    throw new MailSummaryScopeError();
  }
}
