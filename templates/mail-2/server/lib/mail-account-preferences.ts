import { getUserSetting, mutateUserSetting } from "@agent-native/core/settings";

import {
  DEFAULT_MAIL_ACCOUNT_PREFERENCES,
  mailAccountPreferencesSchema,
  type MailAccountPreferences,
} from "../../shared/mail-account-preferences.js";

const MAIL_ACCOUNT_PREFERENCES_KEY = "mail-2.account-preferences";

export async function readMailAccountPreferences(
  ownerEmail: string,
): Promise<MailAccountPreferences> {
  const stored = await getUserSetting(ownerEmail, MAIL_ACCOUNT_PREFERENCES_KEY);
  if (stored === null) return { ...DEFAULT_MAIL_ACCOUNT_PREFERENCES };
  return mailAccountPreferencesSchema.parse(stored);
}

export async function saveMailAccountPreferences(
  ownerEmail: string,
  patch: Partial<MailAccountPreferences>,
): Promise<MailAccountPreferences> {
  // Merge inside an atomic mutation so two overlapping patches (a reorder and a
  // colour from another tab, or the agent) cannot overwrite each other's
  // unrelated changes.
  const updated = await mutateUserSetting(
    ownerEmail,
    MAIL_ACCOUNT_PREFERENCES_KEY,
    (current) => {
      const base =
        current === null
          ? { ...DEFAULT_MAIL_ACCOUNT_PREFERENCES }
          : mailAccountPreferencesSchema.parse(current);
      return mailAccountPreferencesSchema.parse({
        accountOrder: patch.accountOrder ?? base.accountOrder,
        accountColors: {
          ...base.accountColors,
          ...(patch.accountColors ?? {}),
        },
      });
    },
  );
  return mailAccountPreferencesSchema.parse(updated);
}
