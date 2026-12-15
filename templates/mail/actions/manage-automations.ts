import {
  defineAction,
  fail,
  isOutsideAgentCall,
} from "@agent-native/core/action";
import {
  ACTION_CHAT_UI_RECORD_CHANGE_RENDERER,
  normalizeActionChangeResult,
} from "@agent-native/core/action-ui";
import { buildDeepLink, getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import {
  aiFilterRuleActionsForMode,
  aiFilterRuleLabelName,
  aiFilterRuleMode,
  type AiFilterRuleMode,
} from "../shared/ai-filter-rules.js";
import { automationActionSchema } from "../shared/automation-schema.js";
import type { AutomationAction, AutomationRule } from "../shared/types.js";

// A JSON string is still accepted for the CLI. A parse failure names the
// field: the SyntaxError alone reports only a position.
const jsonArgument =
  (name: string) => (value: unknown, ctx: z.RefinementCtx) => {
    if (typeof value !== "string") return value;
    try {
      return JSON.parse(value);
    } catch (error) {
      ctx.addIssue({
        code: "custom",
        message: `${name} is not valid JSON (${error instanceof Error ? error.message : "parse failed"}). Send it as an array.`,
      });
      return z.NEVER;
    }
  };

function isAiFilterRule(actions: AutomationAction[]): boolean {
  return aiFilterRuleMode({ actions }) !== null;
}

type AgentRuleMode = "tag" | "important" | "notify" | "filter" | "archive";

function actionsForAgentMode(
  mode: AgentRuleMode,
  tagName?: string,
  existingActions: readonly AutomationAction[] = [],
): AutomationAction[] {
  if (mode === "tag" && !tagName?.trim()) {
    fail("--tagName is required for tag mode", {
      errorCode: "action_invalid_parameters",
    });
  }
  return aiFilterRuleActionsForMode(
    mode === "filter" ? "filtered" : mode,
    tagName,
    existingActions,
  );
}

function ruleNameForMode(mode: AgentRuleMode, sentence: string): string {
  const prefix = mode === "filter" ? "spam" : mode === "tag" ? "label" : mode;
  return `AI ${prefix}: ${sentence.slice(0, 72)}`;
}

function agentModeForRule(
  rule: AutomationRule | undefined,
): AgentRuleMode | AiFilterRuleMode | "ai-filter" | "automation" {
  if (!rule || rule.kind !== "ai-filter") return "automation";
  const mode = aiFilterRuleMode(rule);
  return mode === "filtered" ? "filter" : (mode ?? "ai-filter");
}

function settingsHref(kind: string | undefined): string {
  const section = kind === "ai-filter" ? "ai-filter" : "automations";
  return buildDeepLink({
    app: "mail",
    view: "settings",
    to: `/settings?section=${section}`,
  });
}

function ruleResult(
  rule: AutomationRule | undefined,
  operation: string,
  extra: Record<string, unknown> = {},
) {
  return {
    id: rule?.id,
    name: rule?.name,
    mode: agentModeForRule(rule),
    operation,
    sentence: rule?.condition ?? "",
    actions: rule?.actions,
    ...(rule?.kind === "ai-filter" && aiFilterRuleMode(rule) === "tag"
      ? { tagName: aiFilterRuleLabelName(rule) }
      : {}),
    enabled: rule?.enabled ?? false,
    appliedCounts: null,
    settingsHref: settingsHref(rule?.kind),
    ...extra,
  };
}

function ruleChange(
  verb: "created" | "updated" | "enabled" | "disabled",
  rule: AutomationRule,
) {
  const title = rule.name.trim() || rule.condition.trim() || rule.id;
  const detail = rule.condition.trim();
  return {
    change: {
      verb,
      kind: "mail-rule",
      title: title.slice(0, 180),
      ...(detail && detail !== title ? { detail: detail.slice(0, 500) } : {}),
      url: settingsHref(rule.kind),
    },
  };
}

function ruleChanged(before: AutomationRule, after: AutomationRule): boolean {
  return (
    before.name !== after.name ||
    before.condition !== after.condition ||
    JSON.stringify(before.actions) !== JSON.stringify(after.actions) ||
    before.enabled !== after.enabled ||
    before.domain !== after.domain ||
    before.kind !== after.kind
  );
}

async function startRecentBackfill(ownerEmail: string, rule: AutomationRule) {
  if (!rule.enabled) return { backfillStatus: "not-started-disabled" };

  let runId: string;
  try {
    const { startMailAiFilterBackfill } =
      await import("../server/lib/ai-filter-backfill.js");
    ({ runId } = await startMailAiFilterBackfill(ownerEmail, [rule.id]));
  } catch {
    return {
      appliedCounts: null,
      backfillStatus: "failed",
      backfillError:
        "The rule was saved, but its recent-mail backfill could not start.",
    };
  }

  return {
    appliedCounts: null,
    backfillRunId: runId,
    backfillStatus: "queued",
  };
}

// Read only by create and update without a `mode`: a mode call builds its own
// actions and every other operation ignores this field, so a placeholder there
// must not reject the call.
const actionsInput = z.preprocess(
  jsonArgument("actions"),
  z.array(automationActionSchema).min(1),
);

const actionsDescription =
  'Actions to run when the rule matches. Label/archive/notify use Mail AI filtering; use labelName "agent-native-important" plus notify to highlight and notify about matching mail, and "agent-native-filtered" plus archive for unwanted mail. mark_read, star, and trash use legacy automations.';

const ruleFields = {
  action: z
    .enum(["list", "create", "update", "delete", "enable", "disable"])
    .optional()
    .describe("Action to perform"),
  id: z
    .string()
    .optional()
    .describe("Rule ID (for update/delete/enable/disable)"),
  name: z.string().optional().describe("Human-readable rule name"),
  condition: z
    .string()
    .optional()
    .describe("Natural-language condition for matching incoming email"),
  mode: z
    .enum(["tag", "important", "notify", "filter", "archive"])
    .optional()
    .describe("AI rule mode for a new inbox rule"),
  sentence: z
    .string()
    .trim()
    .min(1)
    .max(1_000)
    .optional()
    .describe("One-sentence description of the mail to match"),
  tagName: z
    .string()
    .trim()
    .min(1)
    .max(128)
    .optional()
    .describe("Label name for a tag-mode rule"),
  enabled: z.coerce
    .boolean()
    .optional()
    .describe("Whether the rule is enabled"),
};

export const createManageEmailRulesAction = (agentTool: boolean) =>
  defineAction({
    searchHints: [
      "auto-archive rule",
      "inbox rule",
      "automation rule",
      "filter rule",
    ],
    description:
      "Create, list, update, or delete inbox rules. For natural-language AI rules, use one sentence and a mode (tag, important, notify, filter, or archive); the rule is saved and recent-mail work is queued before this action returns. Model checks and matching continue in the background. Notify rules mark matches Important and notify the user only for new mail. Star, mark-read, and trash rules keep the legacy automation behavior.",
    agentTool,
    ...(agentTool
      ? {
          chatUI: {
            renderer: ACTION_CHAT_UI_RECORD_CHANGE_RENDERER,
            when: (args: Record<string, unknown>, result: unknown) =>
              (args.action === "create" ||
                args.action === "update" ||
                args.action === "enable" ||
                args.action === "disable") &&
              !(
                typeof result === "object" &&
                result !== null &&
                "backfillStatus" in result &&
                result.backfillStatus === "failed"
              ) &&
              normalizeActionChangeResult(result) !== null,
            projectResult: (_args: Record<string, unknown>, result: unknown) =>
              normalizeActionChangeResult(result),
          },
        }
      : {}),
    needsApproval: agentTool
      ? (args, ctx) => isOutsideAgentCall(ctx) && args.action !== "list"
      : false,
    mcpTool: agentTool ? ("search" as const) : false,
    schema: z
      .object({ ...ruleFields, actions: z.unknown().optional() })
      .superRefine((args, ctx) => {
        if (args.action !== "create" && args.action !== "update") return;
        if (args.mode !== undefined || args.actions === undefined) return;
        const parsed = actionsInput.safeParse(args.actions);
        if (parsed.success) return;
        for (const issue of parsed.error.issues) {
          ctx.addIssue({
            code: "custom",
            path: ["actions", ...issue.path],
            message: issue.message,
          });
        }
      }),
    agentInputSchema: z.object({
      ...ruleFields,
      actions: actionsInput.optional().describe(actionsDescription),
    }),
    run: async (args) => {
      const ownerEmail = getRequestUserEmail();
      if (!ownerEmail) throw new Error("no authenticated user");
      const {
        createAutomationRule,
        deleteAutomationRule,
        listAutomationRules,
        updateAutomationRule,
      } = await import("../server/lib/automations.js");

      switch (args.action) {
        case "list": {
          const rules = await listAutomationRules(ownerEmail);
          return {
            mode: "list",
            rules: rules.map((rule) => ruleResult(rule, "list")),
          };
        }

        case "create": {
          let name = args.name;
          let condition = args.sentence ?? args.condition;
          let actions: AutomationAction[];
          if (args.mode) {
            if (!condition)
              fail("--sentence is required for a rule", {
                errorCode: "action_invalid_parameters",
              });
            actions = actionsForAgentMode(args.mode, args.tagName);
            name ??= ruleNameForMode(args.mode, condition);
          } else {
            if (!name || !condition || !args.actions) {
              fail(
                "--name, --condition, and --actions are required for create",
                { errorCode: "action_invalid_parameters" },
              );
            }
            actions = actionsInput.parse(args.actions);
          }
          const kind: "ai-filter" | "automation" = isAiFilterRule(actions)
            ? "ai-filter"
            : "automation";
          const input = {
            name: name!,
            condition,
            actions,
            domain: "mail",
            kind,
            enabled: args.enabled,
          };
          const rule = await createAutomationRule(ownerEmail, input);
          const backfill =
            kind === "ai-filter"
              ? await startRecentBackfill(ownerEmail, rule)
              : { backfillStatus: "not-applicable" };
          return ruleResult(rule, "create", {
            ...backfill,
            ...(agentTool ? ruleChange("created", rule) : {}),
          });
        }

        case "update": {
          if (!args.id)
            fail("--id is required for update", {
              errorCode: "action_invalid_parameters",
            });

          const existing = (await listAutomationRules(ownerEmail)).find(
            (rule) => rule.id === args.id,
          );
          const patch: {
            name?: string;
            condition?: string;
            actions?: AutomationAction[];
            enabled?: boolean;
            kind?: "automation" | "ai-filter";
          } = {};
          if (args.name !== undefined) patch.name = args.name;
          if (args.mode !== undefined) {
            const sentence =
              args.sentence ?? args.condition ?? existing?.condition;
            if (!sentence)
              fail("--sentence is required for a rule", {
                errorCode: "action_invalid_parameters",
              });
            const tagName =
              args.tagName ??
              (existing ? aiFilterRuleLabelName(existing) : undefined);
            patch.condition = sentence;
            patch.actions = actionsForAgentMode(
              args.mode,
              tagName,
              existing?.actions,
            );
            patch.name ??= ruleNameForMode(args.mode, sentence);
            if (existing?.domain === "mail") patch.kind = "ai-filter";
          } else if (args.condition !== undefined) {
            patch.condition = args.condition;
          }
          if (args.actions !== undefined && args.mode === undefined) {
            patch.actions = actionsInput.parse(args.actions);
            if (existing?.domain === "mail") {
              patch.kind = isAiFilterRule(patch.actions)
                ? "ai-filter"
                : "automation";
            }
          }
          if (args.enabled !== undefined) patch.enabled = args.enabled;

          const rule = await updateAutomationRule(ownerEmail, args.id, patch);
          const backfill =
            rule.domain === "mail" && rule.kind === "ai-filter"
              ? await startRecentBackfill(ownerEmail, rule)
              : { backfillStatus: "not-applicable" };
          return ruleResult(rule, "update", {
            ...backfill,
            ...(agentTool && existing && ruleChanged(existing, rule)
              ? ruleChange("updated", rule)
              : {}),
          });
        }

        case "delete": {
          if (!args.id)
            fail("--id is required for delete", {
              errorCode: "action_invalid_parameters",
            });
          const existing = (await listAutomationRules(ownerEmail)).find(
            (rule) => rule.id === args.id,
          );
          await deleteAutomationRule(ownerEmail, args.id);
          return ruleResult(existing, "delete", {
            id: args.id,
            deleted: Boolean(existing),
            enabled: false,
          });
        }

        case "enable":
        case "disable": {
          if (!args.id)
            fail(`--id is required for ${args.action}`, {
              errorCode: "action_invalid_parameters",
            });
          const existing = agentTool
            ? (await listAutomationRules(ownerEmail)).find(
                (rule) => rule.id === args.id,
              )
            : undefined;
          const patch = { enabled: args.action === "enable" };
          const rule = await updateAutomationRule(ownerEmail, args.id, patch);
          const backfill =
            args.action === "enable" &&
            rule.domain === "mail" &&
            rule.kind === "ai-filter"
              ? await startRecentBackfill(ownerEmail, rule)
              : { backfillStatus: "not-applicable" };
          return ruleResult(rule, args.action, {
            ...backfill,
            ...(agentTool &&
            existing &&
            existing.enabled !== rule.enabled &&
            rule.enabled === (args.action === "enable")
              ? ruleChange(
                  args.action === "enable" ? "enabled" : "disabled",
                  rule,
                )
              : {}),
          });
        }

        default:
          throw new Error(
            `Unknown action "${args.action}". Use: list, create, update, delete, enable, disable`,
          );
      }
    },
  });

export default createManageEmailRulesAction(false);
