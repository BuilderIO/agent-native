import {
  classifyMailAutomation,
  hasAutomatedEvidence,
  type MailAutomation,
} from "./mail-automation.js";
import {
  canonicalMailAddress,
  isMailIdentity,
  type MailIdentityAlias,
} from "./mail-identity.js";

export const INBOX_LABEL = "INBOX";
export const DRAFT_LABEL = "DRAFT";
export const PERSONAL_CATEGORY_LABEL = "CATEGORY_PERSONAL";
export const SOCIAL_CATEGORY_LABEL = "CATEGORY_SOCIAL";

export interface ImportantMessageFacts {
  labelIds?: readonly string[] | null | undefined;
  fromEmail?: string | null | undefined;
  rawFrom?: string | null | undefined;
  toEmails?: readonly string[] | null | undefined;
  ccEmails?: readonly string[] | null | undefined;
  bccEmails?: readonly string[] | null | undefined;
  splitEvidence?: { automatedHeaders?: boolean } | undefined;
}

function sameAddress(left: string, right: string): boolean {
  return (
    canonicalMailAddress(left.trim()) === canonicalMailAddress(right.trim())
  );
}

function isOneOfMine(email: string, mine: readonly string[]): boolean {
  return mine.some((address) => sameAddress(address, email));
}

/**
 * Whether one address is the account's own, as a test rather than a list. Both
 * the local router and the server route one message through this shape, so a
 * message cannot be Important on one path and Other on the other.
 */
export type ImportantIdentity = (email: string) => boolean;

/**
 * The identity test for a plain address list: an address is the account's own
 * when it canonicalizes to one of them. Callers holding the account's alias
 * records use `importantIdentityForAliases` instead, because a canonical match
 * alone cannot express an alias the account excludes.
 */
export function importantIdentity(mine: readonly string[]): ImportantIdentity {
  const addresses = mine
    .map((address) => address?.trim())
    .filter((address): address is string => Boolean(address));
  return (email) => {
    const entry = email?.trim();
    return Boolean(entry) && isOneOfMine(entry!, addresses);
  };
}

/**
 * The identity test for the account's alias records, resolved exactly as the
 * local router resolves the profile's aliases: an exact literal entry decides
 * first, so an alias the account excludes (`treatAsAlias: false`) stays outside
 * the partition even when another configured address canonicalizes to the same
 * mailbox; only then does a canonical match decide, and only a positive entry
 * makes an address the account's own.
 */
export function importantIdentityForAliases(
  aliases: readonly MailIdentityAlias[],
): ImportantIdentity {
  return (email) => {
    const entry = email?.trim();
    return Boolean(entry) && isMailIdentity(aliases, entry!);
  };
}

/**
 * The address list the provider query searches for: one literal spelling per
 * address, deduped case-insensitively but never through canonical identity.
 *
 * Canonical identity is how this app decides membership, but it is not how the
 * provider searches: two configured addresses that differ only by a dot or a
 * plus tag are the same mailbox here and two different sender addresses there,
 * so a query built from the canonical form would ask for mail that never has
 * that sender and the thread would not be fetched at all. Keeping both literals
 * over-fetches at worst, and the message rule still decides every returned row.
 */
export function importantIdentityAddresses(
  addresses: readonly (string | null | undefined)[],
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const address of addresses) {
    const entry = address?.trim();
    if (!entry) continue;
    const key = entry.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(entry);
  }
  return result;
}

/**
 * The provider-query address list for the account's alias records: the literal
 * address of every entry the account treats as itself, resolved by the same
 * predicate the message rule uses. An entry that resolves to a negative
 * decision is not an identity, so the query does not search for it.
 */
export function importantIdentityAddressesForAliases(
  aliases: readonly MailIdentityAlias[],
): string[] {
  return importantIdentityAddresses(
    aliases
      .filter((alias) => isMailIdentity(aliases, alias.email))
      .map((alias) => alias.email),
  );
}

export function isImportantPartition(
  labelIds: readonly string[] | null | undefined,
  facts: {
    addressedToSelf?: boolean | undefined;
    invitation?: boolean | undefined;
  },
): boolean {
  return (
    classifyMailAutomation({
      labelIds: labelIds ?? [],
      selfAddressed: facts.addressedToSelf,
    }) === "personal"
  );
}

