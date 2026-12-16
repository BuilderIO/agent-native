import { stemmer } from "stemmer";

import type {
  InboxThreadItem,
  InboxThreadsResult,
} from "../../../shared/inbox-threads.js";
import { parseMailSearchDate } from "../../../shared/mail-search-dates.js";
import type { InboxThreadDetailResult } from "../../../shared/thread-detail.js";
import {
  createLocalSearchVisibilityFilter,
  isStandaloneDraftItem,
  mergeSearchRows,
} from "./search-local";
import {
  filterInboxItems,
  normalizeSearchQueryForMatching,
  queryMentionsNoReply,
  rowSurvivesNoReplySearch,
} from "./search-state";

export function isInboxSearchPending(
  queryText: string,
  providerSearchQuery: string,
) {
  return (
    normalizeSearchQueryForMatching(queryText) !==
    normalizeSearchQueryForMatching(providerSearchQuery)
  );
}

export function shouldUseProviderSearch(
  sampleMode: boolean,
  online: boolean,
  searchOpen: boolean,
  query: string,
) {
  return !sampleMode && online && searchOpen && Boolean(query.trim());
}

export function findCachedBodyMatches(
  items: readonly InboxThreadItem[],
  bodies: ReadonlyMap<string, InboxThreadDetailResult>,
  query: string,
): InboxThreadItem[] {
  if (/(?:^|\s)-|[(){}]|\bOR\b/i.test(query)) return [];
  const terms = query.match(/"[^"]+"|\S+/g) ?? [];
  if (
    !terms.length ||
    terms.some(
      (term) =>
        !/^"[^"]+"$/.test(term) &&
        !/^[a-z0-9_\u0080-\u{10ffff}]+$/iu.test(term),
    )
  )
    return [];
  const tokens = (value: string) =>
    (
      value
        .replace(/[A-Z]/g, (letter) => letter.toLowerCase())
        .match(/(?:[a-z0-9_]|(?![\p{P}\p{Z}\s])[\u0080-\u{10ffff}])+/gu) ?? []
    ).map((token) => `${stemmer(token)}\0${token.replace(/[\x00-\x7f]/g, "")}`);
  const wanted = terms.map(tokens);
  if (wanted.some((term) => !term.length)) return [];
  const contains = (field: string[], phrase: string[]) =>
    field.some((_, index) =>
      phrase.every((token, offset) => field[index + offset] === token),
    );
  return items.filter((item) => {
    const detail = bodies.get(item.threadId);
    if (
      !detail ||
      detail.threadId !== item.threadId ||
      item.labels.some((label) =>
        ["SPAM", "TRASH", "CHAT"].includes(label.toUpperCase()),
      ) ||
      isStandaloneDraftItem(item)
    )
      return false;
    const bodyFields = detail.messages
      .filter(
        (message) =>
          !message.labelIds?.some((label) => label.toUpperCase() === "DRAFT"),
      )
      .map((message) => tokens(message.bodyText));
    const fields = [
      item.from,
      item.fromEmail,
      item.subject,
      item.snippet,
      ...item.labels,
    ]
      .map(tokens)
      .concat(bodyFields);
    return (
      wanted.every((phrase) =>
        fields.some((field) => contains(field, phrase)),
      ) &&
      wanted.some((phrase) =>
        bodyFields.some((field) => contains(field, phrase)),
      )
    );
  });
}

const NEGATED_NO_REPLY_TERM = /(^|[\s({])-is:sh_no_reply(?=$|[\s)}])/i;

// Query tokens, quoted phrases kept whole, so a connector inside a quoted
// phrase is never read as one.
const SEARCH_QUERY_TOKEN = /"[^"]*"|'[^']*'|\S+/g;

// A token that is nothing but the negated term, with any grouping parenthesis
// left around it once the surrounding spaces are gone.
const NEGATED_NO_REPLY_TOKEN = /^\(?-is:sh_no_reply\)?$/i;

export const PROVIDER_SEARCH_PREFIX = "-in:CHAT";

