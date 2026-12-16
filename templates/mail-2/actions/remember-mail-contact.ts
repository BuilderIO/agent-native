import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { mailReversibleWriteClearsReview } from "../server/lib/mail-no-approvals.js";
import {
  forgetContact,
  rememberContact,
  rememberedContactSchema,
} from "../server/lib/mail-remembered-contacts.js";

const labelField = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .describe(
    'How the user refers to this person, such as "wife", "my accountant" or "Mom".',
  );

const InputSchema = z.discriminatedUnion("operation", [
  z
    .object({
      operation: z.literal("remember"),
      email: z.string().trim().email(),
      name: z.string().trim().min(1).max(200).optional(),
      label: labelField.optional(),
    })
    .strict(),
  z
    .object({
      operation: z.literal("forget"),
      email: z.string().trim().email().optional(),
      label: labelField.optional(),
    })
    .strict(),
]);

const ResultSchema = z
  .object({
    operation: z.enum(["remember", "forget"]),
    contact: rememberedContactSchema.optional(),
    forgotten: z.boolean().optional(),
  })
  .strict();

export default defineAction({
  description:
    'Agent-only (no settings screen yet). Remember a person\'s email address for the signed-in user across all future chats, with a relationship label ("wife", "my accountant", "Mom") and/or their name. Call it whenever the user gives an address and asks you to remember it, or tells you who someone is ("my wife is dana@example.com"). Remembering an existing address updates it; a label points at one address, so a new address for "wife" replaces the old one. operation "forget" with email removes that person (or only the given label), with only label removes that label. search-mail-contacts returns remembered people first.',
  schema: InputSchema,
  outputSchema: ResultSchema,
  http: { method: "POST" },
  userTurn: "direct",
  needsApproval: mailReversibleWriteClearsReview,
  agentTool: true,
  mcpTool: "search",
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
  persistInBrowser: false,
  run: async (input) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to remember contacts.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    try {
      if (input.operation === "remember") {
        if (!input.name && !input.label) {
          fail("Give a name or a label to remember this address by.", {
            errorCode: "remembered-contact-needs-label",
            statusCode: 400,
          });
        }
        const contact = await rememberContact(ownerEmail, {
          email: input.email,
          ...(input.name ? { name: input.name } : {}),
          ...(input.label ? { label: input.label } : {}),
        });
        return { operation: "remember" as const, contact };
      }
      if (!input.email && !input.label) {
        fail("Give the email or the label to forget.", {
          errorCode: "remembered-contact-needs-target",
          statusCode: 400,
        });
      }
      const { forgotten } = await forgetContact(ownerEmail, {
        ...(input.email ? { email: input.email } : {}),
        ...(input.label ? { label: input.label } : {}),
      });
      return { operation: "forget" as const, forgotten };
    } catch (error) {
      if (error && typeof error === "object" && "errorCode" in error)
        throw error;
      fail(
        error instanceof Error ? error.message : "Could not save the contact.",
        { errorCode: "remembered-contact-failed", statusCode: 400 },
      );
    }
  },
});
