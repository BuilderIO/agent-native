import { readMods } from "@agent-native/toolkit/app/house/mods-server";
import { defineAction } from "@agent-native/core/action";
import baseFlags from "@agent-native/core/feature-flags/actions/get-feature-flags";
import { z } from "zod";

import { calendarModValues } from "../server/experience-profile.js";
import { getCalendarStarterSetupFlagPreferences } from "../server/starter-setup-flags.js";
import {
  CALENDAR_PRE_MEETING_BRIEFS,
  CALENDAR_SILENT_PREP_BOT,
} from "../shared/feature-flags.js";

export default defineAction({
  description:
    "Read evaluated feature flags with the current user's mods switch and starter setup preferences applied.",
  schema: z.object({}),
  outputSchema: z.record(z.string(), z.boolean()),
  http: { method: "GET" },
  readOnly: true,
  mcpTool: false,
  run: async (args, ctx) => {
    const email = ctx?.userEmail?.trim();
    const [values, mods, starterPrefs] = await Promise.all([
      baseFlags.run(args, ctx),
      email ? readMods("calendar-2", email) : true,
      getCalendarStarterSetupFlagPreferences(email),
    ]);
    const overrides: Record<string, boolean> = {};
    for (const [key, value] of Object.entries(starterPrefs)) {
      if (typeof value === "boolean") overrides[key] = value;
    }
    const preMeetingChoice = starterPrefs[CALENDAR_PRE_MEETING_BRIEFS.key];
    if (typeof preMeetingChoice === "boolean") {
      overrides[CALENDAR_SILENT_PREP_BOT.key] = preMeetingChoice;
    } else {
      const legacyOrFlag =
        values[CALENDAR_PRE_MEETING_BRIEFS.key] === true ||
        values[CALENDAR_SILENT_PREP_BOT.key] === true;
      overrides[CALENDAR_PRE_MEETING_BRIEFS.key] = legacyOrFlag;
      overrides[CALENDAR_SILENT_PREP_BOT.key] = legacyOrFlag;
    }
    return calendarModValues(values, mods, overrides);
  },
});
