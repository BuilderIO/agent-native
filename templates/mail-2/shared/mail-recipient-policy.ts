export const MAIL_RECIPIENT_ALLOWLIST = [
  "alex@example.test",
  "sam@example.test",
] as const;

export type MailRecipient = (typeof MAIL_RECIPIENT_ALLOWLIST)[number];

export function isAllowedMailRecipient(value: string): boolean {
  return MAIL_RECIPIENT_ALLOWLIST.includes(
    value.trim().toLowerCase() as MailRecipient,
  );
}

export function areAllowedMailRecipients(values: string[]): boolean {
  return values.every(isAllowedMailRecipient);
}
