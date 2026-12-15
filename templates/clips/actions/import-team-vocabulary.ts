import { defineAction, defineActionErrors } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server/request-context";
import { z } from "zod";

import {
  requireTeamEditor,
  importTeamVocabulary,
  MAX_TEAM_VOCABULARY,
} from "../server/lib/vocabulary.js";

const errors = defineActionErrors("authentication_required");

export default defineAction({
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: false,
  },
  description:
    "Bulk-add team vocabulary entries (shared with everyone in the active organization), for example the names of all colleagues. Org admins and owners only. An entry without a replacement is a spelling hint: the term itself is the preferred spelling.",
  schema: z.object({
    entries: z
      .array(
        z.object({
          term: z.string().min(1).max(120),
          replacement: z.string().min(1).max(120).optional(),
        }),
      )
      .min(1)
      .max(MAX_TEAM_VOCABULARY)
      .describe("Team words to add or update"),
  }),
  outputSchema: z.object({
    organizationId: z.string(),
    created: z.number().int(),
    updated: z.number().int(),
    unchanged: z.number().int(),
    skipped: z.number().int(),
  }),
  errors,
  mcpTool: "search",
  needsApproval: true,
  run: async (args) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      return errors.fail("Authentication required", "authentication_required", {
        statusCode: 401,
      });
    }
    const organizationId = await requireTeamEditor(ownerEmail);
    const result = await importTeamVocabulary({
      orgId: organizationId,
      ownerEmail,
      entries: args.entries,
    });
    return { organizationId, ...result };
  },
});
