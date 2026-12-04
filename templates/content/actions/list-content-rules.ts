import { defineAction } from "@agent-native/core/action";
import { assertLabEnabled } from "@agent-native/core/labs/server";
import { z } from "zod";

import { listContentRules } from "../server/lib/content-rules.js";
import { CONTENT_RULES } from "../shared/labs.js";
import { contentRuleOutput } from "./_content-rule-output.js";

export default defineAction({
  description:
    "List a collection's rules: each one's trigger (a row is added, or a column changes, optionally to chosen options), optional condition, the column it sets and to what, and whether it is on or paused. Rules are a Lab; this fails until the Rules Lab is on.",
  readOnly: true,
  http: { method: "GET" },
  mcpTool: true,
  mcpAnnotations: {
    readOnlyHint: true,
    destructiveHint: false,
    openWorldHint: false,
  },
  schema: z.object({
    databaseId: z.string().min(1).describe("Collection ID"),
  }),
  outputSchema: z.object({ rules: z.array(contentRuleOutput) }),
  run: async ({ databaseId }, ctx) => {
    await assertLabEnabled(CONTENT_RULES, ctx);
    return { rules: await listContentRules(databaseId) };
  },
});
