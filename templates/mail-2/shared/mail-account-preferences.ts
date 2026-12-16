import { z } from "zod";

// The account switcher renders which connected account is listed where
// truth is the user's server setting so the agent can read and set it through
// the same action surface the UI uses.
export type MailAccountPreferences = {
  accountOrder: string[];
  accountColors: Record<string, string>;
};

export const DEFAULT_MAIL_ACCOUNT_PREFERENCES: MailAccountPreferences = {
  accountOrder: [],
  accountColors: {},
};

const MAX_ACCOUNT_PREFERENCES_ENTRIES = 100;

const mailAccountEmailSchema = z
  .string()
  .trim()
  .email()
  .max(320)
  .transform((email) => email.toLowerCase());

const mailAccountColorSchema = z.string().regex(/^#[0-9a-f]{6}$/i);

const mailAccountOrderSchema = z
  .array(mailAccountEmailSchema)
  .max(MAX_ACCOUNT_PREFERENCES_ENTRIES)
  .transform((emails) => [...new Set(emails)]);

const mailAccountColorsSchema = z
  .record(mailAccountEmailSchema, mailAccountColorSchema)
  .refine(
    (colors) => Object.keys(colors).length <= MAX_ACCOUNT_PREFERENCES_ENTRIES,
    { message: "Too many account color entries." },
  );

export const mailAccountPreferencesSchema = z
  .object({
    accountOrder: mailAccountOrderSchema,
    accountColors: mailAccountColorsSchema,
  })
  .strict();

export const mailAccountPreferencesUpdateSchema = z
  .object({
    accountOrder: mailAccountOrderSchema.optional(),
    accountColors: mailAccountColorsSchema.optional(),
  })
  .strict();
