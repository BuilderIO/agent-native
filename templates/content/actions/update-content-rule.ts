import { defineAction } from "@agent-native/core/action";
import { assertLabEnabled } from "@agent-native/core/labs/server";
import { z } from "zod";

import { updateContentRule } from "../server/lib/content-rules.js";
import {
  contentRuleActionSchema,
  contentRuleConditionSchema,
  contentRuleTriggerSchema,
} from "../shared/content-rules.js";
import { CONTENT_RULES } from "../shared/labs.js";
import { contentRuleOutput } from "./_content-rule-output.js";

export default defineAction({
  description:
    "Change a collection rule, or turn it on or off. Fields you leave out stay as they are; pass condition null to remove a condition. The rule then runs as you, and a paused rule resumes; a rule that fills with AI needs your AI set up to be saved on. Changes that were waiting to run when the rule changed are skipped. Requires edit access to the collection and the Rules Lab.",
  mcpTool: true,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: false,
    openWorldHint: false,
  },
  schema: z.object({
    ruleId: z.string().min(1).describe("Rule ID"),
    expectedVersion: z
      .number()
      .int()
      .positive()
      .optional()
      .describe(
        "The version list-content-rules returned; refused if it changed",
      ),
    enabled: z.boolean().optional().describe("Turn the rule on or off"),
    trigger: contentRuleTriggerSchema.optional(),
    condition: contentRuleConditionSchema.nullable().optional(),
    action: contentRuleActionSchema.optional(),
  }),
  outputSchema: contentRuleOutput,
  run: async (args, ctx) => {
    await assertLabEnabled(CONTENT_RULES, ctx);
    return updateContentRule(args);
  },
});
