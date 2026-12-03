import { defineAction } from "@agent-native/core/action";
import { assertLabEnabled } from "@agent-native/core/labs/server";
import { z } from "zod";

import { deleteContentRule } from "../server/lib/content-rules.js";
import { CONTENT_RULES } from "../shared/labs.js";

export default defineAction({
  description:
    "Delete a collection rule and its run history. Values it already set stay. Requires edit access to the collection and the Rules Lab.",
  mcpTool: true,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    idempotentHint: false,
    openWorldHint: false,
  },
  schema: z.object({
    ruleId: z.string().min(1).describe("Rule ID"),
  }),
  outputSchema: z.object({ deleted: z.literal(true) }),
  run: async ({ ruleId }, ctx) => {
    await assertLabEnabled(CONTENT_RULES, ctx);
    await deleteContentRule(ruleId);
    return { deleted: true as const };
  },
});
