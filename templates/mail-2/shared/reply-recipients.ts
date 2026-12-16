import {
  findMailIdentityAlias,
  isMailIdentity,
  type MailIdentityAlias,
} from "./mail-identity";
import { SAMPLE_MAIL_ACCOUNT } from "./sample-mail";
import type { InboxThreadMessage } from "./thread-detail";

// One reply-recipient rule for the reply composer and the agent's replyHint.
// Replying to a message you sent goes to that message's recipients, not to
const MAILBOX_ADDRESS =
  /[\p{L}\p{N}.!#$%&'*+\/=?^_`{|}~-]+@[\p{L}\p{N}.-]+\.\p{L}{2,}/u;

function addresses(value: string): string[] {
  const entries: string[] = [];
  let current = "";
  let quoted = false;
  let angle = false;
  for (const character of value) {
    if (character === '"') quoted = !quoted;
    else if (!quoted && character === "<") angle = true;
    else if (!quoted && character === ">") angle = false;
    if (character === "," && !quoted && !angle) {
      entries.push(current);
      current = "";
    } else current += character;
  }
  entries.push(current);
  return entries.flatMap((entry) => {
    const bracketed = /<([^<>]*)>\s*$/.exec(entry.trim());
    const match = MAILBOX_ADDRESS.exec(bracketed ? bracketed[1]! : entry);
    return match ? [match[0]] : [];
  });
}

export function replyAccountEmail(
  dataSource: string | undefined,
  accountEmail: string | undefined,
) {
  const account = accountEmail?.trim();
  if (account) return account;
  return dataSource === "sample" ? SAMPLE_MAIL_ACCOUNT : "";
}

export function messageAddressees(
  message: InboxThreadMessage | undefined,
): string[] {
  if (!message) return [];
  return [
    ...addresses(message.to ?? ""),
    ...addresses(message.cc ?? ""),
    ...(message.fromEmail ? [message.fromEmail] : []),
    ...addresses(message.bcc ?? ""),
  ];
}

export function replyAllRecipients(
  message: InboxThreadMessage,
  account: string,
  aliases: readonly MailIdentityAlias[] = [],
) {
  const self = account.toLowerCase();
  const isSelf = (email: string) =>
    email.toLowerCase() === self || isMailIdentity(aliases, email);
  const originalTo = addresses(message.to ?? "");
  const replyTo = addresses(message.replyTo ?? "");
  const sender = message.fromEmail;
  const senderIsSelf =
    isSelf(sender) ||
    (message.inSent === true && !!findMailIdentityAlias(aliases, sender));
  const to = replyTo.length
    ? replyTo
    : senderIsSelf && originalTo.some((email) => !isSelf(email))
      ? originalTo
      : sender
        ? [sender]
        : [];
  const seenTo = new Set(to);
  const seenCc = new Set<string>();
  const candidates =
    !replyTo.length && senderIsSelf
      ? addresses(message.cc ?? "")
      : [...originalTo, ...addresses(message.cc ?? "")];
  const cc = candidates.filter((email) => {
    if (isSelf(email) || seenTo.has(email) || seenCc.has(email)) return false;
    seenCc.add(email);
    return true;
  });
  return { to, cc };
}

const AUTOMATED_LOCAL_PART =
  /^(no[-_.]?reply|do[-_.]?not[-_.]?reply|reminders?|notifications?|mailer-daemon|postmaster|bounces?)([-_.+].*)?$/i;

export function isAutomatedSender(email: string): boolean {
  return AUTOMATED_LOCAL_PART.test(email.split("@")[0] ?? "");
}

export function threadReplyRecipients(
  messages: readonly InboxThreadMessage[],
  account: string,
  aliases: readonly MailIdentityAlias[] = [],
) {
  const last = messages[messages.length - 1];
  if (!last) return { to: [], cc: [] };
  const direct = replyAllRecipients(last, account, aliases);
  if (!direct.to.some(isAutomatedSender)) return direct;
  const human = [...messages]
    .reverse()
    .find((message) => !isAutomatedSender(message.fromEmail));
  if (human) {
    const fromHuman = replyAllRecipients(human, account, aliases);
    if (fromHuman.to.length && !fromHuman.to.some(isAutomatedSender)) {
      return fromHuman;
    }
  }
  const self = account.toLowerCase();
  const seen = new Set<string>();
  const copied = [...direct.cc, ...addresses(last.to)].filter((email) => {
    const key = email.toLowerCase();
    if (
      isAutomatedSender(email) ||
      seen.has(key) ||
      key === self ||
      isMailIdentity(aliases, email)
    )
      return false;
    seen.add(key);
    return true;
  });
  return copied.length ? { to: copied, cc: [] } : direct;
}
