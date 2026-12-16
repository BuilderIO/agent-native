import { z } from "zod";

export const draftDeferredReminderSchema = z
  .object({
    scheduledAt: z.string().datetime({ offset: true }),
    condition: z.enum(["if-no-reply", "regardless"]),
  })
  .strict();

export const draftDeferredSchema = z
  .object({
    reminder: draftDeferredReminderSchema.nullable(),
    sendLaterAt: z.string().datetime({ offset: true }).nullable(),
  })
  .strict();

export const draftDeferredInputSchema = z
  .object({
    accountEmail: z.string().email(),
    draftId: z.string().trim().min(1).max(512),
  })
  .strict();

export const draftDeferredUpdateSchema = draftDeferredInputSchema
  .extend({
    reminder: draftDeferredReminderSchema.nullable(),
    sendLaterAt: z.string().datetime({ offset: true }).nullable(),
  })
  .strict();

export type MailDraftDeferred = z.infer<typeof draftDeferredSchema>;

export const mailDraftDeferredKey = (accountEmail: string) =>
  `mail-draft-deferred:${accountEmail.trim().toLowerCase()}`;
