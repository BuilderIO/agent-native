import type { InboxThreadItem } from "../../../shared/inbox-threads.js";
import {
  parseMailSearchQuery,
  type SearchNode,
} from "../../../shared/mail-search-expression.js";
import {
  createMailSearchIndex,
  searchMailSearchIndex,
  type MailSearchIndex,
} from "../../../shared/mail-search-index.js";
import { MAIL_SEARCH_IS_VALUES } from "../../../shared/mail-search-message-labels.js";

// Labels a plain query never reaches; a query that names one opts back in.
const ALWAYS_HIDDEN_LABELS = ["CHAT"];
const OPT_IN_HIDDEN_LABELS = ["SPAM", "TRASH"];
const FOLDER_OPERATOR_FIELDS = new Set(["in", "label", "l", "is"]);
const HIDDEN_FOLDER_VALUES = new Set(["anywhere", "all", "spam", "trash"]);
const FOLDER_PARSE_OPTIONS = {
  isValues: new Set([
    ...MAIL_SEARCH_IS_VALUES,
    "draft",
    "drafts",
    "spam",
    "trash",
    "anywhere",
    "all",
  ]),
  lowercaseValues: true,
} as const;

function hasLabel(item: InboxThreadItem, names: readonly string[]) {
  return item.labels.some((label) => names.includes(label.toUpperCase()));
}

function hasPositiveFolderTerm(
  query: string,
  values: ReadonlySet<string>,
): boolean {
  const root = parseMailSearchQuery(query, FOLDER_PARSE_OPTIONS);
  if (!root) return false;
  const visit = (node: SearchNode, negated: boolean): boolean => {
    if (node.kind === "group") {
      const nextNegated = node.negated ? !negated : negated;
      return node.children.some((child) => visit(child, nextNegated));
    }
    const isNegated = node.term.excluded ? !negated : negated;
    if (
      isNegated ||
      !node.term.field ||
      !FOLDER_OPERATOR_FIELDS.has(node.term.field)
    ) {
      return false;
    }
    return values.has(node.term.value.toLowerCase());
  };
  return visit(root, false);
}

export function isStandaloneDraftItem(item: InboxThreadItem): boolean {
  if (!hasLabel(item, ["DRAFT"])) return false;
  if (
    Array.isArray(item.messageLabelIdsByMessage) &&
    item.messageLabelIdsByMessage.length > 0 &&
    item.messageLabelIdsByMessage.every((labels): labels is string[] =>
      Array.isArray(labels),
    )
  ) {
    return item.messageLabelIdsByMessage.every((labels) =>
      labels.some((label) => label.toUpperCase() === "DRAFT"),
    );
  }
  return !hasLabel(item, ["INBOX", "SENT"]) && item.messageCount <= 1;
}

function itemTime(item: InboxThreadItem) {
  const time = Date.parse(item.date);
  return Number.isFinite(time) ? time : 0;
}

export function searchActivityTime(item: InboxThreadItem): number {
  let time = itemTime(item);
  const dates = item.messageDatesByMessage;
  if (Array.isArray(dates)) {
    for (const value of dates) {
      const parsed = value ? Date.parse(value) : NaN;
      if (Number.isFinite(parsed) && parsed > time) time = parsed;
    }
  }
  return time;
}

const cachedPools = new WeakMap<
  ReadonlyMap<string, readonly InboxThreadItem[]>,
  readonly InboxThreadItem[]
>();
const cachedIndexes = new WeakMap<
  readonly InboxThreadItem[],
  MailSearchIndex
>();

/** One entry per conversation across every cached list, freshest copy wins. */
export function cachedSearchPool(
  lists: ReadonlyMap<string, readonly InboxThreadItem[]>,
): readonly InboxThreadItem[] {
  const existingPool = cachedPools.get(lists);
  if (existingPool) return existingPool;
  const pool = new Map<string, InboxThreadItem>();
  const times = new Map<string, number>();
  for (const items of lists.values()) {
    for (const item of items) {
      const existing = pool.get(item.threadId);
      if (!existing) {
        pool.set(item.threadId, item);
        continue;
      }
      let existingTime = times.get(item.threadId);
      if (existingTime === undefined) {
        existingTime = itemTime(existing);
        times.set(item.threadId, existingTime);
      }
      const nextTime = itemTime(item);
      if (nextTime > existingTime) {
        pool.set(item.threadId, item);
        times.set(item.threadId, nextTime);
      }
    }
  }
  const items = [...pool.values()].map((item) => {
    const time = searchActivityTime(item);
    return time === itemTime(item)
      ? item
      : { ...item, date: new Date(time).toISOString() };
  });
  cachedPools.set(lists, items);
  return items;
}

