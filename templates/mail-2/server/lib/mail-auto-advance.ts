import { getUserSetting, putUserSetting } from "@agent-native/core/settings";
import { z } from "zod";

import {
  mailAutoAdvanceSettingsKey,
  mailAutoAdvanceValueSchema,
} from "../../shared/mail-auto-advance.js";

export async function readMailAutoAdvance(
  ownerEmail: string,
  accountEmail: string,
) {
  const value = await getUserSetting(
    ownerEmail,
    mailAutoAdvanceSettingsKey(accountEmail),
  );
  if (value === null) return "down";
  const stored = z
    .object({ autoAdvance: z.string() })
    .strict()
    .safeParse(value);
  if (!stored.success) return "down";
  const parsed = mailAutoAdvanceValueSchema.safeParse(stored.data.autoAdvance);
  return parsed.success ? parsed.data : "down";
}

export async function saveMailAutoAdvance(
  ownerEmail: string,
  accountEmail: string,
  autoAdvance: z.infer<typeof mailAutoAdvanceValueSchema>,
) {
  await putUserSetting(ownerEmail, mailAutoAdvanceSettingsKey(accountEmail), {
    autoAdvance,
  });
  return autoAdvance;
}
