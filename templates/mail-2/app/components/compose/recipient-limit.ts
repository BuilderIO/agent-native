export const GMAIL_RECIPIENT_LIMIT = 100;

export function excessRecipientCount(recipients: {
  to: readonly string[];
  cc: readonly string[];
  bcc: readonly string[];
}): number {
  const total =
    recipients.to.length + recipients.cc.length + recipients.bcc.length;
  return Math.max(0, total - GMAIL_RECIPIENT_LIMIT);
}
