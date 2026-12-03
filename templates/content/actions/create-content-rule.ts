import { defineAction } from "@agent-native/core/action";
import { assertLabEnabled } from "@agent-native/core/labs/server";
import { buildDeepLink } from "@agent-native/core/server";
import { z } from "zod";

import { createContentRule } from "../server/lib/content-rules.js";
import {
  contentRuleActionSchema,
  contentRuleConditionSchema,
  contentRuleTriggerSchema,
} from "../shared/content-rules.js";
import { CONTENT_RULES } from "../shared/labs.js";
import { contentRuleOutput } from "./_content-rule-output.js";

export default defineAction({
  searchHints: ["automation", "automate", "when this then that", "trigger"],
  description:
    "Create an automation rule on a collection. It runs when a row is added, or when a chosen column changes (optionally only to chosen status, select or checkbox values), and sets one column of that row to a fixed value, today's date, the person who made the change, or empty. An optional condition limits it to rows whose status, select or checkbox column has chosen values. The rule runs as you, for every change from the table, a row's page, or an agent, within seconds; a rule's own change starts no other rule. Requires edit access to the collection and the Rules Lab.",
  mcpTool: true,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: false,
    openWorldHint: false,
  },
  schema: z.object({
    databaseId: z.string().min(1).describe("Collection ID"),
    trigger: contentRuleTriggerSchema.describe("When the rule runs"),
    condition: contentRuleConditionSchema
      .nullable()
      .optional()
      .describe("Only run for rows whose column has one of these values"),
    action: contentRuleActionSchema.describe("The column to set and its value"),
    enabled: z
      .boolean()
      .optional()
      .describe("Start the rule turned on (default) or off"),
  }),
  outputSchema: contentRuleOutput,
  run: async (args, ctx) => {
    await assertLabEnabled(CONTENT_RULES, ctx);
    return createContentRule(args);
  },
  link: ({ result }) => {
    const documentId = (result as { databaseDocumentId?: string } | null)
      ?.databaseDocumentId;
    if (!documentId) return null;
    return {
      url: buildDeepLink({
        app: "content",
        view: "editor",
        params: { documentId },
      }),
      label: "Open the collection",
      view: "editor",
    };
  },
});
