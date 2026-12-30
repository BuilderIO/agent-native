import { defineAction, fail } from "@agent-native/core/action";
import { resolveOrgIdForEmail } from "@agent-native/core/org";
import { getRequestUserEmail } from "@agent-native/core/server";
import { getUserSetting } from "@agent-native/core/settings";
import { z } from "zod";

import { findAppStartLimit } from "../server/lib/an-studio-limits.js";
import {
  LIMIT_WAITLISTS_SETTING_KEY,
  waitlistForLimit,
} from "../shared/limit-waitlist.js";

export default defineAction({
  description:
    "Check whether the signed-in user can start a new app: returns the credit or app limit that would stop it, or null, and whether they already joined that limit's waitlist. Reserves nothing.",
  schema: z.object({}),
  outputSchema: z.object({
    limit: z
      .discriminatedUnion("kind", [
        z.object({ kind: z.enum(["daily", "monthly"]), resetsAt: z.string() }),
        z.object({ kind: z.literal("apps"), count: z.number() }),
      ])
      .nullable(),
    onWaitlist: z.boolean(),
  }),
  readOnly: true,
  http: { method: "GET" },
  // Only the home dialog asks; an agent starting an app is checked by the start itself, and this would count a limit hit.
  agentTool: false,
  mcpTool: false,
  run: async () => {
    const email = getRequestUserEmail();
    if (!email) {
      fail("Sign in to start an app.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    const limit = await findAppStartLimit({
      email,
      orgId: await resolveOrgIdForEmail(email),
    });
    if (!limit) return { limit: null, onWaitlist: false };
    const joined = await getUserSetting(email, LIMIT_WAITLISTS_SETTING_KEY);
    return {
      limit,
      onWaitlist: typeof joined?.[waitlistForLimit(limit.kind)] === "string",
    };
  },
});
