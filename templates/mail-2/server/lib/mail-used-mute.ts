import { getUserSetting, putUserSetting } from "@agent-native/core/settings";

export const MAIL_USED_MUTE_SETTING_KEY = "mail-2.has-used-mute";

export async function readMailUsedMute(email: string): Promise<boolean> {
  const stored = await getUserSetting(email, MAIL_USED_MUTE_SETTING_KEY);
  return stored?.hasUsedMute === true;
}

export async function markMailUsedMute(email: string): Promise<void> {
  await putUserSetting(email, MAIL_USED_MUTE_SETTING_KEY, {
    hasUsedMute: true,
  });
}
