import { defineAction, fail } from "@agent-native/core/action";
import {
  getRequestUserEmail,
  getRequestUserName,
} from "@agent-native/core/server/request-context";
import { assertAccess } from "@agent-native/core/sharing";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import {
  DEFAULT_SPOTLIGHT_COUNTDOWN_SECONDS,
  MAX_SPOTLIGHT_COUNTDOWN_SECONDS,
  clearSpotlight,
  readSpotlight,
  spotlightChangeResource,
  spotlightExpiry,
  spotlightSchema,
} from "./_design-spotlight.js";

export default defineAction({
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  description:
    "Spotlight me: ask everyone viewing a design to follow the caller's view. The caller sees a short countdown they can cancel, then each viewer is asked to accept or deny; only accepting makes a viewer's page and zoom follow the caller. Only one spotlight runs per design; fails while someone else's is live (use request-design-spotlight-takeover). Starting again as the same person restarts the countdown and clears answers. Ends with stop-design-spotlight or after 30 minutes. Requires viewer access.",
  schema: z.object({
    designId: z.string().min(1).describe("Design ID."),
    countdownSeconds: z
      .number()
      .int()
      .min(1)
      .max(MAX_SPOTLIGHT_COUNTDOWN_SECONDS)
      .optional()
      .describe(
        `Seconds before viewers are asked. Default ${DEFAULT_SPOTLIGHT_COUNTDOWN_SECONDS}.`,
      ),
  }),
  outputSchema: z.object({ spotlight: spotlightSchema }),
  http: { method: "POST" },
  mcpTool: "search",
  changeResource: ({ designId }) => spotlightChangeResource(designId),
  run: async ({ designId, countdownSeconds }) => {
    await assertAccess("design", designId, "viewer");
    const email = getRequestUserEmail();
    if (!email)
      fail("Sign in to spotlight a design.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    const now = new Date();
    const current = await readSpotlight(designId, email, now);
    if (current && !current.isMine) {
      fail(`${current.spotlighterName} is already spotlighting this design.`, {
        errorCode: "already_spotlighted",
        statusCode: 409,
      });
    }
    await clearSpotlight(designId);
    await getDb()
      .insert(schema.designSpotlights)
      .values({
        designId,
        spotlighterEmail: email,
        spotlighterName: getRequestUserName() || email,
        startedAt: now.toISOString(),
        countdownSeconds:
          countdownSeconds ?? DEFAULT_SPOTLIGHT_COUNTDOWN_SECONDS,
        expiresAt: spotlightExpiry(now),
      });
    const spotlight = await readSpotlight(designId, email, now);
    // guard:allow-bare-error — invariant: the row was written a few lines above
    if (!spotlight) throw new Error("The spotlight did not start.");
    return { spotlight };
  },
});
