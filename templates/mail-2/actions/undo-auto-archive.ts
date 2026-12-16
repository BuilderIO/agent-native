import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import {
  requireAutoArchiveOwner,
  resolveAutoArchiveAccount,
  withAutoArchiveErrors,
} from "../server/lib/mail-auto-archive-actions.js";
import { undoAutoArchive } from "../server/lib/mail-auto-archive-engine.js";
import {
  getAutoArchiveRule,
  setAutoArchiveRuleEnabled,
} from "../server/lib/mail-auto-archive-store.js";
import { authorizeMailConnectorWrite } from "../server/lib/mail-connector-write.js";
import { MAX_GMAIL_THREADS_PER_OPERATION } from "../shared/gmail-outbox.js";
import { autoArchiveAccountInputSchema } from "../shared/mail-auto-archive.js";

const ids = z
  .array(z.string().min(1))
  .min(1)
  .max(MAX_GMAIL_THREADS_PER_OPERATION);

export default defineAction({
  description:
    "Move threads an Auto Archive rule archived back to the inbox. Pass logIds from list-auto-archive-log, or threadIds from the Auto Archived folder. When the user says an email should not have been archived, set exclude (and feedback with their reason, word for word): the rule then keeps mail like it, and stays on.",
  schema: z
    .object({
      logIds: ids.optional(),
      threadIds: ids.optional(),
      accountEmail: autoArchiveAccountInputSchema.shape.accountEmail,
      exclude: z
        .boolean()
        .optional()
        .describe(
          "True when archiving these was a mistake. Leave out for a plain undo.",
        ),
      feedback: z
        .string()
        .trim()
        .min(1)
        .max(300)
        .optional()
        .describe("Why these should stay in the inbox. Implies exclude."),
      turnOffRuleId: z
        .string()
        .min(1)
        .optional()
        .describe(
          "Also turn this rule off, to undo turning it on. Leave out to keep it on.",
        ),
    })
    .refine(
      ({ logIds, threadIds }) => Boolean(logIds) !== Boolean(threadIds),
      "Pass either logIds or threadIds.",
    ),
  http: { method: "POST" },
  authorize: authorizeMailConnectorWrite,
  agentTool: true,
  mcpTool: true,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: false,
    openWorldHint: false,
  },
  persistInBrowser: false,
  run: ({
    logIds,
    threadIds,
    accountEmail,
    exclude,
    feedback,
    turnOffRuleId,
  }) =>
    withAutoArchiveErrors(async () => {
      const ownerEmail = requireAutoArchiveOwner();
      const rule =
        turnOffRuleId && (await getAutoArchiveRule(ownerEmail, turnOffRuleId));
      if (rule) await setAutoArchiveRuleEnabled(ownerEmail, rule, false);
      return undoAutoArchive(
        ownerEmail,
        logIds ?? {
          accountEmail: await resolveAutoArchiveAccount(
            ownerEmail,
            accountEmail,
          ),
          threadIds: threadIds ?? [],
        },
        {
          exclude: exclude === true || feedback !== undefined,
          ...(feedback ? { feedback } : {}),
        },
      );
    }),
});
