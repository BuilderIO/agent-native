import {
  filterInboxItems,
  getSearchLabelSuggestion,
} from "../mail/search-state";
import type { InboxThreadItem } from "../mail/types";

export interface MailSearchSuggestion {
  id: string;
  label: string;
  query: string;
  contact?: SearchContact;
}

export interface SearchContact {
  name: string;
  email: string;
}

const SEARCH_OPERATOR_COMPLETIONS = [
  { prefix: "in", completion: "in:" },
  { prefix: "is", completion: "is:" },
  { prefix: "is:unread", completion: "is:unread" },
  { prefix: "is:read", completion: "is:read" },
  { prefix: "is:starred", completion: "is:starred" },
  { prefix: "is:shared", completion: "is:shared" },
  { prefix: "is:important", completion: "is:important" },
  { prefix: "label", completion: "label:" },
  { prefix: "has:attachment", completion: "has:attachment" },
  { prefix: "attachment", completion: "has:attachment" },
  { prefix: "from", completion: "from:" },
  { prefix: "to", completion: "to:" },
  { prefix: "cc", completion: "cc:" },
  { prefix: "bcc", completion: "bcc:" },
  { prefix: "deliveredto", completion: "deliveredto:" },
  { prefix: "replyto", completion: "replyto:" },
  { prefix: "filename", completion: "filename:" },
  { prefix: "subject", completion: "subject:" },
  { prefix: "category", completion: "category:" },
  { prefix: "list", completion: "list:" },
  { prefix: "rfc822msgid", completion: "rfc822msgid:" },
] as const;

