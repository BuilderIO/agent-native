import { z } from "zod";

export type MailIdentityAlias = {
  email: string;
  isPrimary: boolean;
  isDefault: boolean;
  treatAsAlias: boolean;
  active: boolean;
  signature?: string | undefined;
  verificationStatus?:
    | "verificationStatusUnspecified"
    | "accepted"
    | "pending"
    | undefined;
};

const MAX_ALIAS_SIGNATURE_CHARS = 100_000;

export const MailIdentityAliasSchema = z
  .object({
    email: z.string().email().max(320),
    isPrimary: z.boolean(),
    isDefault: z.boolean(),
    treatAsAlias: z.boolean(),
    active: z.boolean(),
    signature: z.string().max(MAX_ALIAS_SIGNATURE_CHARS).optional(),
    verificationStatus: z
      .enum(["verificationStatusUnspecified", "accepted", "pending"])
      .optional(),
  })
  .strict();

export class InvalidMailIdentityAliasesError extends Error {
  constructor() {
    super("Invalid mail identity aliases");
    this.name = "InvalidMailIdentityAliasesError";
  }
}

export function parseMailIdentityAliases(
  value: unknown,
  expectedAccount: string,
): readonly MailIdentityAlias[] | undefined {
  if (value === undefined) return undefined;

  const result = z
    .array(MailIdentityAliasSchema)
    .min(1)
    .max(1000)
    .safeParse(value);
  const account = expectedAccount.trim().toLowerCase();
  if (
    !result.success ||
    !z.string().email().max(320).safeParse(account).success
  ) {
    throw new InvalidMailIdentityAliasesError();
  }

  const aliases = result.data;
  const primary = aliases.filter((alias) => alias.isPrimary);
  const primaryAlias = primary[0];
  if (
    primary.length !== 1 ||
    primaryAlias === undefined ||
    primaryAlias.email.toLowerCase() !== account ||
    aliases.filter((alias) => alias.isDefault).length !== 1 ||
    new Set(aliases.map((alias) => alias.email.toLowerCase())).size !==
      aliases.length ||
    aliases.some(
      (alias) =>
        alias.active !==
        (alias.isPrimary ||
          alias.isDefault ||
          alias.verificationStatus === "accepted"),
    )
  ) {
    throw new InvalidMailIdentityAliasesError();
  }
  return aliases;
}

export function canonicalMailAddress(email: string): string {
  const at = email.indexOf("@");
  if (at < 0) return email.toLowerCase();
  return `${email.slice(0, at).replace(/\+.*/, "").replace(/\./g, "")}${email.slice(at)}`.toLowerCase();
}

export function findMailIdentityAlias(
  aliases: readonly MailIdentityAlias[],
  email: string,
): MailIdentityAlias | undefined {
  const exact = aliases.find((alias) => alias.email === email);
  if (exact) return exact;

  const canonical = canonicalMailAddress(email);
  let match: MailIdentityAlias | undefined;
  for (const alias of aliases) {
    if (canonicalMailAddress(alias.email) === canonical && !match?.isDefault) {
      match = alias;
    }
  }
  return match;
}

export function isMailIdentity(
  aliases: readonly MailIdentityAlias[],
  email: string,
): boolean {
  return findMailIdentityAlias(aliases, email)?.treatAsAlias === true;
}

export function isAccountMailIdentity(
  aliases: readonly MailIdentityAlias[] | undefined,
  accountEmail: string,
  email: string,
): boolean {
  if (aliases?.length) return isMailIdentity(aliases, email.trim());
  return (
    canonicalMailAddress(email.trim()) ===
    canonicalMailAddress(accountEmail.trim())
  );
}
