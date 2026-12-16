import {
  mailSearchCategoryLabelId,
  matchesMailSearchCategory,
} from "../../../shared/mail-search-categories.js";
import {
  MAIL_SEARCH_DATE_OPERATORS,
  matchesMailSearchMessageDate,
  type MailSearchDateOperator,
} from "../../../shared/mail-search-dates.js";
import {
  allMailSearchTerms,
  evaluateMailSearchNode,
  parseMailSearchQuery,
  positiveMailSearchTerms,
  type SearchTerm,
  type SearchVerdict,
} from "../../../shared/mail-search-expression.js";
import { mailSearchRecipientNeedles } from "../../../shared/mail-search-index.js";
import {
  MAIL_SEARCH_IS_VALUES,
  mailSearchMessageCategoryValues,
  mailSearchMessageLabelValues,
  normalizeLabelSlug,
  threadHasSentMessage,
} from "../../../shared/mail-search-message-labels.js";
import { matchesMailSearchMessageValues } from "../../../shared/mail-search-message-values.js";
import {
  MAIL_SEARCH_SIZE_OPERATORS,
  matchesMailSearchSize,
  type MailSearchSizeOperator,
} from "../../../shared/mail-search-sizes.js";
import {
  containsTokenSequence,
  includesWordBounded,
  stemmedTokens,
} from "../../../shared/mail-search-tokens.js";
import { isLastMessageFromMe } from "./no-reply-filter";
import type { InboxThreadItem } from "./types";

export function normalizeSearchQueryForMatching(value: string) {
  return value.replace(/[“”]/g, '"');
}

export function hasUnfinishedSearchOperator(query: string) {
  return /(?:^|[\s(){}\-])(?:is|in|label|l|has|category|from|to|cc|bcc|replyto|subject|filename|list|before|after|older|newer|older_than|newer_than|deliveredto|rfc822msgid|size|larger|smaller):\s*$/i.test(
    query,
  );
}

export function isStandaloneInFilterPrefix(query: string) {
  return /^in:[^\s]+$/i.test(normalizeSearchQueryForMatching(query));
}

export function hasSearchLozengeValue(query: string) {
  return normalizeSearchQueryForMatching(query).trim().length > 0;
}

export type SearchLabelSuggestion = {
  text: string;
  query: string;
};

const IS_SEARCH_VALUES = new Set([
  ...MAIL_SEARCH_IS_VALUES,
  // The "No reply" filter's own value: `is:` + its label id, lowercased.
  "sh_no_reply",
]);

export function toggleImportantSearchFilter(query: string) {
  const match = /(^|\s)is:important(?=\s|$)/i.exec(query);
  if (match) {
    const tokenStart = match.index + (match[1] ?? "").length;
    const tokenEnd = tokenStart + "is:important".length;
    return `${query.slice(0, tokenStart)}${query.slice(tokenEnd)}`
      .replace(/\s+/g, " ")
      .trim();
  }

  const trimmedQuery = query.trim();
  return trimmedQuery ? `${trimmedQuery} is:important` : "is:important";
}

function parseSearchQuery(query: string) {
  return parseMailSearchQuery(query, { isValues: IS_SEARCH_VALUES });
}

const SEARCH_CONTACT_FIELDS = new Set([
  "from",
  "to",
  "cc",
  "bcc",
  "replyto",
  "deliveredto",
]);

export type SearchHighlightTerms = { text: string[]; contact: string[] };

/** Terms to mark in list rows: free text and subject: in subjects and previews, addresses in senders. */
export function getSearchHighlightTerms(query: string): SearchHighlightTerms {
  const terms: SearchHighlightTerms = { text: [], contact: [] };
  const root = parseSearchQuery(query);
  for (const term of root ? positiveMailSearchTerms(root) : []) {
    if (term.excluded || term.unsupported || !term.value) continue;
    if (!term.operator) {
      terms.text.push(term.value);
      terms.contact.push(term.value);
    } else if (term.field === "subject") terms.text.push(term.value);
    else if (term.field && SEARCH_CONTACT_FIELDS.has(term.field))
      terms.contact.push(term.value);
  }
  return terms;
}

function foldForHighlight(value: string) {
  let folded = "";
  const offsets: number[] = [];
  let index = 0;
  for (const char of value) {
    const plain = char.normalize("NFKD").replace(/\p{M}+/gu, "");
    folded += plain;
    for (let unit = 0; unit < plain.length; unit += 1) offsets.push(index);
    index += char.length;
  }
  offsets.push(value.length);
  return { folded, offsets };
}

