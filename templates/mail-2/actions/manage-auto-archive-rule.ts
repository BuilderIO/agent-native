import { actionReceipt } from "@agent-native/toolkit/app/house/custom-views";
import {
  type ActionRunContext,
  currentActionApproval,
  currentActionApprovalAskedAt,
  defineAction,
  fail,
} from "@agent-native/core/action";
import { buildSettingsRoute } from "@agent-native/core/navigation";
import {
  getRequestOrgId,
  isIntegrationCallerRequest,
} from "@agent-native/core/server";
import { z } from "zod";

import {
  requireAutoArchiveOwner,
  requireAutoArchiveRule,
  resolveAutoArchiveAccount,
  withAutoArchiveErrors,
} from "../server/lib/mail-auto-archive-actions.js";
import {
  AUTO_ARCHIVE_MAX_RULES,
  autoArchiveRuleVersion,
  clearAutoArchiveExclusions,
  countAutoArchiveRules,
  createAutoArchiveRule,
  deleteAutoArchiveRule,
  setAutoArchiveRuleEnabled,
  updateAutoArchiveRule,
  viewAutoArchiveRule,
} from "../server/lib/mail-auto-archive-store.js";
import {
  buildTurnOnCard,
  prepareTurnOnCard,
  saveShownCard,
  stageAutoArchivePreview,
  takeTurnOnCard,
  turnOnApprovedRule,
  turnOnQuestion,
} from "../server/lib/mail-auto-archive-turn-on.js";
import { authorizeMailConnectorWrite } from "../server/lib/mail-connector-write.js";
import { writeMailNavigationCommand } from "../server/lib/mail-navigation-command.js";
import {
  isMailChat,
  stageMailChange,
} from "../server/lib/mail-pending-change.js";
import {
  autoArchiveAccountInputSchema,
  autoArchiveRuleDefinitionSchema,
  autoArchiveRulePatchSchema,
} from "../shared/mail-auto-archive.js";

const definition = autoArchiveRuleDefinitionSchema.shape;
const senderScopeDescription =
  "Use exact sender email addresses observed on relevant threads in the user's inbox. For a domain-wide rule, use the domain from an observed sender address. Look up the sender in Mail when needed. Leave empty only for a rule about all mail.";
const schema = z.discriminatedUnion("operation", [
  autoArchiveAccountInputSchema.extend({
    operation: z.literal("create"),
    name: definition.name.describe(
      "Short rule name, such as GitHub automated mail.",
    ),
    prompt: definition.prompt.describe(
      'What to archive, in the user\'s own words. The rule is judged on this text alone, so replace any pointer to the screen or chat: "auto archive messages like this" after asking about automated GitHub notifications becomes "Auto archive automated GitHub notifications". Add no conditions or exceptions the user did not state.',
    ),
    senders: definition.senders.describe(senderScopeDescription),
    matchMode: definition.matchMode.describe(
      '"automated" (default) archives only machine-sent mail from those senders and keeps anything a person wrote. "described" lets the AI judge every in-scope thread against the prompt.',
    ),
  }),
  autoArchiveRulePatchSchema.extend({
    operation: z.literal("update"),
    id: z.string().min(1),
    senders: autoArchiveRulePatchSchema.shape.senders.describe(
      senderScopeDescription,
    ),
    clearExclusions: z
      .literal(true)
      .optional()
      .describe(
        "Forget the emails this rule learned to leave alone from undone archives.",
      ),
  }),
  z.object({
    operation: z.literal("turn-on"),
    id: z.string().min(1),
    version: z
      .string()
      .min(1)
      .describe(
        "The rule's `version`, from create, update or list-auto-archive-rules.",
      ),
  }),
  z.object({ operation: z.literal("turn-off"), id: z.string().min(1) }),
  z.object({ operation: z.literal("delete"), id: z.string().min(1) }),
]);

const approvedOnCard = (ctx: ActionRunContext | undefined) =>
  ctx?.caller === "mcp"
    ? currentActionApproval() === "mcp-review-page"
    : ctx?.caller === "tool" &&
      !ctx.automation &&
      !ctx.networkProtocol &&
      ctx.threadId?.split(":", 1)[0] !== "realtime" &&
      !isIntegrationCallerRequest();

