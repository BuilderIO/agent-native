import { z } from "zod";

export const mailSummaryPreferencesSchema = z
  .object({ enabled: z.boolean(), educationDismissed: z.boolean() })
  .strict();

export type MailSummaryPreferences = z.infer<
  typeof mailSummaryPreferencesSchema
>;

export const mailSummaryPreferencesInputSchema = z
  .object({ accountEmail: z.string().trim().max(320).email() })
  .strict();
