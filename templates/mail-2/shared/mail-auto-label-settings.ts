import { z } from "zod";

export const mailAutoLabelAccountEmailSchema = z
  .string()
  .trim()
  .email()
  .transform((email) => email.toLowerCase());

export const mailAutoLabelEntrySchema = z
  .object({
    id: z
      .string()
      .trim()
      .regex(/^[a-z0-9_]+$/i)
      .max(128)
      .optional(),
    name: z.string().trim().min(1).max(100),
    providerId: z.string().trim().min(1).max(512).nullable(),
  })
  .strict();

export const mailAutoLabelConfigSchema = z
  .object({
    canDisplayAutoLabels: z.boolean(),
    canUseAutoLabels: z.boolean(),
    labels: z.array(mailAutoLabelEntrySchema).max(100),
  })
  .strict()
  .superRefine((config, context) => {
    const names = new Set<string>();
    const ids = new Set<string>();
    for (const [index, label] of config.labels.entries()) {
      const key = label.name.toLowerCase();
      if (names.has(key)) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Auto Label names must be unique within an account.",
          path: ["labels", index, "name"],
          params: { reason: "duplicate_name" },
        });
      }
      names.add(key);
      if (label.id && ids.has(label.id)) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Auto Label IDs must be unique within an account.",
          path: ["labels", index, "id"],
        });
      }
      if (label.id) ids.add(label.id);
    }
  });

export const mailAutoLabelSettingsInputSchema = z
  .object({
    accountEmail: mailAutoLabelAccountEmailSchema.describe(
      "Connected Gmail account whose Auto Label settings to read or update.",
    ),
  })
  .strict();

export const mailAutoLabelSettingsUpdateSchema = z
  .object({
    accountEmail: mailAutoLabelAccountEmailSchema.describe(
      "Connected Gmail account whose Auto Label settings to update.",
    ),
    config: mailAutoLabelConfigSchema.describe(
      "Explicit display and use capabilities plus Auto Label names and providerId mappings for this account.",
    ),
  })
  .strict();

export type MailAutoLabelEntry = z.infer<typeof mailAutoLabelEntrySchema>;
export type MailAutoLabelConfig = z.infer<typeof mailAutoLabelConfigSchema>;
export type MailAutoLabelSettings = MailAutoLabelConfig & {
  accountEmail: string;
};

export const DEFAULT_MAIL_AUTO_LABEL_CONFIG: MailAutoLabelConfig = {
  canDisplayAutoLabels: false,
  canUseAutoLabels: false,
  labels: [],
};

export function normalizeMailAutoLabelAccountEmail(accountEmail: string) {
  return mailAutoLabelAccountEmailSchema.parse(accountEmail);
}

export function isConnectedMailAutoLabelAccount(
  accounts: readonly { accountId?: string | null; status: string }[],
  accountEmail: string,
) {
  const target = normalizeMailAutoLabelAccountEmail(accountEmail);
  return accounts.some(
    (account) =>
      account.status === "connected" &&
      account.accountId?.trim().toLowerCase() === target,
  );
}

export function mailAutoLabelSettingsKey(accountEmail: string) {
  return `mail-2.auto-label-settings.v1:${normalizeMailAutoLabelAccountEmail(accountEmail)}`;
}

export function resolveAutoLabelProviderLabel<TLabel extends { id: string }>(
  entry: Pick<MailAutoLabelEntry, "providerId">,
  providerLabels: readonly TLabel[],
): TLabel | undefined {
  return entry.providerId
    ? providerLabels.find((label) => label.id === entry.providerId)
    : undefined;
}