export function splitSearchHighlight(
  value: string,
  terms: readonly string[],
): { text: string; match: boolean }[] {
  const ranges: [number, number][] = [];
  const { folded, offsets } = foldForHighlight(value);
  for (const term of terms) {
    const words = foldForHighlight(term)
      .folded.split(/[^\p{L}\p{N}]+/u)
      .filter(Boolean);
    if (words.length === 0) continue;
    const pattern = new RegExp(
      "(?<![\\p{L}\\p{N}])" +
        words
          .map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
          .join("[^\\p{L}\\p{N}]+"),
      "giu",
    );
    for (const found of folded.matchAll(pattern)) {
      let end = found.index + found[0].length;
      while (end < folded.length && offsets[end] === offsets[end - 1]) end += 1;
      ranges.push([offsets[found.index] as number, offsets[end] as number]);
    }
  }
  ranges.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  const parts: { text: string; match: boolean }[] = [];
  let cursor = 0;
  for (const [start, end] of ranges) {
    if (end <= cursor) continue;
    const from = Math.max(start, cursor);
    if (from > cursor)
      parts.push({ text: value.slice(cursor, from), match: false });
    parts.push({ text: value.slice(from, end), match: true });
    cursor = end;
  }
  if (cursor < value.length)
    parts.push({ text: value.slice(cursor), match: false });
  return parts.length ? parts : [{ text: value, match: false }];
}

function searchValues(item: InboxThreadItem, field?: string) {
  switch (field) {
    case "from":
      return [item.from, item.fromEmail];
    case "subject":
      return [item.subject];
    case "label":
    case "l":
      return item.labels;
    case "in":
      return item.labels.map((label) => {
        const namedLabel = /^label:"([^"]+)"$/i.exec(label)?.[1];
        return namedLabel
          ? searchLabelSlug(namedLabel)
          : searchLabelSlug(label);
      });
    case "is":
      return [
        ...(item.isUnread ? ["unread"] : ["read"]),
        ...(item.isStarred ? ["starred"] : []),
        ...(item.labels.some((label) =>
          ["IMPORTANT", "SPLIT_IMPORTANT"].includes(label.toUpperCase()),
        )
          ? ["important"]
          : []),
      ];
    default:
      return [
        item.from,
        item.fromEmail,
        item.subject,
        item.snippet,
        ...item.labels,
      ];
  }
}