export function createCachedSearchIndex(
  lists: ReadonlyMap<string, readonly InboxThreadItem[]>,
): MailSearchIndex {
  const pool = cachedSearchPool(lists);
  const existing = cachedIndexes.get(pool);
  if (existing) return existing;
  const index = createMailSearchIndex(
    pool.filter((item) => !hasLabel(item, ALWAYS_HIDDEN_LABELS)),
  );
  cachedIndexes.set(pool, index);
  return index;
}

function namesHiddenFolder(query: string) {
  return hasPositiveFolderTerm(query, HIDDEN_FOLDER_VALUES);
}

export function createLocalSearchVisibilityFilter(
  query: string,
): (item: InboxThreadItem) => boolean {
  const showHidden = namesHiddenFolder(query);
  return (item) =>
    !hasLabel(item, ALWAYS_HIDDEN_LABELS) &&
    (showHidden || !hasLabel(item, OPT_IN_HIDDEN_LABELS));
}

export function isVisibleInLocalSearch(
  item: InboxThreadItem,
  query: string,
): boolean {
  return createLocalSearchVisibilityFilter(query)(item);
}

/** Newest-first rows from the cached index for one raw query, synchronously. */
export function searchCachedMail(
  index: MailSearchIndex,
  query: string,
  meAddresses: readonly string[] = [],
): InboxThreadItem[] {
  if (!query.trim()) return [];
  if (!parseMailSearchQuery(query, FOLDER_PARSE_OPTIONS)) return [];
  const isVisible = createLocalSearchVisibilityFilter(query);
  const matched = searchMailSearchIndex(
    index,
    query,
    Date.now(),
    meAddresses,
  ).filter(isVisible);
  const stamped = matched.map((item) => {
    const time = searchActivityTime(item);
    return {
      item:
        time === itemTime(item)
          ? item
          : { ...item, date: new Date(time).toISOString() },
      time,
    };
  });
  stamped.sort((a, b) => b.time - a.time);
  return stamped.map((entry) => entry.item);
}

/**
 * Local rows first, provider rows folded in. A row keeps the date it was first
 * shown with, so a provider answer adds rows without shuffling the ones on
 * screen. When the provider answers a structured query its set is the truth:
 * local rows it does not return are dropped, survivors keep their place.
 */
export function mergeSearchRows({
  local,
  provider,
  pinnedDates,
  providerDecides,
}: {
  local: readonly InboxThreadItem[];
  provider: readonly InboxThreadItem[] | null;
  pinnedDates?: ReadonlyMap<string, string>;
  providerDecides: boolean;
}): InboxThreadItem[] {
  const merged = new Map<string, InboxThreadItem>();
  const localById = new Map(local.map((item) => [item.threadId, item]));
  if (provider && providerDecides) {
    for (const item of provider) {
      const seen = localById.get(item.threadId);
      merged.set(item.threadId, seen ? { ...item, date: seen.date } : item);
    }
  } else {
    for (const item of local) merged.set(item.threadId, item);
    for (const item of provider ?? []) {
      const seen = merged.get(item.threadId);
      merged.set(item.threadId, seen ? { ...item, date: seen.date } : item);
    }
  }
  const stamped = [...merged.values()].map((item) => {
    const pinned = pinnedDates?.get(item.threadId);
    const pinnedTime = pinned ? Date.parse(pinned) : NaN;
    return {
      item,
      time: Math.max(
        Number.isFinite(pinnedTime) ? pinnedTime : 0,
        searchActivityTime(item),
      ),
    };
  });
  stamped.sort((a, b) => b.time - a.time);
  return stamped.map((entry) => entry.item);
}