/**
 * Whether one message is part of the important partition. `mine` is every
 * active identity address of the account, not just its primary address. A
 * message outside the inbox is never part of it, however it is labelled or
 * addressed: an archived personal message must not move a thread that is in
 * the inbox into Important.
 */
export function isImportantMessage(
  message: ImportantMessageFacts,
  mine: readonly string[],
): boolean {
  return isImportantMessageWithIdentity(message, importantIdentity(mine));
}

/**
 * The same per-message rule, against a resolved identity test. This is the form
 * the server and the local router both call, so an alias the account excludes is
 * excluded from both, not only from the one that reads the alias records.
 */
export function isImportantMessageWithIdentity(
  message: ImportantMessageFacts,
  isOneOfMine: ImportantIdentity,
): boolean {
  if (!(message.labelIds ?? []).includes(INBOX_LABEL)) return false;
  return (
    classifyMailAutomation({
      labelIds: message.labelIds ?? [],
      fromEmail: message.fromEmail,
      selfAddressed: isAddressedToSelf(message, isOneOfMine),
      automatedHeaders: message.splitEvidence?.automatedHeaders,
    }) === "personal"
  );
}

function isAddressedToSelf(
  message: ImportantMessageFacts,
  isOneOfMine: ImportantIdentity,
): boolean {
  const fromEmail = message.fromEmail?.trim();
  if (!fromEmail || !isOneOfMine(fromEmail)) return false;
  return [
    ...(message.toEmails ?? []),
    ...(message.ccEmails ?? []),
    ...(message.bccEmails ?? []),
  ].some(
    (email) =>
      typeof email === "string" && email.trim() !== "" && isOneOfMine(email),
  );
}

/**
 * Whether a conversation is important: any one of its messages is. The
 * caller supplies the per-message facts it already parsed.
 */
export function isImportantThread(
  messages: readonly ImportantMessageFacts[],
  mine: readonly string[],
): boolean {
  return isImportantThreadWithIdentity(messages, importantIdentity(mine));
}

/** The conversation rule against a resolved identity test. */
export function isImportantThreadWithIdentity(
  messages: readonly ImportantMessageFacts[],
  isOneOfMine: ImportantIdentity,
): boolean {
  return classifyThreadWithIdentity(messages, isOneOfMine) === "personal";
}

export function classifyThreadWithIdentity(
  messages: readonly ImportantMessageFacts[],
  isOneOfMine: ImportantIdentity,
): MailAutomation {
  const inbox = messages.filter((message) =>
    (message.labelIds ?? []).includes(INBOX_LABEL),
  );
  if (
    inbox.length > 0 &&
    !inbox.some((message) =>
      (message.labelIds ?? []).includes(PERSONAL_CATEGORY_LABEL),
    ) &&
    inbox.some((message) =>
      hasAutomatedEvidence({
        fromEmail: message.fromEmail,
        automatedHeaders: message.splitEvidence?.automatedHeaders,
      }),
    )
  )
    return "automated";
  const important =
    inbox.some((message) =>
      isImportantMessageWithIdentity(message, isOneOfMine),
    ) ||
    (inbox.length > 0 &&
      messages.some(
        (message) =>
          (message.labelIds ?? []).includes("DRAFT") &&
          isAddressedToSelf(message, isOneOfMine) &&
          classifyMailAutomation({
            labelIds: message.labelIds ?? [],
            fromEmail: message.fromEmail,
            automatedHeaders: message.splitEvidence?.automatedHeaders,
          }) !== "automated",
      ));
  if (important) return "personal";
  return inbox.some(
    (message) =>
      classifyMailAutomation({
        labelIds: message.labelIds ?? [],
        fromEmail: message.fromEmail,
        selfAddressed: isAddressedToSelf(message, isOneOfMine),
        automatedHeaders: message.splitEvidence?.automatedHeaders,
      }) === "automated",
  )
    ? "automated"
    : "unclassified";
}

