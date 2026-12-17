import { readMods } from "@agent-native/toolkit/app/house/mods-server";
import { fail, type ActionRunContext } from "@agent-native/core/action";
import { isFeatureFlagEnabled } from "@agent-native/core/feature-flags";
import { getUserLabState } from "@agent-native/core/labs/server";
import { getUserSetting, mutateUserSetting } from "@agent-native/core/settings";

import { CALENDAR_SILENT_PREP_BOT_LAB } from "../shared/calendar-labs.js";
import {
  CALENDAR_PRE_MEETING_BRIEFS,
  CALENDAR_SILENT_PREP_BOT,
} from "../shared/feature-flags.js";
import {
  SILENT_PREP_BUILT_IN_BOTS,
  silentPrepBotsSchema,
  type SilentPrepBot,
} from "../shared/silent-prep-bot.js";
import { requireUserEmail } from "./calendar-store.js";
import { getCalendarStarterSetupFlagPreferences } from "./starter-setup-flags.js";

const BOTS_SETTING_KEY = "calendar-2-silent-prep-bots";
const MAX_CUSTOM_BOTS = 20;

export interface SilentPrepOwner {
  ownerEmail: string;
  orgId: string;
}

export function silentPrepOwner(ctx?: ActionRunContext): SilentPrepOwner {
  return {
    ownerEmail: requireUserEmail(ctx?.userEmail).trim().toLowerCase(),
    orgId: ctx?.orgId ?? "",
  };
}

export async function silentPrepBotEnabled({
  ownerEmail,
  orgId,
}: SilentPrepOwner): Promise<boolean> {
  if (!(await readMods("calendar-2", ownerEmail))) return false;
  const starterPrefs = await getCalendarStarterSetupFlagPreferences(ownerEmail);
  const starterChoice = starterPrefs[CALENDAR_PRE_MEETING_BRIEFS.key];
  if (typeof starterChoice === "boolean") return starterChoice;
  if (
    await isFeatureFlagEnabled(CALENDAR_PRE_MEETING_BRIEFS, {
      userEmail: ownerEmail,
      orgId: orgId || null,
    })
  ) {
    return true;
  }
  const state = await getUserLabState(
    ownerEmail,
    CALENDAR_SILENT_PREP_BOT_LAB,
    {
      orgId,
    },
  );
  return state.source === "choice"
    ? state.enabled
    : (state.legacyValues?.[CALENDAR_SILENT_PREP_BOT.key] ?? false);
}

export async function requireSilentPrepBot(ctx?: ActionRunContext) {
  const owner = silentPrepOwner(ctx);
  if (!(await silentPrepBotEnabled(owner))) {
    fail("Turn on Silent Prep Bot in Calendar settings to use prep briefs.", {
      errorCode: "silent_prep_bot_disabled",
      statusCode: 403,
    });
  }
  return owner;
}

function parseCustomBots(value: unknown): SilentPrepBot[] {
  return value === null ? [] : silentPrepBotsSchema.parse(value).bots;
}

export async function listSilentPrepBots(ownerEmail: string) {
  const custom = parseCustomBots(
    await getUserSetting(ownerEmail, BOTS_SETTING_KEY),
  );
  return { bots: [...SILENT_PREP_BUILT_IN_BOTS, ...custom] };
}

export async function addSilentPrepBot(ownerEmail: string, bot: SilentPrepBot) {
  if (SILENT_PREP_BUILT_IN_BOTS.some(({ handle }) => handle === bot.handle)) {
    fail("Choose a handle that is different from the built-in bots.", {
      errorCode: "silent_prep_bot_handle_taken",
      statusCode: 409,
    });
  }
  const saved = await mutateUserSetting(
    ownerEmail,
    BOTS_SETTING_KEY,
    (value) => {
      const bots = parseCustomBots(value);
      const existing = bots.find(({ handle }) => handle === bot.handle);
      if (existing?.name === bot.name) return { bots };
      if (existing) {
        fail("That bot handle is already in use.", {
          errorCode: "silent_prep_bot_handle_taken",
          statusCode: 409,
        });
      }
      if (bots.length >= MAX_CUSTOM_BOTS) {
        fail("The custom bot list is full.", {
          errorCode: "silent_prep_bot_limit",
          statusCode: 409,
        });
      }
      return { bots: [...bots, bot] };
    },
  );
  return { bots: [...SILENT_PREP_BUILT_IN_BOTS, ...parseCustomBots(saved)] };
}
