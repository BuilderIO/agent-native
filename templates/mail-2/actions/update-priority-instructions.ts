import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";

import { getDb } from "../server/db/index.js";
import { mailInboxThreads } from "../server/db/schema.js";
import { saveMailPreferences } from "../server/lib/mail-preferences.js";
import {
  priorityPromptHash,
  stampInboxPriorities,
} from "../server/lib/mail-priority-stamp.js";
import { ensureMail2Database } from "../server/lib/mail2-database.js";
import { PRIORITY_INSTRUCTIONS_MAX_LENGTH } from "../shared/priority-instructions.js";

export default defineAction({
  description:
    "Replace or append to the signed-in user's personal Mail priority instructions. Use this when the user says what mail should rank higher or lower; updates invalidate cached Inbox scores and start re-scoring.",
  schema: z
    .object({
      instructions: z
        .string()
        .trim()
        .max(PRIORITY_INSTRUCTIONS_MAX_LENGTH)
        .describe("The full replacement text or additional priority guidance"),
      mode: z
        .enum(["replace", "append"])
        .default("replace")
        .describe(
          "Replace all guidance or append this text to the existing guidance",
        ),
    })
    .strict(),
  outputSchema: z.object({ priorityInstructions: z.string() }).strict(),
  agentTool: true,
  mcpTool: true,
  retrySafe: true,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  run: async ({ instructions, mode }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to update Mail priority instructions.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    const priorityInstructions = await saveInstructions(
      ownerEmail,
      instructions,
      mode,
    );
    await invalidateAndRestamp(ownerEmail, priorityInstructions);
    return { priorityInstructions };
  },
});

export async function saveInstructions(
  ownerEmail: string,
  instructions: string,
  mode: "replace" | "append",
) {
  const owner = ownerEmail.trim().toLowerCase();
  const preferences = await saveMailPreferences(owner, (currentPreferences) => {
    const current =
      typeof currentPreferences.priorityInstructions === "string"
        ? currentPreferences.priorityInstructions.trim()
        : "";
    const priorityInstructions =
      mode === "append"
        ? [current, instructions].filter(Boolean).join("\n")
        : instructions;
    if (priorityInstructions.length > PRIORITY_INSTRUCTIONS_MAX_LENGTH) {
      fail("Mail priority instructions exceed the character limit.", {
        errorCode: "priority_instructions_too_long",
        statusCode: 400,
      });
    }
    return { priorityInstructions };
  });
  return z.string().parse(preferences.priorityInstructions);
}

async function invalidateAndRestamp(ownerEmail: string, instructions: string) {
  await ensureMail2Database();
  const owner = ownerEmail.trim().toLowerCase();
  await getDb()
    .update(mailInboxThreads)
    .set({
      priority: null,
      priorityScore: null,
      priorityHistoryId: null,
      priorityPromptHash: priorityPromptHash(instructions),
      priorityReason: null,
    })
    .where(
      and(
        eq(mailInboxThreads.ownerEmail, owner),
        eq(mailInboxThreads.inInbox, true),
        sql`NOT (${mailInboxThreads.labelIds} @> '["TRASH"]'::jsonb OR ${mailInboxThreads.labelIds} @> '["SPAM"]'::jsonb)`,
      ),
    );
  const accounts = await getDb()
    .selectDistinct({ accountEmail: mailInboxThreads.accountEmail })
    .from(mailInboxThreads)
    .where(
      and(
        eq(mailInboxThreads.ownerEmail, owner),
        eq(mailInboxThreads.inInbox, true),
        sql`NOT (${mailInboxThreads.labelIds} @> '["TRASH"]'::jsonb OR ${mailInboxThreads.labelIds} @> '["SPAM"]'::jsonb)`,
      ),
    );
  for (const { accountEmail } of accounts) {
    await stampInboxPriorities(owner, accountEmail);
  }
}
