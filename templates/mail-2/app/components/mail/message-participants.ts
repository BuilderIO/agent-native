import { senderName } from "./sender-name";

export interface MessageParticipant {
  name: string;
  email: string;
}

interface ThreadParticipantMessage {
  from: string;
  fromEmail: string;
  to: string;
  cc?: string;
  bcc?: string;
}

export function parseAddressList(
  value: string | undefined,
): MessageParticipant[] {
  if (!value) return [];
  const participants: MessageParticipant[] = [];
  let current = "";
  let quoted = false;
  let angle = false;
  const flush = () => {
    const text = current.trim();
    current = "";
    if (!text) return;
    const match = text.match(/^(.*?)\s*<([^<>]+)>$/);
    const email = (match?.[2] ?? text).trim().toLowerCase();
    if (!email.includes("@")) return;
    participants.push({
      name: match ? (match[1] ?? "").trim().replace(/^"|"$/g, "") : "",
      email,
    });
  };
  for (const character of value) {
    if (character === '"') quoted = !quoted;
    else if (!quoted && character === "<") angle = true;
    else if (!quoted && character === ">") angle = false;
    if (character === "," && !quoted && !angle) flush();
    else current += character;
  }
  flush();
  return participants;
}

export function participantNames(
  messages: readonly ThreadParticipantMessage[] | undefined,
): ReadonlyMap<string, string> {
  const names = new Map<string, string>();
  for (const message of messages ?? []) {
    for (const { name, email } of [
      { name: message.from, email: message.fromEmail.toLowerCase() },
      ...parseAddressList(message.to),
      ...parseAddressList(message.cc),
    ]) {
      if (name.trim() && name.trim().toLowerCase() !== email)
        names.set(email, name);
    }
  }
  return names;
}

function isMe(email: string, accountEmail: string | undefined) {
  return Boolean(accountEmail) && email === accountEmail?.toLowerCase();
}

export function expandedParticipantLabel({
  message,
  messages,
  accountEmail,
  fullNames,
  spam,
  labels,
}: {
  message: ThreadParticipantMessage;
  messages: readonly ThreadParticipantMessage[];
  accountEmail: string | undefined;
  fullNames: boolean;
  spam: boolean;
  labels: { me: string; to: string; noteToSelf: string; bcc?: string };
}): string {
  // Without the account address nobody can be told apart as "me", so the label stays the sender alone.
  if (!accountEmail)
    return senderName(message.from, message.fromEmail, fullNames || spam);
  const recipients = [
    ...parseAddressList(message.to),
    ...parseAddressList(message.cc),
  ];
  const everyoneIsMe =
    isMe(message.fromEmail.toLowerCase(), accountEmail) &&
    recipients.every((recipient) => isMe(recipient.email, accountEmail));
  if (everyoneIsMe && !spam) return labels.noteToSelf;
  const display = (name: string, email: string) =>
    isMe(email, accountEmail)
      ? labels.me
      : senderName(name, email, fullNames || spam);
  const sender = display(message.from, message.fromEmail.toLowerCase());
  const others = new Set<string>();
  for (const each of messages) {
    for (const email of [
      each.fromEmail.toLowerCase(),
      ...parseAddressList(each.to).map((participant) => participant.email),
      ...parseAddressList(each.cc).map((participant) => participant.email),
    ])
      if (!isMe(email, accountEmail)) others.add(email);
  }
  const allFromMe = messages.every((each) =>
    isMe(each.fromEmail.toLowerCase(), accountEmail),
  );
  if (!recipients.length || !(others.size > 1 || allFromMe)) return sender;
  // Live original (11-05 17:20, thread "Re: IP matters"): a message to two people
  // reads "Me to Coleman & Brent", and the three-recipient capture reads
  // "Cody to Pratham, Pratham & HR". So the run is comma-separated with " & "
  // before the last name - not a flat comma list and not "and".
  // "Cody to Pratham, Pratham & HR. Bcc: Me". Only when this account is on the
  // bcc list and is not already shown as a to/cc recipient.
  const bcc = parseAddressList(message.bcc);
  const readerIsBcc =
    Boolean(labels.bcc) &&
    bcc.some((participant) => isMe(participant.email, accountEmail)) &&
    !recipients.some((recipient) => isMe(recipient.email, accountEmail));
  const run = formatRecipientRun(
    recipients.map((recipient) => display(recipient.name, recipient.email)),
  );
  return `${sender} ${labels.to} ${run}${readerIsBcc ? `. ${labels.bcc}: ${labels.me}` : ""}`;
}

function formatRecipientRun(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} & ${names[names.length - 1]}`;
}