export function importantProviderQuery(mine: readonly string[]): string {
  const addresses = importantIdentityAddresses(mine);
  const selfAddressed =
    addresses.length === 1
      ? `from:${addresses[0]} (${["to", "cc", "bcc"]
          .map((field) => `${field}:${addresses[0]}`)
          .join(" OR ")})`
      : addresses.length > 1
        ? `from:(${addresses.join(" OR ")}) (${["to", "cc", "bcc"]
            .map((field) => `${field}:(${addresses.join(" OR ")})`)
            .join(" OR ")})`
        : "";
  const groups = [
    "category:personal",
    ...(selfAddressed ? [`(${selfAddressed} -category:social)`] : []),
  ];
  return `(${groups.join(" OR ")})`;
}

export function expandImportantLabelTokens(
  query: string,
  mine: readonly string[],
): string {
  const definition = importantProviderQuery(mine);
  const token = /(^|[\s({])(-?)(?:in|is|label|l):important(?=$|[\s)}])/gi;
  let result = "";
  let index = 0;
  while (index < query.length) {
    if (query[index] === '"') {
      const end = query.indexOf('"', index + 1);
      const stop = end === -1 ? query.length : end + 1;
      result += query.slice(index, stop);
      index = stop;
      continue;
    }
    const stop = query.indexOf('"', index);
    const end = stop === -1 ? query.length : stop;
    result += query
      .slice(index, end)
      .replace(
        token,
        (_match, prefix: string, negation: string) =>
          `${prefix}${negation}${definition}`,
      );
    index = end;
  }
  return result;
}

export interface ImportantSplitCounts {
  important: { total: number; unread: number };
  other: { total: number; unread: number };
}

/**
 * The two default partitions' counts, from the inbox total and the Important group's own total.
 * Other is what is left of the inbox, not the size of a negated query. The counts come from the
 * routed thread set, where every inbox thread carries exactly one of the two partitions, so the two
 * totals always add up to the inbox and can never overlap or leave a hole. `resultSizeEstimate`
 * stays an estimate. That is the provider's own tolerance, not a membership rule.
 *
 * Both sides are clamped to the inbox, not only the rest. The important group's estimate can exceed
 * the inbox estimate, and passing it through unclamped made the totals overlap (an inbox of 4
 * reporting 6 important threads and an empty Other). Unread is clamped to its own side as well, and
 * the rest is the inbox's unread minus it, so neither side can claim more unread threads than it
 * has. Only the totals are guaranteed to partition the inbox exactly. Two independent estimates
 * cannot also guarantee that the unread counts add up (a drifted important estimate can carry an
 * unread count the inbox does not have), so a shortfall stays a shortfall instead of inventing an
 * unread thread.
 */
export function importantSplitCounts(
  inbox: { total: number; unread: number },
  important: { total: number; unread: number },
): ImportantSplitCounts {
  const importantTotal = Math.min(
    Math.max(0, inbox.total),
    Math.max(0, important.total),
  );
  const importantUnread = Math.min(
    importantTotal,
    Math.max(0, inbox.unread),
    Math.max(0, important.unread),
  );
  const otherTotal = Math.max(0, inbox.total - importantTotal);
  const otherUnread = Math.min(
    otherTotal,
    Math.max(0, inbox.unread - importantUnread),
  );
  return {
    important: { total: importantTotal, unread: importantUnread },
    other: { total: otherTotal, unread: otherUnread },
  };
}

/**
 * The provider query that fetches one default partition's candidates inside the
 * inbox. Other is fetched with the important group negated as a whole so a
 * boolean term cannot leak past its branch. The negation is a fetch filter
 * only: it is never used as a count (`importantSplitCounts`), and the rows it
 * returns are decided by the message rule.
 */
export function importantSplitProviderQuery(
  splitId: "important" | "other",
  mine: readonly string[],
  searchQuery?: string | undefined,
): string {
  const definition = importantProviderQuery(mine);
  const search = searchQuery?.trim() ? [searchQuery.trim()] : [];
  return [
    "in:inbox",
    splitId === "important" ? definition : `-${definition}`,
    ...search,
  ].join(" ");
}
