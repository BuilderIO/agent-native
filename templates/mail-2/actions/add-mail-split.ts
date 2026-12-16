import { defineAction, fail } from "@agent-native/core/action";
import { writeNavigationCommand } from "@agent-native/core/command-navigation";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { authorizeMailConnectorWrite } from "../server/lib/mail-connector-write.js";
import { mailReversibleWriteClearsReview } from "../server/lib/mail-no-approvals.js";
import {
  addMailSplit,
  failFromMailSplitError,
} from "../server/lib/mail-split-mutations.js";
import { mailSplitAccountEmailSchema } from "../server/lib/mail-split-settings.js";
import type { MailSplitConfiguration } from "../shared/mail-local-types.js";

export const AddMailSplitInputSchema = z
  .object({
    accountEmail: mailSplitAccountEmailSchema
      .optional()
      .describe(
        "Connected Gmail account to add the split to. Omit to use the account last used in Mail.",
      ),
    name: z.string().trim().min(1).max(100).describe("Tab name for the split."),
    aiPrompt: z
      .string()
      .trim()
      .min(1)
      .max(500)
      .optional()
      .describe(
        "Plain-language filter judged per thread by Mail AI; never approximate it with sender or [bot] text matching.",
      ),
    query: z
      .string()
      .max(7800)
      .optional()
      .describe("Optional Mail search query for the split."),
    labelIds: z
      .array(z.string().trim().min(1).max(256))
      .max(100)
      .optional()
      .describe("Optional Gmail label ids the split includes."),
  })
  .strict();

export default defineAction({
  description:
    "Add one custom Mail split (filter tab), or update the aiPrompt/query of the custom split that already has that name, in one call. Use this instead of rebuilding the whole configuration with update-mail-split-config: it reads the current settings, adds the split before Other, and saves with the current revision itself. For a semantic rule (people vs bots, importance, topic) pass aiPrompt in plain language and put any cheap prefilter (for example from:notifications@github.com) in query. A signed-in MCP connector with write access can save the split without an open Mail tab. Returns the updated configuration and the split id, externalId and name.",
  schema: AddMailSplitInputSchema,
  authorize: authorizeMailConnectorWrite,
  needsApproval: mailReversibleWriteClearsReview,
  http: { method: "POST" },
  agentTool: true,
  mcpTool: true,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
  run: async (
    input,
    ctx,
  ): Promise<
    MailSplitConfiguration & {
      split: { id: string; externalId: string; name: string };
      navigation: {
        status: "requested" | "no-tab" | "kept" | "unavailable";
        path: string;
        writeId?: string;
        tabId?: string | null;
        reason?: string;
      };
    }
  > => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to update Mail split settings.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    try {
      const result = await addMailSplit({
        ownerEmail,
        accountEmail: input.accountEmail,
        fields: input,
      });
      const split =
        result.settings.splits.find((item) => item.id === result.split.id) ??
        result.settings.splits.find(
          (item) =>
            item.type === "custom" &&
            item.name.toLowerCase() === result.split.name.toLowerCase(),
        );
      if (!split)
        fail("Saved split was not returned in the configuration.", {
          errorCode: "mail_split_save_inconsistent",
          statusCode: 500,
        });
      const path = `/home?${new URLSearchParams({ destination: "mail", split: split.externalId })}`;
      try {
        const command = await writeNavigationCommand(
          { view: "mail", splitId: split.externalId, path },
          { ctx, intent: "open", isNavigateAction: true },
        );
        if (!command.navigated) {
          return {
            ...result,
            navigation: {
              status: command.reason === "no-tab" ? "no-tab" : "kept",
              path,
              tabId: command.tabId,
              ...(command.reason ? { reason: command.reason } : {}),
            },
          };
        }
        if (!command.writeId || !command.tabId)
          return { ...result, navigation: { status: "unavailable", path } };
        return {
          ...result,
          navigation: {
            status: "requested",
            path,
            tabId: command.tabId,
            writeId: command.writeId,
          },
        };
      } catch {
        return { ...result, navigation: { status: "unavailable", path } };
      }
    } catch (error) {
      return failFromMailSplitError(error);
    }
  },
});
