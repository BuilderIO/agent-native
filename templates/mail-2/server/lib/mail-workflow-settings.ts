import { getUserSetting, putUserSetting } from "@agent-native/core/settings";

import {
  DEFAULT_MAIL_WORKFLOW_SETTINGS,
  MAIL_WORKFLOW_SETTINGS_KEY,
  type MailWorkflowSettings,
} from "../../shared/mail-workflow-settings.js";

function assertBoolean(value: unknown, label: string): boolean {
  if (typeof value !== "boolean") {
    throw new Error(`Stored ${label} preference is invalid.`);
  }
  return value;
}

export async function readMailWorkflowSettings(
  email: string,
): Promise<MailWorkflowSettings> {
  const stored = await getUserSetting(email, MAIL_WORKFLOW_SETTINGS_KEY);
  if (stored === null) return { ...DEFAULT_MAIL_WORKFLOW_SETTINGS };
  return {
    sendAndDone:
      stored.sendAndDone === undefined
        ? DEFAULT_MAIL_WORKFLOW_SETTINGS.sendAndDone
        : assertBoolean(stored.sendAndDone, "Send + Mark Done"),
    includeSignatureOnReplies:
      stored.includeSignatureOnReplies === undefined
        ? DEFAULT_MAIL_WORKFLOW_SETTINGS.includeSignatureOnReplies
        : assertBoolean(
            stored.includeSignatureOnReplies,
            "Include signature on replies",
          ),
  };
}

export async function saveMailWorkflowSettings(
  email: string,
  patch: Partial<MailWorkflowSettings>,
): Promise<MailWorkflowSettings> {
  const previous = await readMailWorkflowSettings(email);
  const next: MailWorkflowSettings = { ...previous, ...patch };
  await putUserSetting(email, MAIL_WORKFLOW_SETTINGS_KEY, next);
  return next;
}
