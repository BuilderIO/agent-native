import { defineAction, fail } from "@agent-native/core/action";
import {
  getRequestUserEmail,
  getRequestUserName,
} from "@agent-native/core/server/request-context";
import { assertAccess } from "@agent-native/core/sharing";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import {
  SPOTLIGHT_TAKEOVER_TTL_MS,
  normalizeEmail,
  readSpotlight,
  spotlightChangeResource,
} from "./_design-spotlight.js";

export default defineAction({
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  description:
    "Ask the person spotlighting a design to hand the spotlight to the caller. Only the current spotlighter sees the request; it lapses after 10 seconds, and a denial or no answer changes nothing for the requester. Requests are answered in order, one at a time (respond-design-spotlight-takeover). Fails when nobody is spotlighting or the caller is. Requires viewer access.",
  schema: z.object({ designId: z.string().min(1).describe("Design ID.") }),
  outputSchema: z.object({
    requested: z.boolean(),
    spotlighterName: z.string(),
  }),
  http: { method: "POST" },
  mcpTool: "search",
  changeResource: ({ designId }) => spotlightChangeResource(designId),
  run: async ({ designId }) => {
    await assertAccess("design", designId, "viewer");
    const email = getRequestUserEmail();
    if (!email)
      fail("Sign in to ask to spotlight.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    const now = new Date();
    const current = await readSpotlight(designId, email, now);
    if (!current) {
      fail("Nobody is spotlighting this design.", {
        errorCode: "no_spotlight",
        statusCode: 409,
      });
    }
    if (current.isMine) {
      fail("You are already spotlighting.", {
        errorCode: "already_spotlighting",
        statusCode: 409,
      });
    }
    if (current.takeoverRequestedByMe) {
      return { requested: true, spotlighterName: current.spotlighterName };
    }
    const db = getDb();
    const stale = new Date(now.getTime() - SPOTLIGHT_TAKEOVER_TTL_MS);
    const existing = await db
      .select()
      .from(schema.designSpotlightTakeovers)
      .where(eq(schema.designSpotlightTakeovers.designId, designId));
    const lapsed = existing
      .filter((row) => Date.parse(row.requestedAt) <= stale.getTime())
      .map((row) => row.requesterEmail);
    if (lapsed.length > 0) {
      await db
        .delete(schema.designSpotlightTakeovers)
        .where(
          and(
            eq(schema.designSpotlightTakeovers.designId, designId),
            inArray(schema.designSpotlightTakeovers.requesterEmail, lapsed),
          ),
        );
    }
    const values = {
      designId,
      requesterEmail: normalizeEmail(email),
      requesterName: getRequestUserName() || email,
      requestedAt: now.toISOString(),
    };
    await db
      .insert(schema.designSpotlightTakeovers)
      .values(values)
      .onConflictDoUpdate({
        target: [
          schema.designSpotlightTakeovers.designId,
          schema.designSpotlightTakeovers.requesterEmail,
        ],
        set: values,
      });
    return { requested: true, spotlighterName: current.spotlighterName };
  },
});
