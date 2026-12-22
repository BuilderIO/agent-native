import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server/request-context";
import { assertAccess } from "@agent-native/core/sharing";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import {
  loadSpotlightRow,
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
    "Answer the live spotlight request on a design as the caller: accepted makes the caller's view follow the spotlighter, denied dismisses it for the caller only. Returns recorded false when no spotlight is asking (it stopped, expired, is still counting down, or the caller is the spotlighter). Requires viewer access.",
  schema: z.object({
    designId: z.string().min(1).describe("Design ID."),
    response: z.enum(["accepted", "denied"]).describe("The caller's answer."),
  }),
  outputSchema: z.object({ recorded: z.boolean() }),
  http: { method: "POST" },
  mcpTool: "search",
  changeResource: ({ designId }, result) =>
    result.recorded ? spotlightChangeResource(designId) : null,
  run: async ({ designId, response }) => {
    await assertAccess("design", designId, "viewer");
    const email = getRequestUserEmail();
    if (!email)
      fail("Sign in to answer a spotlight.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    const now = new Date();
    const row = await loadSpotlightRow(designId);
    const current = row ? await readSpotlight(designId, email, now) : null;
    if (!row || !current || current.isMine || current.phase !== "live") {
      return { recorded: false };
    }
    const values = {
      designId,
      spotlightStartedAt: row.startedAt,
      viewerEmail: normalizeEmail(email),
      response,
      respondedAt: now.toISOString(),
    };
    await getDb()
      .insert(schema.designSpotlightResponses)
      .values(values)
      .onConflictDoUpdate({
        target: [
          schema.designSpotlightResponses.designId,
          schema.designSpotlightResponses.spotlightStartedAt,
          schema.designSpotlightResponses.viewerEmail,
        ],
        set: values,
      });
    return { recorded: true };
  },
});