function termMatches(
  item: InboxThreadItem,
  term: SearchTerm,
  referenceTime: number,
  meAddresses: readonly string[] = [],
): boolean | null {
  if (term.unsupported) return null;

  if (term.operator && MAIL_SEARCH_DATE_OPERATORS.has(term.operator)) {
    return matchesMailSearchMessageDate(
      item,
      term.operator as MailSearchDateOperator,
      term.value,
      referenceTime,
      term.excluded,
    );
  }

  if (term.field === "category") {
    const categoryLabelId = mailSearchCategoryLabelId(term.value);
    if (categoryLabelId && item.categories == null) {
      return matchesMailSearchMessageValues(
        mailSearchMessageCategoryValues(item),
        term.value,
        term.excluded,
      );
    }
    return matchesMailSearchCategory(item.labels, item.categories, term.value);
  }

  if (term.field === "is" && searchLabelSlug(term.value) === "sh-no-reply") {
    // The "No reply" filter's own search term. It answers with the very
    // predicate the list filter uses, the reader's own addresses included, so
    // the two paths can never disagree about a conversation. The exclusion is
    // applied here, exactly once: `filterInboxItems` treats an `is:` term as a
    // per-message operator, whose matcher has already folded `term.excluded`
    // in (the way the label matchers below do), so a negated term cannot be
    // answered by the positive predicate.
    return isLastMessageFromMe(item, meAddresses) !== term.excluded;
  }

  if (term.field === "list") {
    return matchesMailSearchMessageValues(
      item.listIdsByMessage,
      term.value,
      term.excluded,
    );
  }

  if (
    term.field === "label" ||
    term.field === "l" ||
    term.field === "in" ||
    term.field === "is"
  ) {
    return matchesMailSearchMessageValues(
      mailSearchMessageLabelValues(item, term.field, term.value),
      term.field === "in" ? normalizeLabelSlug(term.value) : term.value,
      term.excluded,
      term.field === "is" || term.field === "in",
    );
  }

  if (term.field === "rfc822msgid") {
    return matchesMailSearchMessageValues(
      item.rfc822MessageIdsByMessage,
      term.value,
      term.excluded,
    );
  }

  if (term.operator && MAIL_SEARCH_SIZE_OPERATORS.has(term.operator)) {
    return matchesMailSearchSize(
      item.messageSizeEstimatesBytes ?? item.sizeBytes,
      term.operator as MailSearchSizeOperator,
      term.value,
      term.excluded,
    );
  }

  if (
    term.field === "cc" ||
    term.field === "bcc" ||
    term.field === "replyto" ||
    term.field === "deliveredto"
  ) {
    const recipients =
      term.field === "cc"
        ? item.ccEmails
        : term.field === "bcc"
          ? item.bccEmails
          : term.field === "replyto"
            ? item.replyToEmails
            : item.deliveredToEmails;
    if (recipients == null) return null;
    const needles = mailSearchRecipientNeedles(
      term.value.toLocaleLowerCase(),
      meAddresses,
    );
    return recipients.some((candidate) =>
      needles.some((needle) => candidate.toLocaleLowerCase().includes(needle)),
    );
  }

  if (term.field === "from" && term.value.trim().toLowerCase() === "me") {
    // Unknown per-message labels never answer, so a cached page without them
    // reports "unknown" instead of a wrong false.
    if (item.messageLabelIdsByMessage == null) return null;
    return threadHasSentMessage(item);
  }

  if (term.field === "to") {
    const recipients = [
      ...(item.toEmails ?? []),
      ...(item.ccEmails ?? []),
      ...(item.bccEmails ?? []),
    ];
    const needles = mailSearchRecipientNeedles(
      term.value.toLocaleLowerCase(),
      meAddresses,
    );
    if (
      recipients.some((candidate) =>
        needles.some((needle) =>
          candidate.toLocaleLowerCase().includes(needle),
        ),
      )
    ) {
      return true;
    }
    if (
      item.toEmails == null ||
      item.ccEmails == null ||
      item.bccEmails == null
    ) {
      return null;
    }
    return false;
  }

  if (term.field === "filename") {
    if (item.attachmentMetadata == null) return null;
    const value = term.value.toLocaleLowerCase();
    return item.attachmentMetadata.some((attachment) =>
      [attachment.filename, attachment.mimeType ?? ""].some((candidate) =>
        candidate.toLocaleLowerCase().includes(value),
      ),
    );
  }

  if (term.field === "has") {
    if (
      term.value.toLocaleLowerCase() !== "attachment" ||
      item.hasAttachments == null
    ) {
      return null;
    }
    return item.hasAttachments;
  }

  if (!term.field && !term.operator) {
    const termTokens = stemmedTokens(term.value);
    if (termTokens.length > 0) {
      return searchValues(item).some((candidate) =>
        containsTokenSequence(stemmedTokens(candidate), termTokens),
      );
    }
  }
  const value = term.value.toLocaleLowerCase();
  if (term.field === "subject") {
    return searchValues(item, term.field).some((candidate) =>
      includesWordBounded(candidate.toLocaleLowerCase(), value),
    );
  }
  return searchValues(item, term.field).some((candidate) =>
    candidate.toLocaleLowerCase().includes(value),
  );
}

function searchLabelSlug(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function getSearchLabelSuggestion(
  query: string,
  items: InboxThreadItem[],
): SearchLabelSuggestion | null {
  const normalizedQuery = normalizeSearchQueryForMatching(query).trimEnd();
  const activeFilter = /(?:^|\s)(?:in|label|l):"?([^\s"]+)"?$/i.exec(
    normalizedQuery,
  );
  if (!activeFilter?.[1]) return null;

  const typedSlug = searchLabelSlug(activeFilter[1]);
  if (!typedSlug) return null;

  const labels = new Set<string>();
  for (const item of items) {
    for (const itemLabel of item.labels) {
      const match = /^label:"([^"]+)"$/i.exec(itemLabel);
      if (match?.[1]) labels.add(match[1]);
    }
  }

  const label = [...labels]
    .filter((name) => searchLabelSlug(name).startsWith(typedSlug))
    .sort(
      (left, right) =>
        Number(searchLabelSlug(left) !== typedSlug) -
          Number(searchLabelSlug(right) !== typedSlug) ||
        left.localeCompare(right),
    )[0];
  if (!label) return null;

  const text = `label:"${label}"`;
  const tokenStart =
    activeFilter.index +
    activeFilter[0].length -
    activeFilter[0].trimStart().length;
  const prefix = normalizedQuery.slice(0, tokenStart).trimEnd();

  return {
    text,
    query: prefix ? `${prefix} ${text}` : text,
  };
}

