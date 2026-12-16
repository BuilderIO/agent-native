import { getUserSetting, mutateUserSetting } from "@agent-native/core/settings";
import { z } from "zod";

const MAIL_PREFERENCES_KEY = "mail-2.preferences";

export const mailPreferencesSchema = z.record(z.string(), z.unknown());

export type MailPreferences = z.infer<typeof mailPreferencesSchema>;

export async function readMailPreferences(
  ownerEmail: string,
): Promise<MailPreferences> {
  const stored = await getUserSetting(ownerEmail, MAIL_PREFERENCES_KEY);
  if (stored === null) return {};
  return mailPreferencesSchema.parse(stored);
}

export async function saveMailPreferences(
  ownerEmail: string,
  patch: MailPreferences | ((current: MailPreferences) => MailPreferences),
): Promise<MailPreferences> {
  const updated = await mutateUserSetting(
    ownerEmail,
    MAIL_PREFERENCES_KEY,
    (current) => {
      const base = current === null ? {} : mailPreferencesSchema.parse(current);
      return {
        ...base,
        ...(typeof patch === "function" ? patch(base) : patch),
      };
    },
  );
  return mailPreferencesSchema.parse(updated);
}
