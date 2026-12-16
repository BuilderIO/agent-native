import { z } from "zod";

// The Inbox Zero record is account-scoped user state. The durable copy lives in
// the user's server settings, keyed per account, and is read and written only
// through the `get-mail-inbox-progress` / `update-mail-inbox-progress` actions
// so the UI and the agent share one surface.
export const mailInboxProgressSettingsKey = (accountEmail: string) =>
  `mail-2.inbox-progress:${accountEmail.trim().toLowerCase()}`;

export const mailInboxProgressInputSchema = z
  .object({
    accountEmail: z
      .string()
      .trim()
      .min(1)
      .transform((value) => value.toLowerCase()),
  })
  .strict();
