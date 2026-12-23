import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { mutateUserSetting } from "@agent-native/core/settings";
import { z } from "zod";

import {
  LIMIT_WAITLISTS,
  LIMIT_WAITLISTS_SETTING_KEY,
} from "../shared/limit-waitlist.js";

export default defineAction({
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  description:
    "Remember that the signed-in user joined the waitlist for more credits or more apps, so limit messages stop asking.",
  schema: z.object({ list: z.enum(LIMIT_WAITLISTS) }),
  outputSchema: z.object({ list: z.enum(LIMIT_WAITLISTS) }),
  // Only the limit dialog records this, after its own signup succeeds; an agent call would mark a signup that never happened.
  agentTool: false,
  mcpTool: false,
  run: async ({ list }) => {
    const email = getRequestUserEmail();
    if (!email) {
      fail("Sign in to join a waitlist.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    await mutateUserSetting(email, LIMIT_WAITLISTS_SETTING_KEY, (current) => ({
      ...current,
      [list]:
        typeof current?.[list] === "string"
          ? current[list]
          : new Date().toISOString(),
    }));
    return { list };
  },
});
