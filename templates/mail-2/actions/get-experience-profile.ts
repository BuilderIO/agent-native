import { defineAction, fail } from "@agent-native/core/action";
import { resolveExperienceFlags } from "@agent-native/core/experience-profiles";
import { createGetExperienceProfileAction } from "@agent-native/core/experience-profiles/server";
import { readMods } from "@agent-native/toolkit/app/house/mods-server";
import { z } from "zod";

import {
  experienceProfileOptions,
  mailExperienceStateSchema,
} from "../server/experience-profile.js";

const selectedProfile = createGetExperienceProfileAction(
  experienceProfileOptions,
);

export default defineAction({
  description:
    "Read the current user's presentation and deviation flags. This private workspace defaults to the original reference UI for QA; an explicit saved experience choice takes precedence. `mods` says whether our changes to the original are showing, independent of the profile.",
  schema: z.object({}),
  outputSchema: mailExperienceStateSchema,
  http: { method: "GET" },
  readOnly: true,
  mcpTool: false, // an in-app setting read by the open screen
  run: async (args, ctx) => {
    const selected = await selectedProfile.run(args, ctx);
    if (!ctx?.userEmail)
      fail("Sign in to select an experience.", { statusCode: 401 });
    const state = {
      ...selected,
      mods: await readMods("mail-2", ctx.userEmail),
    };
    if (state.savedProfile !== null || !state.referenceAvailable) return state;
    return {
      ...state,
      profile: "reference" as const,
      values: resolveExperienceFlags(
        experienceProfileOptions.deviations,
        "reference",
      ),
    };
  },
});
