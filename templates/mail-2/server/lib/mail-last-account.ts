import { getUserSetting, putUserSetting } from "@agent-native/core/settings";
import { z } from "zod";

import { requireMail2GmailReadConnection } from "./gmail-connection.js";

const settingKey = "mail-2.last-used-account";
const settingSchema = z.object({ accountEmail: z.string().email() }).strict();

export async function readLastUsedMailAccount(ownerEmail: string) {
  const stored = await getUserSetting(ownerEmail, settingKey);
  if (stored === null) return { accountEmail: null };
  const parsed = settingSchema.safeParse(stored);
  if (!parsed.success)
    throw new Error(
      "The saved Mail account is invalid. Select a connected account to replace it.",
    );
  return parsed.data;
}

export async function rememberMailAccount(
  ownerEmail: string,
  accountEmail: string,
) {
  const connection = await requireMail2GmailReadConnection(
    ownerEmail,
    accountEmail,
  );
  const value = { accountEmail: connection.accountId.trim().toLowerCase() };
  await putUserSetting(ownerEmail, settingKey, value);
  return value;
}
