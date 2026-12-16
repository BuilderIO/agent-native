import type { MailIdentityAlias } from "../../../shared/mail-identity.js";
import { messageAddressees } from "../../../shared/reply-recipients.js";
import type { InboxThreadMessage } from "../../../shared/thread-detail.js";
import { isUnsentMessage } from "../mail/reply-all.js";

export function replyAddresseesFor(
  messages: readonly InboxThreadMessage[] | undefined,
  inReplyToRfc822Id: string | undefined,
): string[] {
  const answered = inReplyToRfc822Id
    ? messages?.find((message) => message.messageId === inReplyToRfc822Id)
    : undefined;
  return messageAddressees(
    answered ?? messages?.filter((message) => !isUnsentMessage(message)).at(-1),
  );
}

export function replyFromAlias(
  addresses: readonly string[],
  aliases: readonly MailIdentityAlias[],
): string | null {
  for (const address of addresses) {
    const alias = aliases.find(
      (candidate) =>
        candidate.active &&
        candidate.email.toLowerCase() === address.trim().toLowerCase(),
    );
    if (alias) return alias.email;
  }
  return null;
}
