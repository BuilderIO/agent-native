import { getUserSetting, putUserSetting } from "@agent-native/core/settings";
import { z } from "zod";

import { mailMotionSettingsKey } from "../../shared/mail-motion-settings.js";

export async function readMailMotionSettings(
  ownerEmail: string,
  accountEmail: string,
) {
  const value = await getUserSetting(
    ownerEmail,
    mailMotionSettingsKey(accountEmail),
  );
  return value === null
    ? false
    : z.object({ reduceMotion: z.boolean() }).strict().parse(value)
        .reduceMotion;
}

export async function saveMailMotionSettings(
  ownerEmail: string,
  accountEmail: string,
  reduceMotion: boolean,
) {
  await putUserSetting(ownerEmail, mailMotionSettingsKey(accountEmail), {
    reduceMotion,
  });
  return reduceMotion;
}
