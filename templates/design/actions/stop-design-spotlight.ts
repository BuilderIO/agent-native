import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server/request-context";
import { assertAccess } from "@agent-native/core/sharing";
import { z } from "zod";

import {
  clearSpotlight,
  loadSpotlightRow,
  normalizeEmail,
  spotlightChangeResource,
} from "./_design-spotlight.js";

export default defineAction({
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  description:
    "Stop the spotlight on a design for everyone, which also cancels its pending answers and takeover requests. The spotlighter, or anyone with editor access, can stop it. Returns stopped false when no spotlight was live.",
  schema: z.object({ designId: z.string().min(1).describe("Design ID.") }),
  outputSchema: z.object({ stopped: z.boolean() }),
  http: { method: "POST" },
  mcpTool: "search",
  changeResource: ({ designId }, result) =>
    result.stopped ? spotlightChangeResource(designId) : null,
  run: async ({ designId }) => {
    const access = await assertAccess("design", designId, "viewer");
    const email = normalizeEmail(getRequestUserEmail() ?? "");
    const row = await loadSpotlightRow(designId);
    if (!row) return { stopped: false };
    const isSpotlighter = normalizeEmail(row.spotlighterEmail) === email;
    const canModerate = ["owner", "admin", "editor"].includes(access.role);
    if (!isSpotlighter && !canModerate) {
      fail("Only the spotlighter or an editor can stop this spotlight.", {
        errorCode: "not_permitted",
        statusCode: 403,
      });
    }
    await clearSpotlight(designId);
    return { stopped: true };
  },
});
