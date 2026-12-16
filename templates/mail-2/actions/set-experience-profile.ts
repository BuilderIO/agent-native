import { defineAction, fail } from "@agent-native/core/action";
import { createSetExperienceProfileAction } from "@agent-native/core/experience-profiles/server";
import { writeMods } from "@agent-native/toolkit/app/house/mods-server";
import { z } from "zod";

import {
  experienceProfileOptions,
  mailExperienceStateSchema,
} from "../server/experience-profile.js";
import getExperienceProfile from "./get-experience-profile.js";

const setProfile = createSetExperienceProfileAction(experienceProfileOptions);

export default defineAction({
  description:
    "Save the current user's experience profile, or turn mods (our changes to the original) on or off, without changing navigation, selection, or app records. The two are independent. Reference requires current server authorization.",
  schema: z
    .object({
      profile: z.enum(["reference", "agent-native"]).optional(),
      mods: z.boolean().optional(),
    })
    .refine(
      ({ profile, mods }) => profile !== undefined || mods !== undefined,
      {
        message: "Pass profile or mods.",
      },
    ),
  outputSchema: mailExperienceStateSchema,
  mcpTool: false,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: false,
  },
  run: async ({ profile, mods }, ctx) => {
    if (!ctx?.userEmail)
      fail("Sign in to select an experience.", { statusCode: 401 });
    if (profile !== undefined) await setProfile.run({ profile }, ctx);
    if (mods !== undefined) await writeMods("mail-2", ctx.userEmail, mods);
    return getExperienceProfile.run({}, ctx);
  },
});
