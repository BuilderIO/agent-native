// Gmail refuses a message with more than 100 recipients across To, Cc and
// (`_showTooManyRecipientsAlert`, primary bundle offset 8399591); the replica
// had no check, so a message over the limit failed late with a generic
// provider error instead.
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
