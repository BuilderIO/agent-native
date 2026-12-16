import {
  findHonorificSpan,
  findNickname,
  hasConnectorWord,
  isTooShortToGreet,
  reverseLastCommaFirst,
  splitNameWords,
  stripCourtesy,
} from "../mail/name-parts";

export interface SnippetContact {
  name: string;
  email: string;
}

export interface SnippetVariableContext {
  recipient?: string | SnippetContact;
  sender?: string | SnippetContact;
}

const SUPPORTED_VARIABLES = [
  "first_name",
  "last_name",
  "full_name",
  "sender_first_name",
  "sender_last_name",
  "sender_full_name",
] as const;

export type SnippetVariable = (typeof SUPPORTED_VARIABLES)[number];

export function listSnippetVariables(): readonly SnippetVariable[] {
  return SUPPORTED_VARIABLES;
}

export function parseSnippetContact(
  raw: string | SnippetContact | undefined,
): SnippetContact {
  if (!raw) return { name: "", email: "" };
  if (typeof raw === "object") return raw;

  const trimmed = raw.trim();
  const angleMatch = /^(.*?)\s*<([^<>]+)>\s*$/.exec(trimmed);
  if (angleMatch?.[1] !== undefined && angleMatch[2] !== undefined) {
    return {
      name: angleMatch[1].trim().replace(/^"|"$/g, "").trim(),
      email: angleMatch[2].trim(),
    };
  }
  if (trimmed.includes("@")) return { name: "", email: trimmed };
  return { name: trimmed, email: "" };
}

// ContactModel.parseFirstName hardcodes this exact map (primary bundle
// c5e83a32…js, offset 3991353), so {first_name} resolves the full given name
// for them instead of the first word.
const TWO_WORD_FIRST_NAMES: Readonly<Record<string, string>> = {
  "Jon Jon Wesolowski": "Jon Jon",
  "Seu Mei Fung": "Seu Mei",
};

function parseFirstName(name: string): string {
  const twoWordFirstName = Object.hasOwn(TWO_WORD_FIRST_NAMES, name)
    ? TWO_WORD_FIRST_NAMES[name]
    : undefined;
  if (twoWordFirstName) return twoWordFirstName;
  const withoutCourtesy = stripCourtesy(name);
  const titled = findHonorificSpan(withoutCourtesy);
  const reversed = reverseLastCommaFirst(withoutCourtesy);
  const first =
    findNickname(reversed) ??
    titled ??
    (hasConnectorWord(reversed) ? null : splitNameWords(reversed)[0]);
  if (first == null) return reversed;
  if (isTooShortToGreet(first)) return reversed;
  return first;
}

function nameParts(contact: SnippetContact) {
  // No known name means no variable resolves: a bare email address is
  // never a name, so placeholders stay for the sender to fill in.
  const fullName = contact.name || "";
  if (!fullName.trim()) return { firstName: "", lastName: "", fullName: "" };
  const firstName = parseFirstName(fullName);
  const reversed = reverseLastCommaFirst(fullName.trim());
  const rest = reversed.startsWith(firstName)
    ? reversed.slice(firstName.length).trim()
    : reversed
        .split(firstName)[1]
        ?.replace(/^["'\u201d\u2019)\]]+/, "")
        .trim();
  return { firstName, lastName: rest || reversed, fullName };
}

function nonEmail(value: string, contact: SnippetContact): string {
  return value === contact.email ? "" : value;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function resolveSnippetVariables(
  text: string,
  context: SnippetVariableContext,
): string {
  const recipient = parseSnippetContact(context.recipient);
  const sender = parseSnippetContact(context.sender);
  const recipientParts = nameParts(recipient);
  const senderParts = nameParts(sender);

  const values: Record<SnippetVariable, string> = {
    first_name: nonEmail(recipientParts.firstName, recipient),
    last_name: nonEmail(recipientParts.lastName, recipient),
    full_name: nonEmail(recipientParts.fullName, recipient),
    sender_first_name: nonEmail(senderParts.firstName, sender),
    sender_last_name: nonEmail(senderParts.lastName, sender),
    sender_full_name: nonEmail(senderParts.fullName, sender),
  };

  return SUPPORTED_VARIABLES.reduce((resolved, variable) => {
    const value = values[variable];
    if (!value) return resolved;
    return resolved.replace(
      new RegExp(escapeRegExp(`{${variable}}`), "gi"),
      () => value,
    );
  }, text);
}