export function providerSearchRequest(query: string) {
  const trimmed = query.trim();
  if (!trimmed) return "";
  const normalized = trimmed.replace(
    /"[^"]*"|'[^']*'|(^|[\s({])(-?)(before|after|older|newer):(\d{4}[/-]\d{1,2}[/-]\d{1,2}|\d{1,2}\/\d{1,2}\/\d{4})(?=$|[\s)}])/gi,
    (
      match,
      prefix: string | undefined,
      negation: string,
      operator: string,
      date: string,
    ) => {
      if (prefix === undefined) return match;
      const timestamp = parseMailSearchDate(date);
      return timestamp === null
        ? match
        : `${prefix}${negation}${operator}:${Math.floor(timestamp / 1000)}`;
    },
  );
  // The "No reply" filter's own search term is answered from our own messages: the provider gets
  // the from:me clause for it, and the rows are then narrowed locally by
  // `rowSurvivesNoReplySearch`, the same way the list view is.
  const translated = normalized.replace(
    /"[^"]*"|'[^']*'|(^|[\s({])is:sh_no_reply(?=$|[\s)}])/gi,
    (match, lead: string | undefined) =>
      lead === undefined ? match : `${lead}from:me`,
  );
  const prefix = PROVIDER_SEARCH_PREFIX;
  if (
    !NEGATED_NO_REPLY_TERM.test(translated.replace(/"[^"]*"|'[^']*'/g, " "))
  ) {
    return `${prefix} ${translated}`;
  }
  // A negated term cannot be pushed down: the provider's `-from:me` means "no
  // message of mine anywhere in the conversation", while `-is:sh_no_reply`
  // means "the latest message that can carry a reply is not mine", so a
  // conversation holding an older sent message would be lost. Fetch a safe
  // candidate superset instead — the term is dropped from the provider request
  // and answered once, locally, by `rowSurvivesNoReplySearch`.
  const superset = noReplySupersetQuery(translated);
  // `null` means dropping the term leaves a branch with nothing left, i.e. the
  // query is a tautology; the base request is then already the superset.
  if (superset === null) return prefix;
  return `${prefix} ${superset}`;
}

/**
 * The query with its negated "No reply" terms removed, or `null` when removing
 * them leaves an OR branch with no terms at all (the query matches everything,
 * so only the base request is a safe superset).
 */
function noReplySupersetQuery(query: string): string | null {
  const tokens = query.match(SEARCH_QUERY_TOKEN) ?? [];
  const groups: string[][] = [[]];
  for (const token of tokens) {
    if (/^or$/i.test(token)) {
      groups.push([]);
      continue;
    }
    groups[groups.length - 1]!.push(token);
  }
  const kept = groups.map((group) =>
    group.filter(
      (token) => !NEGATED_NO_REPLY_TOKEN.test(token) && !/^and$/i.test(token),
    ),
  );
  if (kept.some((group) => group.length === 0)) return null;
  return kept.map((group) => group.join(" ")).join(" OR ");
}

/**
 * A provider page for `is:sh_no_reply` arrives narrowed by `from:me`, which
 * answers "any message from me". The filter itself means the latest message
 * that can carry a reply is mine, so the page is narrowed again here, branch by
 * branch of the query's own OR structure, and both paths agree.
 */
function narrowNoReplyRows(
  items: readonly InboxThreadItem[],
  query: string,
  meAddresses: readonly string[] = [],
): InboxThreadItem[] {
  if (!queryMentionsNoReply(query)) return [...items];
  return items.filter((item) =>
    rowSurvivesNoReplySearch(item, query, meAddresses),
  );
}

export function filterProviderDateResults(
  items: readonly InboxThreadItem[],
  query: string,
): InboxThreadItem[] {
  const terms = query.trim().split(/\s+/);
  const boundaries: { operator: string; time: number }[] = [];
  for (const term of terms) {
    const [, operator, value] =
      /^(before|after):(\d{4}[/-]\d{1,2}[/-]\d{1,2}|\d{1,2}\/\d{1,2}\/\d{4})$/i.exec(
        term,
      ) ?? [];
    const time = value ? parseMailSearchDate(value) : null;
    if (!operator || time === null) return [...items];
    boundaries.push({ operator: operator.toLowerCase(), time });
  }
  return items.filter((item) => {
    const dates = item.messageDatesByMessage;
    const labels = item.messageLabelIdsByMessage;
    if (
      !dates ||
      !labels ||
      dates.length !== item.messageCount ||
      labels.length !== dates.length ||
      dates.some((date) => !date || !Number.isFinite(Date.parse(date))) ||
      labels.some((value) => !value)
    )
      return true;
    const times = dates.flatMap((date, index) =>
      labels[index]!.includes("DRAFT") ? [] : [Date.parse(date!)],
    );
    if (!times.length) return true;
    const latest = Math.max(...times);
    return boundaries.every(({ operator, time }) =>
      operator === "before" ? latest < time : latest >= time,
    );
  });
}

