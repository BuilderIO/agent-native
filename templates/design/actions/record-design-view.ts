import { defineAction, fail } from "@agent-native/core/action";
import {
  getRequestUserEmail,
  getRequestUserName,
} from "@agent-native/core/server/request-context";
import { assertAccess } from "@agent-native/core/sharing";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";

export default defineAction({
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  description:
    "Record that the caller opened a design, so it appears under Previously viewed for others. Called by the editor on open; one row per person, refreshed each time. Requires viewer access.",
  schema: z.object({
    designId: z.string().min(1).describe("Design ID."),
    avatarUrl: z.string().optional().describe("The caller's avatar URL."),
    color: z.string().optional().describe("The caller's presence color."),
  }),
  outputSchema: z.object({ recorded: z.boolean() }),
  http: { method: "POST" },
  mcpTool: false, // editor-open bookkeeping for the Previously viewed list, not an agent task
  run: async ({ designId, avatarUrl, color }) => {
    await assertAccess("design", designId, "viewer");
    const email = getRequestUserEmail()?.trim().toLowerCase();
    if (!email)
      fail("Sign in to record a design view.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    const row = {
      designId,
      viewerEmail: email,
      viewerName: getRequestUserName() || email,
      avatarUrl: avatarUrl ?? null,
      color: color ?? null,
      lastViewedAt: new Date().toISOString(),
    };
    await getDb()
      .insert(schema.designViewers)
      .values(row)
      .onConflictDoUpdate({
        target: [
          schema.designViewers.designId,
          schema.designViewers.viewerEmail,
        ],
        set: row,
      });
    return { recorded: true };
  },
});
