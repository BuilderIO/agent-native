import { readMods } from "@agent-native/toolkit/app/house/mods-server";
import { defineAction, fail } from "@agent-native/core/action";
import setLab from "@agent-native/core/labs/actions/set-lab";
import { z } from "zod";

import { silentPrepOwner } from "../server/silent-prep-bot.js";
import { setCalendarStarterSetupFlagPreference } from "../server/starter-setup-flags.js";
import { CALENDAR_SILENT_PREP_BOT_LAB } from "../shared/calendar-labs.js";
import { CALENDAR_PRE_MEETING_BRIEFS } from "../shared/feature-flags.js";

export default defineAction({
  description:
    "Turn Calendar Pre-Meeting Briefs (Silent Prep Bot) on or off for the current user.",
  schema: z.object({
    enabled: z
      .boolean()
      .describe("Whether to enable private event prep briefs."),
  }),
  outputSchema: z.object({ enabled: z.boolean() }),
  mcpTool: false,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  retrySafe: true,
  run: async ({ enabled }, ctx) => {
    const { ownerEmail } = silentPrepOwner(ctx);
    if (enabled && !(await readMods("calendar-2", ownerEmail)))
      fail("Mods are off. Turn mods on before turning this one on.", {
        errorCode: "mods_off",
        statusCode: 409,
      });
    const saved = await setLab.run(
      { key: CALENDAR_SILENT_PREP_BOT_LAB.key, enabled },
      ctx,
    );
    await setCalendarStarterSetupFlagPreference(
      ownerEmail,
      CALENDAR_PRE_MEETING_BRIEFS.key,
      saved.enabled,
    );
    return { enabled: saved.enabled };
  },
});
