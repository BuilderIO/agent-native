import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server/request-context";
import { assertAccess } from "@agent-native/core/sharing";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import {
  DEFAULT_SPOTLIGHT_COUNTDOWN_SECONDS,
  clearSpotlight,
  firstOf,
  liveTakeovers,
  loadSpotlightRow,
  normalizeEmail,
  spotlightChangeResource,
  spotlightExpiry,
} from "./_design-spotlight.js";

export default defineAction({
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  description:
    "Answer the takeover request waiting on the spotlight, as the current spotlighter. approve ends the caller's spotlight and starts the requester's, with its own countdown; the caller then follows it. Deny drops the request and tells the requester nothing. Returns handled false when no request is waiting. Only the spotlighter may answer. Requires viewer access.",
  schema: z.object({
    designId: z.string().min(1).describe("Design ID."),
    approve: z.boolean().describe("true hands the spotlight over."),
  }),
  outputSchema: z.object({
    handled: z.boolean(),
    approved: z.boolean(),
    newSpotlighterEmail: z.string().nullable(),
  }),
  http: { method: "POST" },
  mcpTool: "search",
  changeResource: ({ designId }, result) =>
    result.handled ? spotlightChangeResource(designId) : null,
  run: async ({ designId, approve }) => {
    await assertAccess("design", designId, "viewer");
    const email = getRequestUserEmail();
    if (!email)
      fail("Sign in to answer a request.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    const row = await loadSpotlightRow(designId);
    if (
      !row ||
      normalizeEmail(row.spotlighterEmail) !== normalizeEmail(email)
    ) {
      fail("Only the spotlighter can answer a takeover request.", {
        errorCode: "not_spotlighter",
        statusCode: 403,
      });
    }
    const now = new Date();
    const db = getDb();
    const waiting = liveTakeovers(
      await db
        .select()
        .from(schema.designSpotlightTakeovers)
        .where(eq(schema.designSpotlightTakeovers.designId, designId)),
      now,
    );
    const request = firstOf(waiting);
    if (!request) {
      return { handled: false, approved: false, newSpotlighterEmail: null };
    }
    if (!approve) {
      await db
        .delete(schema.designSpotlightTakeovers)
        .where(
          and(
            eq(schema.designSpotlightTakeovers.designId, designId),
            eq(
              schema.designSpotlightTakeovers.requesterEmail,
              request.requesterEmail,
            ),
          ),
        );
      return { handled: true, approved: false, newSpotlighterEmail: null };
    }
    await clearSpotlight(designId);
    await db.insert(schema.designSpotlights).values({
      designId,
      spotlighterEmail: request.requesterEmail,
      spotlighterName: request.requesterName,
      startedAt: now.toISOString(),
      countdownSeconds: DEFAULT_SPOTLIGHT_COUNTDOWN_SECONDS,
      expiresAt: spotlightExpiry(now),
    });
    await db.insert(schema.designSpotlightResponses).values({
      designId,
      spotlightStartedAt: now.toISOString(),
      viewerEmail: normalizeEmail(email),
      response: "accepted",
      respondedAt: now.toISOString(),
    });
    return {
      handled: true,
      approved: true,
      newSpotlighterEmail: request.requesterEmail,
    };
  },
});
