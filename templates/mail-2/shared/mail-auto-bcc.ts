import { z } from "zod";

import { angleBracketAddress } from "./angle-address.js";
import { mailAutoLabelAccountEmailSchema } from "./mail-auto-label-settings.js";

export const mailAutoBccAccountEmailSchema = mailAutoLabelAccountEmailSchema;

export const mailAutoBccInputSchema = z
  .object({
    accountEmail: mailAutoBccAccountEmailSchema.describe(
      "Connected Gmail account whose Auto Bcc settings to read or update.",
    ),
  })
  .strict();

export const mailAutoBccConfigSchema = z
  .object({
    autoBccAddresses: z.array(z.string().trim().min(1).max(320)).max(200),
    autoBccExclusions: z
      .array(
        z
          .string()
          .trim()
          .min(1)
          .max(320)
          .transform((value) => value.toLowerCase().replace(/^\*?@/, "")),
      )
      .max(200),
  })
  .strict();

export const mailAutoBccConfigPatchSchema = mailAutoBccConfigSchema.partial();

export const mailAutoBccUpdateSchema = z
  .object({
    accountEmail: mailAutoBccAccountEmailSchema.describe(
      "Connected Gmail account whose Auto Bcc settings to update.",
    ),
    config: mailAutoBccConfigPatchSchema.describe(
      "The Auto Bcc lists to change; a list left out keeps its stored value.",
    ),
  })
  .strict();

export const mailAutoBccSettingsSchema = z
  .object({
    accountEmail: z.string(),
    autoBccAddresses: z.array(z.string()),
    autoBccExclusions: z.array(z.string()),
  })
  .strict();

export type MailAutoBccConfig = z.infer<typeof mailAutoBccConfigSchema>;
export type MailAutoBccConfigPatch = z.infer<
  typeof mailAutoBccConfigPatchSchema
>;
export type MailAutoBccSettings = MailAutoBccConfig & {
  accountEmail: string;
};

export const DEFAULT_MAIL_AUTO_BCC_CONFIG: MailAutoBccConfig = {
  autoBccAddresses: [],
  autoBccExclusions: [],
};

export function normalizeMailAutoBccAccountEmail(accountEmail: string) {
  return accountEmail.trim().toLowerCase();
}

export function mailAutoBccSettingsKey(accountEmail: string) {
  return `mail-2.auto-bcc-settings.v1:${normalizeMailAutoBccAccountEmail(accountEmail)}`;
}

export function autoBccEmail(value: string) {
  const trimmed = value.trim();
  return (angleBracketAddress(trimmed) ?? trimmed).trim();
}

export function applyAutoBcc(
  recipients: { to: string[]; cc: string[]; bcc: string[] },
  addresses: readonly string[],
  exclusions: readonly string[],
  managed: ReadonlySet<string>,
): string[] {
  if (!addresses.length) return recipients.bcc;
  const normalize = (value: string) => autoBccEmail(value).toLowerCase();
  const auto = addresses.map(autoBccEmail).filter(Boolean);
  const autoSet = new Set(auto.map(normalize));
  const all = [...recipients.to, ...recipients.cc, ...recipients.bcc].map(
    normalize,
  );
  const other = all.filter((email) => !autoSet.has(email));
  const excluded = exclusions.map(normalize);
  if (
    other.length &&
    other.every((email) =>
      excluded.some((value) => email === value || email.endsWith(`@${value}`)),
    )
  ) {
    return recipients.bcc.filter(
      (email) =>
        !autoSet.has(normalize(email)) || managed.has(normalize(email)),
    );
  }
  const result = [...recipients.bcc];
  const seen = new Set(all);
  for (const email of auto) {
    const key = normalize(email);
    if (!seen.has(key) && !managed.has(key)) {
      result.push(email);
      seen.add(key);
    }
  }
  return result;
}

export function withoutAutomaticBcc(
  recipients: readonly string[],
  automatic: readonly string[],
): string[] {
  const configured = new Set(
    automatic.map((value) => autoBccEmail(value).toLowerCase()),
  );
  return recipients.filter(
    (value) => !configured.has(autoBccEmail(value).toLowerCase()),
  );
}
