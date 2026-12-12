import { z } from "zod";

export const NAV_PREFERENCES_KEY = "design-nav-preferences";

const MAX_DISMISSED_ORGS = 100;

export const navPreferencesSchema = z.object({
  dismissedInviteOrgIds: z
    .array(z.string())
    .max(MAX_DISMISSED_ORGS)
    .describe(
      "Organizations where the user dismissed the Add members to your team card in the sidebar.",
    ),
});

export type NavPreferences = z.infer<typeof navPreferencesSchema>;

export const DEFAULT_NAV_PREFERENCES: NavPreferences = {
  dismissedInviteOrgIds: [],
};

export function parseStoredNavPreferences(stored: unknown): NavPreferences {
  const ids = z
    .object({ dismissedInviteOrgIds: z.array(z.string()) })
    .safeParse(stored);
  return ids.success
    ? {
        dismissedInviteOrgIds:
          ids.data.dismissedInviteOrgIds.slice(-MAX_DISMISSED_ORGS),
      }
    : DEFAULT_NAV_PREFERENCES;
}

export function withDismissedInviteOrg(
  current: NavPreferences,
  orgId: string,
): NavPreferences {
  if (current.dismissedInviteOrgIds.includes(orgId)) return current;
  return {
    dismissedInviteOrgIds: [...current.dismissedInviteOrgIds, orgId].slice(
      -MAX_DISMISSED_ORGS,
    ),
  };
}
