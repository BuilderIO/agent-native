import { getUserSetting, putUserSetting } from "@agent-native/core/settings";

import {
  DEFAULT_INBOX_DENSITY,
  INBOX_DENSITIES,
  type InboxDensity,
} from "../../shared/inbox-density.js";

const INBOX_DENSITY_SETTING_KEY = "mail-2.inbox-density";

export type InboxDensityPreference = { density: InboxDensity };

export async function readInboxDensityPreference(
  email: string,
): Promise<InboxDensityPreference> {
  const stored = await getUserSetting(email, INBOX_DENSITY_SETTING_KEY);
  if (stored === null) return { density: DEFAULT_INBOX_DENSITY };

  if (!INBOX_DENSITIES.includes(stored.density as InboxDensity)) {
    throw new Error("Stored inbox density preference is invalid.");
  }

  return { density: stored.density as InboxDensity };
}

export async function saveInboxDensityPreference(
  email: string,
  density: InboxDensity,
): Promise<InboxDensityPreference> {
  await putUserSetting(email, INBOX_DENSITY_SETTING_KEY, { density });
  return { density };
}
