import { applyMods } from "@agent-native/toolkit/app/house/experience-mods";
import { readMods } from "@agent-native/toolkit/app/house/mods-server";
import { fail, type ActionRunContext } from "@agent-native/core/action";
import { writeAppState } from "@agent-native/core/application-state";
import { injectedAgentNativeConfig } from "@agent-native/core/client/app-config";
import {
  resolveThemeFamilyConfig,
  resolveThemeFamilyPreference,
} from "@agent-native/core/client/ui";
import { getUserSetting, putUserSetting } from "@agent-native/core/settings";
import { z } from "zod";

import { experienceMods } from "../shared/experience-deviations.js";

export const profileSchema = z.enum(["reference", "agent-native"]);
type Profile = z.infer<typeof profileSchema>;

export const profileStateSchema = z.object({
  profile: profileSchema,
  savedProfile: profileSchema.nullable(),
  referenceAvailable: z.boolean(),
  mods: z.boolean(),
  values: z.record(z.string(), z.boolean()),
});

const preferenceSchema = z.object({
  family: z.enum(["original", "agent-native"]),
});

export function calendarModValues(
  values: Readonly<Record<string, boolean>>,
  enabled: boolean,
  preferences?: Readonly<Record<string, boolean>>,
): Record<string, boolean> {
  return applyMods(values, experienceMods, enabled, preferences);
}

function toProfile(family: "original" | "agent-native"): Profile {
  return family === "original" ? "reference" : family;
}

export async function calendarExperienceProfile(
  ctx: ActionRunContext | undefined,
  selection?: Profile,
): Promise<z.infer<typeof profileStateSchema>> {
  const email = ctx?.userEmail?.trim();
  if (!email) fail("Not authenticated.", { statusCode: 401 });

  const config = resolveThemeFamilyConfig(
    injectedAgentNativeConfig().themeFamily,
  );
  const referenceAvailable = config.families.includes("original");
  const appId = ctx?.appId?.trim().toLowerCase();
  const settingKey = `theme-family:${appId === undefined ? "__no_app_id__" : encodeURIComponent(appId)}`;

  if (selection !== undefined) {
    const family = selection === "reference" ? "original" : selection;
    if (!config.families.includes(family)) {
      fail("This experience profile is not enabled for Calendar.", {
        statusCode: 403,
        errorCode: "experience_profile_not_enabled",
      });
    }

    const stateSuffix =
      appId === undefined
        ? "__no_app_id__"
        : Array.from(appId, (character) => {
            const codePoint = character.codePointAt(0);
            if (codePoint === undefined) {
              throw new TypeError(
                "Theme family application state requires a valid app ID.",
              );
            }
            return codePoint.toString(16);
          }).join("_");
    await putUserSetting(email, settingKey, { family });
    try {
      await writeAppState(`theme-family:${stateSuffix}`, { family });
    } catch {
      fail(
        "The experience profile was saved, but the open app could not be synchronized.",
        {
          statusCode: 503,
          errorCode: "theme_family_sync_failed",
        },
      );
    }
  }

  const stored = await getUserSetting(email, settingKey, { bypassCache: true });
  const saved = stored === null ? null : preferenceSchema.parse(stored);
  const effective = resolveThemeFamilyPreference(
    saved && { family: saved.family, source: "user-setting" },
    email,
    config,
  );

  return {
    profile: toProfile(effective),
    savedProfile: saved && toProfile(saved.family),
    referenceAvailable,
    mods: await readMods("calendar-2", email),
    values: {},
  };
}
