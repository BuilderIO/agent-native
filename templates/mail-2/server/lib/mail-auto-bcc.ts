import { getUserSetting, mutateUserSetting } from "@agent-native/core/settings";

import {
  DEFAULT_MAIL_AUTO_BCC_CONFIG,
  mailAutoBccConfigPatchSchema,
  mailAutoBccConfigSchema,
  mailAutoBccSettingsKey,
  normalizeMailAutoBccAccountEmail,
  type MailAutoBccConfig,
  type MailAutoBccConfigPatch,
} from "../../shared/mail-auto-bcc.js";

export async function readMailAutoBcc(
  ownerEmail: string,
  accountEmail: string,
): Promise<MailAutoBccConfig> {
  const stored = await getUserSetting(
    ownerEmail,
    mailAutoBccSettingsKey(accountEmail),
  );
  return stored === null
    ? DEFAULT_MAIL_AUTO_BCC_CONFIG
    : mailAutoBccConfigSchema.parse(stored);
}

export async function saveMailAutoBcc(
  ownerEmail: string,
  accountEmail: string,
  patch: MailAutoBccConfigPatch,
): Promise<MailAutoBccConfig> {
  const normalizedAccountEmail = normalizeMailAutoBccAccountEmail(accountEmail);
  const validPatch = mailAutoBccConfigPatchSchema.parse(patch);
  const saved = await mutateUserSetting(
    ownerEmail,
    mailAutoBccSettingsKey(normalizedAccountEmail),
    (current) =>
      mailAutoBccConfigSchema.parse({
        ...(current === null
          ? DEFAULT_MAIL_AUTO_BCC_CONFIG
          : mailAutoBccConfigSchema.parse(current)),
        ...validPatch,
      }),
  );
  const parsed = mailAutoBccConfigSchema.parse(saved);
  return parsed;
}
