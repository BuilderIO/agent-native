import { defineAction } from "@agent-native/core/action";
import { assertLabEnabled } from "@agent-native/core/labs/server";
import { z } from "zod";

import { listContentRuleRuns } from "../server/lib/content-rules.js";
import { CONTENT_RULE_RUNS_LIMIT } from "../shared/content-rules.js";
import { CONTENT_RULES } from "../shared/labs.js";
import { contentRuleRunOutput } from "./_content-rule-output.js";

export default defineAction({
  description:
    "List a collection's latest rule runs, newest first: the row, what started the run and who, and whether it is waiting (with reason daily-limit and nextAttemptAt when its rule reached 200 AI fills in 24 hours), filling (a Fill with AI agent is working), done (value is what Fill with AI wrote; repeat true when a retry found its change already made), skipped (with the reason, and for nothing-to-fill the agent's reason as error), or failed (with the error and, while it retries, when it tries next). Requires edit access to the collection and the Rules Lab.",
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
    ruleId: z.string().min(1).optional().describe("Only this rule's runs"),
    limit: z
      .number()
      .int()
      .min(1)
      .max(CONTENT_RULE_RUNS_LIMIT)
      .optional()
      .describe(`How many runs to return, up to ${CONTENT_RULE_RUNS_LIMIT}`),
  }),
  outputSchema: z.object({ runs: z.array(contentRuleRunOutput) }),
  run: async (args, ctx) => {
    await assertLabEnabled(CONTENT_RULES, ctx);
    return { runs: await listContentRuleRuns(args) };
  },
});
