import { z } from "zod";

import { mailPriorityStatusSchema } from "./mail-priority.js";

export const MAIL_IMPORTANCE_BATCH_SIZE = 50;

export const mailImportanceInputSchema = z.object({
  accountEmail: z.string().trim().toLowerCase().email(),
  threadIds: z
    .array(z.string().min(1).max(256))
    .min(1)
    .max(MAIL_IMPORTANCE_BATCH_SIZE),
});

export const mailImportanceOutputSchema = z.object({
  status: mailPriorityStatusSchema,
  accountEmail: z.string().email(),
  scores: z.array(
    z.object({
      emailId: z.string(),
      accountEmail: z.string().email(),
      score: z.number().min(0).max(1),
      priority: z.enum(["high", "medium", "low", "noise"]).optional(),
      priorityReason: z.string().optional(),
      important: z.boolean().optional(),
    }),
  ),
  failures: z.array(
    z.object({
      emailId: z.string(),
      reason: z.enum([
        "thread_unavailable",
        "invalid_response",
        "refusal",
        "sorting_pending",
        "not_configured",
        "failed",
      ]),
    }),
  ),
  eligibleCount: z.number().int().nonnegative(),
  evaluatedCount: z.number().int().nonnegative(),
  failedCount: z.number().int().nonnegative(),
  limit: z.literal(MAIL_IMPORTANCE_BATCH_SIZE),
  model: z
    .object({ provider: z.enum(["openai", "jev"]), model: z.string() })
    .nullable(),
});

export type MailImportanceOutput = z.infer<typeof mailImportanceOutputSchema>;
