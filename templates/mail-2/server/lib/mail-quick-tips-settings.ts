import { getUserSetting, putUserSetting } from "@agent-native/core/settings";

import {
  DEFAULT_MAIL_QUICK_TIPS_SETTINGS,
  MAIL_QUICK_TIPS_SETTINGS_KEY,
  type MailQuickTipsSettings,
} from "../../shared/mail-quick-tips-settings.js";

export async function readMailQuickTipsSettings(
  email: string,
): Promise<MailQuickTipsSettings> {
  const stored = await getUserSetting(email, MAIL_QUICK_TIPS_SETTINGS_KEY);
  if (stored === null) return { ...DEFAULT_MAIL_QUICK_TIPS_SETTINGS };

  if (typeof stored.enabled !== "boolean") {
    throw new Error("Stored Quick Tips preference is invalid.");
  }

  return { enabled: stored.enabled };
}

export async function saveMailQuickTipsEnabled(
  email: string,
  enabled: boolean,
): Promise<MailQuickTipsSettings> {
  await putUserSetting(email, MAIL_QUICK_TIPS_SETTINGS_KEY, { enabled });
  return { enabled };
}