function hasStructuredSearch(query: string) {
  const unquoted = query.replace(/"[^"]*"|'[^']*'/g, "");
  return /(?:^|[\s({-])(?:from|to|cc|bcc|label|l|in|is|has|category|filename|before|after|older|newer|older_than|newer_than):/i.test(
    unquoted,
  );
}

export function filterVisibleSearchItems(
  items: InboxThreadItem[],
  query: string,
  providerQuery: string,
  providerResults: boolean,
  pendingItems: readonly InboxThreadItem[] = [],
  pinnedDates?: ReadonlyMap<string, string>,
  providerAnswered = true,
  meAddresses: readonly string[] = [],
) {
  if (!providerResults || !query.trim()) {
    const filtered = filterInboxItems(items, query, Date.now(), meAddresses);
    return query.trim()
      ? filtered.filter(createLocalSearchVisibilityFilter(query))
      : filtered;
  }
  if (!providerAnswered || isInboxSearchPending(query.trim(), providerQuery))
    return mergeSearchRows({
      local: pendingItems,
      provider: null,
      ...(pinnedDates !== undefined ? { pinnedDates } : {}),
      providerDecides: false,
    });
  const provider = narrowNoReplyRows(
    filterProviderDateResults(items, query),
    query,
    meAddresses,
  );
  return pendingItems.length
    ? mergeSearchRows({
        local: pendingItems,
        provider,
        ...(pinnedDates !== undefined ? { pinnedDates } : {}),
        providerDecides: hasStructuredSearch(query),
      })
    : provider;
}

export function resolveVisibleInboxSearchItems({
  fallbackItems,
  hasLocalSearchResult,
  localSearchItems,
  providerResult,
  providerSearchQuery,
  queryText,
  sampleMode,
  retainedSortDates,
  meAddresses = [],
}: {
  fallbackItems: readonly InboxThreadItem[];
  hasLocalSearchResult: boolean;
  localSearchItems: readonly InboxThreadItem[];
  providerResult: InboxThreadsResult | null | undefined;
  providerSearchQuery: string;
  queryText: string;
  sampleMode: boolean;
  retainedSortDates?: ReadonlyMap<string, string>;
  meAddresses?: readonly string[];
}): InboxThreadItem[] {
  const local = hasLocalSearchResult ? localSearchItems : [];
  const localRows = () =>
    mergeSearchRows({
      local,
      provider: null,
      ...(retainedSortDates !== undefined
        ? { pinnedDates: retainedSortDates }
        : {}),
      providerDecides: false,
    });
  if (isInboxSearchPending(queryText.trim(), providerSearchQuery))
    return localRows();

  if (
    !sampleMode &&
    providerResult?.source === "gmail" &&
    providerResult.connection.status === "connected" &&
    providerSearchQuery === normalizeSearchQueryForMatching(queryText.trim())
  ) {
    const structured = hasStructuredSearch(queryText);
    return mergeSearchRows({
      local,
      provider: narrowNoReplyRows(
        structured
          ? filterProviderDateResults(providerResult.items, queryText)
          : providerResult.items,
        queryText,
        meAddresses,
      ),
      ...(retainedSortDates !== undefined
        ? { pinnedDates: retainedSortDates }
        : {}),
      providerDecides: structured,
    });
  }

  if (hasLocalSearchResult) return localRows();
  return filterInboxItems(
    [...fallbackItems],
    queryText,
    Date.now(),
    meAddresses,
  ).filter(createLocalSearchVisibilityFilter(queryText));
}
