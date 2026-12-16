import { createHash } from "node:crypto";

import { z } from "zod";

import type { MailFilterProposal } from "./mail-filter-proposal.js";

export const MailFilterSuggestionSchema = z
  .object({
    id: z.string().min(1).max(128),
    kind: z.literal("filter"),
    trigger: z.literal("ai-narrowing"),
    label: z.string().min(1).max(96),
    rationale: z.string().min(1).max(280),
    appId: z.literal("mail-2"),
    execution: z
      .object({
        type: z.literal("action"),
        action: z.literal("add-mail-split"),
        params: z
          .object({
            accountEmail: z.string().email(),
            name: z.string().min(1).max(100),
            query: z.string().max(7800),
            aiPrompt: z.string().min(1).max(500),
          })
          .strict(),
      })
      .strict(),
  })
  .strict();

export function buildMailFilterSuggestion(
  proposal: MailFilterProposal,
  accountEmail: string,
): z.infer<typeof MailFilterSuggestionSchema> {
  const { name, query, aiPrompt } = proposal.split;
  const params = { accountEmail, name, query, aiPrompt };
  const id = `mail-filter-${createHash("sha256").update(JSON.stringify(params)).digest("hex")}`;
  return MailFilterSuggestionSchema.parse({
    id,
    kind: "filter",
    trigger: "ai-narrowing",
    label: proposal.label,
    rationale: proposal.split.aiPrompt.toLowerCase().includes("real person")
      ? "Save a Mail split for messages written by people, using this sender scope and the proposed AI filter."
      : "Save a Mail split for automated messages from this sender, using this sender scope and the proposed AI filter.",
    appId: "mail-2",
    execution: { type: "action", action: "add-mail-split", params },
  });
}
