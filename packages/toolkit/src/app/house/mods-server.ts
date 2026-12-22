import { getUserSetting, putUserSetting } from "@agent-native/core/settings";
import { z } from "zod";

import { modsPinnedOff } from "./experience-mods.js";

const savedSchema = z.object({ enabled: z.boolean() });
const settingKey = (appId: string) => `experience-mods:${appId}`;

export async function readMods(
  appId: string,
  userEmail: string,
): Promise<boolean> {
  if (modsPinnedOff()) return false;
  const saved = await getUserSetting(userEmail, settingKey(appId), {
    bypassCache: true,
  });
  if (saved === null) return true;
  const parsed = savedSchema.safeParse(saved);
  if (parsed.success) return parsed.data.enabled;
  console.error(
    `[mods] The saved mods choice for ${appId} is unreadable; mods are off until it is saved again.`,
  );
  return false;
}

export async function writeMods(
  appId: string,
  userEmail: string,
  enabled: boolean,
): Promise<void> {
  await putUserSetting(userEmail, settingKey(appId), { enabled });
}
