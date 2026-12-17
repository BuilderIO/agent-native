import { readMods } from "@agent-native/toolkit/app/house/mods-server";
import { defineAction, fail } from "@agent-native/core/action";
import { z } from "zod";

import { setCalendarStarterSetupFlagPreference } from "../server/starter-setup-flags.js";
import { CALENDAR_CONFLICT_PREVIEW } from "../shared/feature-flags.js";

export default defineAction({
  description:
    "Turn Calendar Conflict Preview on or off for the current signed-in user.",
  schema: z.object({
    enabled: z
      .boolean()
      .describe(
        "Whether to enable calendar-grid conflict preview for overlapping events.",
      ),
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
    const email = ctx?.userEmail?.trim();
    if (!email) {
      fail("Not authenticated.", {
        errorCode: "unauthorized",
        statusCode: 401,
      });
    }
    if (enabled && !(await readMods("calendar-2", email))) {
      fail("Mods are off. Turn mods on before turning this one on.", {
        errorCode: "mods_off",
        statusCode: 409,
      });
    }
    const saved = await setCalendarStarterSetupFlagPreference(
      email,
      CALENDAR_CONFLICT_PREVIEW.key,
      enabled,
    );
    return { enabled: saved };
  },
});