export function isRightContextPanelVisible(
  searchOpen: boolean,
  panelRequested: boolean,
  reservePanelSpace = false,
) {
  return !searchOpen || panelRequested || reservePanelSpace;
}

/**
 * A panel requested by a command owns the context pane. The empty-search tips
 * fill the column whenever a search has no contact to show.
 */
export function shouldShowSearchTips({
  searchOpen,
  panelRequested,
  queryText,
  hasContact,
  threadId,
}: {
  searchOpen: boolean;
  panelRequested: boolean;
  queryText: string;
  hasContact: boolean;
  threadId: string | null;
}) {
  if (!searchOpen || panelRequested) return false;
  return !hasContact && (!queryText.trim() || !threadId);
}

function isNoReplySearchTerm(term: SearchTerm) {
  return (
    !term.unsupported &&
    term.field === "is" &&
    searchLabelSlug(term.value) === "sh-no-reply"
  );
}

/** True when the query carries the "No reply" filter's own term at all. */
export function queryMentionsNoReply(query: string) {
  const root = parseSearchQuery(query);
  return root ? allMailSearchTerms(root).some(isNoReplySearchTerm) : false;
}

/**
 * `is:`/`in:`/`label:`/`list:`/size/date matchers fold `term.excluded` into
 * their own answer, so their result is already "satisfied or not". Every other
 * matcher answers the value alone and the caller applies the exclusion.
 */
function isPerMessageOperator(item: InboxThreadItem, term: SearchTerm) {
  return (
    term.field === "list" ||
    term.field === "rfc822msgid" ||
    term.field === "label" ||
    term.field === "l" ||
    term.field === "in" ||
    term.field === "is" ||
    (term.field === "category" &&
      item.categories == null &&
      mailSearchCategoryLabelId(term.value) !== null) ||
    (term.operator !== undefined &&
      MAIL_SEARCH_SIZE_OPERATORS.has(term.operator)) ||
    (term.operator !== undefined &&
      MAIL_SEARCH_DATE_OPERATORS.has(term.operator))
  );
}

function termVerdict(
  item: InboxThreadItem,
  term: SearchTerm,
  referenceTime: number,
  meAddresses: readonly string[],
): SearchVerdict {
  const matches = termMatches(item, term, referenceTime, meAddresses);
  if (matches === null) return "unknown";
  const satisfied = isPerMessageOperator(item, term)
    ? matches
    : matches !== term.excluded;
  return satisfied ? "true" : "false";
}

/**
 * Whether a provider page row can still match the query once its "No reply"
 * terms are answered exactly.
 *
 * The provider only knows "some message of mine" (`from:me`), a superset of
 * "the latest message that can carry a reply is mine", so a provider page is
 * narrowed here. The query keeps its own OR structure — a branch is closed only
 * when one of its terms is definitely false for the row — so a row kept by
 * another branch (`subject:invoice OR is:sh_no_reply`) is never hidden by the
 * No reply branch. A bare word or phrase stays open, because the provider may
 * have matched it in text this page does not carry (a message body). The
 * exclusion is folded in by `termVerdict`, so a negated term is answered once.
 */
export function rowSurvivesNoReplySearch(
  item: InboxThreadItem,
  query: string,
  meAddresses: readonly string[] = [],
): boolean {
  const root = parseSearchQuery(query);
  if (!root) return true;
  const referenceTime = Date.now();
  return (
    evaluateMailSearchNode(root, (term) =>
      // The provider is the authority on free text: it searches body text
      // that a list row does not carry.
      !term.field && !term.operator
        ? "unknown"
        : termVerdict(item, term, referenceTime, meAddresses),
    ) !== "false"
  );
}

export function filterInboxItems(
  items: InboxThreadItem[],
  query: string,
  referenceTime = Date.now(),
  /** The reader's own addresses, so `is:sh_no_reply` can answer a row without per-message labels. */
  meAddresses: readonly string[] = [],
) {
  const root = parseSearchQuery(query);
  if (!root) return items;

  return items.filter(
    (item) =>
      evaluateMailSearchNode(root, (term) =>
        termVerdict(item, term, referenceTime, meAddresses),
      ) === "true",
  );
}

const FOLDER_SEARCH_SEEDS: Readonly<Record<string, string>> = {
  sent: "in:sent ",
  done: "-in:inbox ",
  starred: "is:starred ",
};

export function folderSearchSeed(folderId: string | null | undefined): string {
  return (folderId && FOLDER_SEARCH_SEEDS[folderId]) || "";
}
