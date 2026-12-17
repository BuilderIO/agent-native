import { writeMods } from "@agent-native/toolkit/app/house/mods-server";
import { defineAction, fail } from "@agent-native/core/action";
import { z } from "zod";

import {
  calendarExperienceProfile,
  profileSchema,
  profileStateSchema,
} from "../server/experience-profile.js";

export default defineAction({
  description:
    "Set the current user's Calendar experience profile, or turn mods (our changes to the original) on or off. The two are independent.",
  schema: z
    .object({
      profile: profileSchema.optional(),
      mods: z.boolean().optional(),
    })
    .refine(
      ({ profile, mods }) => profile !== undefined || mods !== undefined,
      {
        message: "Pass profile or mods.",
      },
    ),
  outputSchema: profileStateSchema,
  http: { method: "POST" },
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  agentTool: false,
  mcpTool: false,
  run: async ({ profile, mods }, ctx) => {
    const email = ctx?.userEmail?.trim();
    if (!email) fail("Not authenticated.", { statusCode: 401 });
    if (mods !== undefined) await writeMods("calendar-2", email, mods);
    return calendarExperienceProfile(ctx, profile);
  },
});