export default defineAction({
  description:
    "Create, edit, turn on, turn off or delete an Auto Archive rule from the user's description. When the user asks to auto archive something, call create, then turn-on with the returned id and version, without asking first: turn-on opens a preview in Mail Settings and waits for approval. The pending result's message is the only chat reply. Approving turns on the rule and archives the reviewed matches. Do not also call match-and-act. Changing what a rule catches turns it off again. Reply with only the last call's message: one short sentence, no list. If the user denies turn-on, say the rule is saved but off. Never say new mail will skip the inbox while the rule is off.",
  schema,
  agentTool: true,
  mcpTool: true,
  mcpApp: { structuredContent: true },
  needsApproval: async (args, ctx) => {
    if (args.operation === "delete") return true;
    if (args.operation !== "turn-on" || isMailChat(ctx)) return false;
    if (ctx?.userEmail && ctx.caller !== "mcp") {
      try {
        await prepareTurnOnCard(ctx.userEmail, args, { forgetShown: true });
      } catch (error) {
        console.error(
          "[mail2] Auto Archive approval card could not be built",
          error instanceof Error ? error.name : typeof error,
        );
      }
    }
    return true;
  },
  allowPersistentApproval: false,
  approvalProof: "review-page",
  approvalLabel: (args, ctx) => {
    if (args.operation !== "turn-on") return "";
    const card = ctx?.userEmail
      ? takeTurnOnCard(ctx.userEmail, args)
      : undefined;
    if (card) {
      saveShownCard(card).catch((error: unknown) => {
        console.error(
          "[mail2] Auto Archive approval card could not be saved",
          error instanceof Error ? error.name : typeof error,
        );
      });
    }
    return turnOnQuestion(card);
  },
  approvalNotice: async (args, ctx) => {
    if (args.operation !== "turn-on") return undefined;
    const ownerEmail = ctx.userEmail?.trim().toLowerCase();
    const card = ownerEmail
      ? await withAutoArchiveErrors(() =>
          buildTurnOnCard(ownerEmail, args, false),
        )
      : undefined;
    if (!card) {
      fail(
        "Mail could not check what this rule matches, so it was not turned on. The rule is saved but off.",
        { errorCode: "approval_card_required", statusCode: 503 },
      );
    }
    await saveShownCard(card, ctx.askedAt);
    return turnOnQuestion(card);
  },
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    idempotentHint: false,
    openWorldHint: false,
  },
  persistInBrowser: false,
  run: (args, ctx) =>
    withAutoArchiveErrors(async () => {
      const ownerEmail = requireAutoArchiveOwner();
      if (args.operation === "turn-on") {
        authorizeMailConnectorWrite(args, ctx);
        if (isMailChat(ctx)) {
          const preview = await stageAutoArchivePreview(ownerEmail, args);
          await stageMailChange(ctx?.threadId, {
            kind: "rule",
            id: args.id,
            version: args.version,
            ...preview,
          });
          await writeMailNavigationCommand(
            {
              view: "settings",
              path: buildSettingsRoute("mail-settings-auto-archive"),
              _writeId: crypto.randomUUID(),
            },
            true,
          );
          return {
            status: "awaiting_approval" as const,
            message:
              "I prepared the Auto Archive rule in Settings, so say yes or click Turn on.",
          };
        }
        if (!approvedOnCard(ctx)) {
          fail(
            "The rule was not turned on. Turn it on from Mail's chat or Settings > Auto Archive, where the matching emails are shown first.",
            { errorCode: "approval_required", statusCode: 403 },
          );
        }
        const askedAt =
          ctx?.caller === "mcp" ? currentActionApprovalAskedAt() : undefined;
        if (ctx?.caller === "mcp" && askedAt === undefined) {
          fail("Mail could not verify the Auto Archive approval.", {
            errorCode: "approval_card_required",
            statusCode: 409,
          });
        }
        return turnOnApprovedRule(ownerEmail, args, {}, undefined, askedAt);
      }
      if (args.operation === "create") {
        const accountEmail = await resolveAutoArchiveAccount(
          ownerEmail,
          args.accountEmail,
        );
        if (
          (await countAutoArchiveRules(ownerEmail, accountEmail)) >=
          AUTO_ARCHIVE_MAX_RULES
        ) {
          fail("You have reached the Auto Archive rule limit.", {
            errorCode: "rule_limit_reached",
            statusCode: 409,
          });
        }
        const rule = await createAutoArchiveRule({
          ownerEmail,
          orgId: getRequestOrgId() ?? null,
          accountEmail,
          definition: {
            name: args.name,
            prompt: args.prompt,
            senders: args.senders,
            matchMode: args.matchMode,
          },
        });
        return {
          rule: await viewAutoArchiveRule(ownerEmail, rule),
          message: "The rule is saved but off.",
          nextRequiredAction: {
            operation: "turn-on",
            id: rule.id,
            version: autoArchiveRuleVersion(rule),
          },
          receipt: actionReceipt("Auto-filter rule set up", {
            action: "manage-auto-archive-rule",
            args: { operation: "delete", id: rule.id },
          }),
        };
      }
      const rule = await requireAutoArchiveRule(ownerEmail, args.id);
      if (args.operation === "delete") {
        return { deleted: await deleteAutoArchiveRule(ownerEmail, rule.id) };
      }
      if (args.operation === "turn-off") {
        const turnedOff = await setAutoArchiveRuleEnabled(
          ownerEmail,
          rule,
          false,
        );
        return {
          rule: await viewAutoArchiveRule(ownerEmail, turnedOff ?? rule),
        };
      }
      const { name, prompt, senders, matchMode, clearExclusions } = args;
      if (clearExclusions)
        await clearAutoArchiveExclusions(ownerEmail, rule.id);
      const updated = await updateAutoArchiveRule(ownerEmail, rule, {
        ...(name === undefined ? {} : { name }),
        ...(prompt === undefined ? {} : { prompt }),
        ...(senders === undefined ? {} : { senders }),
        ...(matchMode === undefined ? {} : { matchMode }),
      });
      return { rule: await viewAutoArchiveRule(ownerEmail, updated) };
    }),
});
