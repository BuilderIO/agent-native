import { createHash } from "node:crypto";

import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { GmailReadError } from "../server/lib/gmail-connection.js";
import { resolveDefaultMailAccount } from "../server/lib/mail-default-account.js";
import {
  mailDemoChangeSchema,
  planDemoSplitRemoval,
  removeIdentifiedDemoSplits,
  type MailDemoChange,
} from "../server/lib/mail-demo-reset.js";
import {
  mailSplitAccountEmailSchema,
  MailSplitSettingsConflictError,
  MailSplitSettingsInvalidError,
  readMailSplitSettings,
} from "../server/lib/mail-split-settings.js";

export const ResetMailDemoInputSchema = z
  .object({
    accountEmail: mailSplitAccountEmailSchema
      .optional()
      .describe(
        "Connected account; defaults to the account last used in Mail.",
      ),
    dryRun: z
      .boolean()
      .default(true)
      .describe("Defaults to true; preview without making changes."),
    draftIds: z
      .array(z.string().min(1).max(200))
      .max(50)
      .default([])
      .describe(
        "Exact draft IDs explicitly identified by the mailbox owner as demo drafts. Draft removal is currently unavailable.",
      ),
    splitIds: z
      .array(z.string().min(1).max(128))
      .max(20)
      .default([])
      .describe(
        "Exact custom split IDs explicitly identified by the owner as demo-created. Names are not proof of provenance.",
      ),
    expectedSplitPreview: z
      .string()
      .regex(/^[0-9a-f]{64}$/)
      .optional()
      .describe(
        "Preview token returned for these exact split IDs and account; required when applying.",
      ),
    expectedSplitRevision: z
      .number()
      .int()
      .nonnegative()
      .optional()
      .describe(
        "Revision returned by the dry run; required when applying split removal.",
      ),
  })
  .strict();

function failFromResetReadError(error: unknown): never {
  if (
    error instanceof GmailReadError ||
    error instanceof MailSplitSettingsInvalidError
  ) {
    fail(error.message, {
      errorCode: error.errorCode,
      statusCode: error.statusCode,
      ...(error instanceof GmailReadError && error.details
        ? { details: error.details }
        : {}),
    });
  }
  throw error;
}

export default defineAction({
  description:
    "Preview or remove only custom split IDs explicitly identified by the mailbox owner as demo-created. Defaults to dry run; use the returned revision and preview token to apply. Draft removal is unavailable because a draft can change before deletion. Never infer demo items from names, content, recipients, or age. Never sends.",
  schema: ResetMailDemoInputSchema,
  outputSchema: z.object({
    accountEmail: z.string(),
    dryRun: z.boolean(),
    alreadyReset: z.boolean(),
    draftsScanned: z.number().int().nonnegative(),
    splitRevision: z.number().int().nonnegative().optional(),
    splitPreview: z.string().optional(),
    changes: z.array(mailDemoChangeSchema),
    summary: z.string(),
  }),
  userTurn: "direct",
  needsApproval: ({ dryRun, splitIds }) => !dryRun && splitIds.length > 0,
  allowPersistentApproval: false,
  http: { method: "POST" },
  agentTool: true,
  mcpTool: "search",
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    idempotentHint: true,
    openWorldHint: true,
  },
  audit: { recordInputs: false },
  persistInBrowser: false,
  persistInChatHistory: false,
  run: async (input) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail)
      fail("Sign in to reset the Mail demo.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    const accountEmail =
      input.accountEmail ??
      (
        await resolveDefaultMailAccount(ownerEmail).catch(
          failFromResetReadError,
        )
      ).accountEmail;
    const changes: MailDemoChange[] = [...new Set(input.draftIds)].map(
      (id) => ({
        kind: "draft",
        id,
        title: "",
        outcome: "refused",
        detail:
          "Draft removal is unavailable: Gmail does not expose a verified conditional draft delete.",
      }),
    );
    const splitIds = [...new Set(input.splitIds)];
    let splitRevision: number | undefined;
    let splitPreview: string | undefined;
    if (splitIds.length) {
      const settings = await readMailSplitSettings(
        ownerEmail,
        accountEmail,
      ).catch(failFromResetReadError);
      splitRevision = settings.revision;
      const selected = planDemoSplitRemoval(settings, splitIds);
      splitPreview = createHash("sha256")
        .update(
          JSON.stringify([
            ownerEmail,
            accountEmail,
            settings.revision,
            [...splitIds].sort(),
            [...selected].sort((a, b) =>
              a.externalId.localeCompare(b.externalId),
            ),
          ]),
        )
        .digest("hex");
      const selectedById = new Map(
        selected.map((split) => [split.externalId, split]),
      );
      for (const id of splitIds) {
        const split = selectedById.get(id);
        const exists = settings.splits.some((item) => item.externalId === id);
        changes.push({
          kind: "split",
          id,
          title: split?.name ?? "",
          outcome: split ? "would-delete" : exists ? "refused" : "already-gone",
          ...(exists && !split
            ? { detail: "Only custom splits can be removed." }
            : {}),
        });
      }
      if (!input.dryRun && selected.length) {
        if (
          input.expectedSplitRevision !== settings.revision ||
          input.expectedSplitPreview !== splitPreview
        ) {
          fail(
            "Split settings changed or the dry-run revision or preview token is missing or mismatched; preview again.",
            { errorCode: "mail_split_settings_stale", statusCode: 409 },
          );
        }
        try {
          await removeIdentifiedDemoSplits({
            ownerEmail,
            accountEmail,
            settings,
            splitIds: selected.map((split) => split.externalId),
          });
        } catch (error) {
          if (error instanceof MailSplitSettingsConflictError)
            fail(error.message, {
              errorCode: error.errorCode,
              statusCode: error.statusCode,
            });
          throw error;
        }
        splitRevision = settings.revision + 1;
        splitPreview = undefined;
        for (const change of changes)
          if (change.kind === "split" && change.outcome === "would-delete")
            change.outcome = "deleted";
      }
    }
    const count = changes.filter(
      (change) =>
        change.outcome === (input.dryRun ? "would-delete" : "deleted"),
    ).length;
    const refused = changes.filter(
      (change) => change.outcome === "refused",
    ).length;
    const summary =
      changes.length === 0
        ? "No demo items were identified."
        : `${input.dryRun ? "Would remove" : "Removed"} ${count} split(s).${refused ? ` ${refused} item(s) refused.` : ""}`;
    return {
      accountEmail,
      dryRun: input.dryRun,
      alreadyReset:
        changes.length > 0 &&
        changes.every((change) => change.outcome === "already-gone"),
      draftsScanned: 0,
      ...(splitRevision === undefined ? {} : { splitRevision }),
      ...(splitPreview === undefined ? {} : { splitPreview }),
      changes,
      summary,
    };
  },
});
