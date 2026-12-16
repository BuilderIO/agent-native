import { z } from "zod";

export const mailSummarySelectionSchema = z
  .object({
    threadId: z.string().min(1).max(256),
    accountEmail: z.string().email(),
    connectionId: z.string().min(1).max(256),
    nonce: z.string().uuid(),
  })
  .strict();

export const mailSummaryActionScopeSchema = z
  .object({
    kind: z.literal("mail-thread-summary"),
    requestId: z.string().uuid(),
  })
  .strict();

export type MailSummarySelection = z.infer<typeof mailSummarySelectionSchema>;
export type MailSummaryActionScope = z.infer<
  typeof mailSummaryActionScopeSchema
>;
