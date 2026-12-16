import { getUserSetting, putUserSetting } from "@agent-native/core/settings";

import {
  DEFAULT_MAIL_AUTO_LABEL_CONFIG,
  mailAutoLabelSettingsKey,
  mailAutoLabelConfigSchema,
  normalizeMailAutoLabelAccountEmail,
  type MailAutoLabelConfig,
} from "../../shared/mail-auto-label-settings.js";

export async function readMailAutoLabelSettings(
  ownerEmail: string,
  accountEmail: string,
): Promise<MailAutoLabelConfig> {
  return (
    (await readStoredMailAutoLabelSettings(ownerEmail, accountEmail)) ??
    DEFAULT_MAIL_AUTO_LABEL_CONFIG
  );
}

export async function readStoredMailAutoLabelSettings(
  ownerEmail: string,
  accountEmail: string,
): Promise<MailAutoLabelConfig | null> {
  const normalizedAccountEmail =
    normalizeMailAutoLabelAccountEmail(accountEmail);
  const stored = await getUserSetting(
    ownerEmail,
    mailAutoLabelSettingsKey(normalizedAccountEmail),
  );
  return stored === null ? null : mailAutoLabelConfigSchema.parse(stored);
}

export async function saveMailAutoLabelSettings(
  ownerEmail: string,
  accountEmail: string,
  config: MailAutoLabelConfig,
): Promise<MailAutoLabelConfig> {
  const normalizedAccountEmail =
    normalizeMailAutoLabelAccountEmail(accountEmail);
  const parsed = mailAutoLabelConfigSchema.parse(config);
  await putUserSetting(
    ownerEmail,
    mailAutoLabelSettingsKey(normalizedAccountEmail),
    parsed,
  );
  return parsed;
}