function buildOperatorCompletion(query: string): MailSearchSuggestion[] {
  if ((query.match(/"/g)?.length ?? 0) % 2 === 1) return [];
  const activeToken = /(^|\s)(-?)([a-z][a-z0-9:_]*)$/i.exec(query);
  if (
    !activeToken?.[3] ||
    activeToken[1] === undefined ||
    activeToken.index === undefined
  )
    return [];

  const typedPrefix = activeToken[3].toLocaleLowerCase();
  const match = SEARCH_OPERATOR_COMPLETIONS.find(({ prefix }) =>
    prefix.startsWith(typedPrefix),
  );
  if (!match || match.completion === typedPrefix) return [];

  const tokenStart = activeToken.index + activeToken[1].length;
  const prefix = `${query.slice(0, tokenStart)}${activeToken[2]}`;
  const completion = match.completion;

  return [
    {
      id: `operator-${match.prefix.replace(/[^a-z0-9]+/gi, "-")}`,
      label: completion,
      query: `${prefix}${completion}`,
    },
  ];
}

function foldDiacritics(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase();
}

const CONTACT_FIELDS = /^(?:from|to|cc|bcc|replyto|deliveredto):/i;

export function quoteBangTerms(query: string): string {
  return query.replace(/"[^"]*"?|\B!\w+/g, (match) =>
    match.startsWith('"') ? match : `"${match}"`,
  );
}
const CONTACT_SUGGESTION_LIMIT = 5;

export function collectSearchContacts(
  items: readonly Pick<InboxThreadItem, "from" | "fromEmail" | "toEmails">[],
  index?: { positions: Map<string, number>; contacts: SearchContact[] },
): SearchContact[] {
  const positions = index?.positions ?? new Map<string, number>();
  const previous = index?.contacts;
  let contacts = previous ?? [];
  const add = (name: string, email: string) => {
    const address = email.trim();
    if (!address.includes("@")) return;
    const key = address.toLowerCase();
    const position = positions.get(key);
    const label = name.trim();
    if (position !== undefined) {
      const known = contacts[position];
      if (!known || known.name !== known.email || !label) return;
      // Only a real display name can replace an address from an older list.
      if (previous && position < previous.length && label === address) return;
    }
    if (contacts === previous) contacts = contacts.slice();
    const contact = { name: label || address, email: address };
    if (position === undefined) {
      positions.set(key, contacts.length);
      contacts.push(contact);
    } else {
      contacts[position] = contact;
    }
  };
  for (const item of items) {
    add(item.from, item.fromEmail);
    for (const email of item.toEmails ?? []) add("", email);
  }
  if (index) index.contacts = contacts;
  return contacts;
}

function buildContactCompletions(
  query: string,
  contacts: readonly SearchContact[],
  limit: number,
): MailSearchSuggestion[] {
  const single = /(?:^|[\s(])(-?)([^\s()]*)$/.exec(query);
  if (!single) return [];
  const multi =
    /(?:^|[\s(])-?((?:from|to|cc|bcc|replyto|deliveredto):"?[^"()\s][^"()]*\s[^"()]*)$/i.exec(
      query,
    );
  const attempt = (raw: string) =>
    completeContacts(query, raw, contacts, limit);
  if (multi?.[1]) return attempt(multi[1]);
  return attempt(single[2] ?? "");
}

function completeContacts(
  query: string,
  raw: string,
  contacts: readonly SearchContact[],
  limit: number,
): MailSearchSuggestion[] {
  const fieldPrefix = CONTACT_FIELDS.exec(raw)?.[0] ?? "";
  if (!fieldPrefix && /^[a-z][a-z0-9_-]*:/i.test(raw)) return [];
  const typed = raw.slice(fieldPrefix.length).replace(/^"/, "");
  if (!typed.trim()) return [];
  const needle = foldDiacritics(typed);
  const startsAWord = (lower: string) =>
    lower.startsWith(needle) ||
    (lower.includes(needle) &&
      lower.split(/[^\p{L}\p{N}]+/u).some((word) => word.startsWith(needle)));
  const prefix = query.slice(0, query.length - raw.length);
  const suggestions: MailSearchSuggestion[] = [];
  for (const contact of contacts) {
    const email = foldDiacritics(contact.email);
    if (email === needle) continue;
    if (
      !startsAWord(email) &&
      (contact.name === contact.email ||
        !startsAWord(foldDiacritics(contact.name)))
    )
      continue;
    suggestions.push({
      id: `contact-${contact.email.toLowerCase()}`,
      label: contact.name,
      query: `${prefix}${fieldPrefix}${contact.email}`,
      contact,
    });
    if (suggestions.length === limit) break;
  }
  return suggestions;
}

export function buildMailSearchSuggestions(
  query: string,
  items: InboxThreadItem[],
  contacts: readonly SearchContact[] = [],
): MailSearchSuggestion[] {
  const operatorCompletion = buildOperatorCompletion(query);
  const contactCompletions = buildContactCompletions(
    query,
    contacts,
    operatorCompletion.length > 0 ? 3 : CONTACT_SUGGESTION_LIMIT,
  );
  if (contactCompletions.length > 0)
    return [...contactCompletions, ...operatorCompletion];
  if (operatorCompletion.length > 0) return operatorCompletion;

  const labelSuggestion = getSearchLabelSuggestion(query, items);
  if (!labelSuggestion) return [];

  const suggestions: MailSearchSuggestion[] = [
    {
      id: "label",
      label: labelSuggestion.text,
      query: labelSuggestion.query,
    },
  ];
  const firstMatchingItem = filterInboxItems(items, labelSuggestion.query).find(
    (item) => item.subject.trim() && !/[\r\n"]/.test(item.subject),
  );

  if (!firstMatchingItem) return suggestions;

  const phrase = `"${firstMatchingItem.subject.trim()}"`;
  suggestions.push({
    id: "label-and-subject",
    label: `${labelSuggestion.text} ${phrase}`,
    query: `${labelSuggestion.query} ${phrase}`,
  });
  return suggestions;
}

/** Splits a suggestion's text so the part the user already typed can be marked. */
export function splitSuggestionMatch(
  text: string,
  query: string,
): { text: string; match: boolean }[] {
  const typed = (/(?:^|[\s(])-?([^\s()]*)$/.exec(query)?.[1] ?? "")
    .replace(/^(?:from|to|cc|bcc|replyto|deliveredto):/i, "")
    .replace(/^"/, "");
  if (!typed) return [{ text, match: false }];
  const lower = foldDiacritics(text);
  const needle = foldDiacritics(typed);
  const at =
    lower.length === text.length
      ? (wordStartIndex(lower, needle) ?? lower.indexOf(needle))
      : -1;
  if (at < 0) return [{ text, match: false }];
  return [
    { text: text.slice(0, at), match: false },
    { text: text.slice(at, at + needle.length), match: true },
    { text: text.slice(at + needle.length), match: false },
  ].filter((part) => part.text);
}

function wordStartIndex(lower: string, needle: string) {
  for (let i = lower.indexOf(needle); i >= 0; i = lower.indexOf(needle, i + 1))
    if (i === 0 || !/[\p{L}\p{N}]/u.test(lower[i - 1] ?? "")) return i;
  return undefined;
}
