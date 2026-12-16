import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";

import { toggleInboxFilter, toggleInboxSearchFilter } from "./inbox-keyboard";
import {
  NO_REPLY_FILTER_ID,
  NO_REPLY_SEARCH_TERM,
  toggleNoReplyListFilter,
  toggleNoReplySearchFilter,
} from "./no-reply-filter";
import { toggleStarredListFilter, toggleStarredSearch } from "./starred-filter";
import { resolveWorkspaceFilterEligibility } from "./workspace-filter-eligibility";

// The operators the list-filter commands write into the search field. Clear
// filter removes them without touching the reader's own terms.
const FILTER_OPERATOR_TOKENS = [
  "is:unread",
  "is:important",
  "is:starred",
  NO_REPLY_SEARCH_TERM,
] as const;

// toggle does: removing it must never eat the reader's text (`from:mel` is not
// `from:me`, and `is:unreadable` is not `is:unread`).
function filterOperatorPattern(token: string) {
  return new RegExp(`(^|[\\s({])${token}(?=$|[\\s)}])\\s*`, "i");
}

export function stripFilterOperators(query: string) {
  return FILTER_OPERATOR_TOKENS.reduce((current, token) => {
    const pattern = filterOperatorPattern(token);
    let next = current;
    while (pattern.test(next)) next = next.replace(pattern, "$1").trim();
    return next;
  }, query.trim());
}

export function useWorkspaceFilters({
  selectedAccountEmail,
  folderId,
  splitId,
  threadId,
  destination,
  composeOpen,
  draftsFolderOpen,
  searchOpen,
  queryText,
  setQueryText,
  submitProviderSearch,
  publishSearch,
  initialListFilters,
  writeListFilter,
}: {
  selectedAccountEmail: string;
  folderId: string | null;
  splitId: string;
  threadId: string | null;
  destination: "mail" | "calendar";
  composeOpen: boolean;
  draftsFolderOpen: boolean;
  searchOpen: boolean;
  queryText: string;
  setQueryText: Dispatch<SetStateAction<string>>;
  submitProviderSearch: (query?: string) => void;
  publishSearch?: (query: string, clearListFilters?: boolean) => unknown;
  /**
   * The list filters the workspace link asked for, already decoded into this
   * app's matcher values. A link can address a filtered list
   * (`/unread` beside a destination, or `filters=unread`), so these seed the
   * active matcher's entry instead of the link silently opening an unfiltered
   * view. A link without filters leaves whatever the reader chose alone, but it
   * re-arms the seed, so opening the same filtered link again applies its
   * filters again.
   *
   * The seed is identified by the destination it seeds as well as the filters it
   * asks for: `/home?folder=sent&filters=unread` and
   * `/home?folder=trash&filters=unread` are two destinations with the same
   * filter, and the second one has an entry of its own that the first must not
   * mark as already seeded. Within one destination the identity does not change,
   * so a filter the reader clears or toggles there stays cleared.
   */
  initialListFilters?: readonly string[] | undefined;
  writeListFilter?: (filter: string | null) => void;
}) {
  const [listFilters, setListFilters] = useState<Record<string, string[]>>({});
  const commitSearch = useCallback(
    (query: string, clearListFilters = false) => {
      if (publishSearch) {
        if (clearListFilters) publishSearch(query, true);
        else publishSearch(query);
      } else submitProviderSearch(query);
    },
    [publishSearch, submitProviderSearch],
  );
  const filterMatcherKey = `${selectedAccountEmail}:${folderId ?? splitId}`;
  const linkFilterSignature = initialListFilters?.length
    ? initialListFilters.join(",")
    : null;
  const seededLinkFiltersRef = useRef<string | null>(null);
  const starredFilter = (listFilters[filterMatcherKey] ?? []).includes(
    "STARRED",
  );
  const unreadFilter = (listFilters[filterMatcherKey] ?? []).includes("UNREAD");
  const importantFilter = (listFilters[filterMatcherKey] ?? []).includes(
    "IMPORTANT",
  );
  const noReplyFilter = (listFilters[filterMatcherKey] ?? []).includes(
    NO_REPLY_FILTER_ID,
  );
  // A filter toggled while a search is open writes its operator into the search
  // field instead of the per-matcher list state, so the view is filtered even
  // though no list filter is on. Clear filter has to see both, which is what the
  // original's own footer decides from: a filter is active either way.
  const searchFilterActive =
    searchOpen &&
    FILTER_OPERATOR_TOKENS.some((token) =>
      filterOperatorPattern(token).test(queryText),
    );
  const anyFilterActive =
    starredFilter ||
    unreadFilter ||
    importantFilter ||
    noReplyFilter ||
    searchFilterActive;

  const filterEligibility = resolveWorkspaceFilterEligibility({
    destination,
    composeOpen,
    draftsFolderOpen,
    threadId,
    folderId,
    splitId,
    searchOpen,
    starredFilter,
  });
  const canFilterUnread = filterEligibility.unread;
  const canFilterImportant = filterEligibility.important;
  const canFilterStarred = filterEligibility.starred;
  const canFilterNoReply = filterEligibility.noReply;
  // A link's filters are seeded through the same eligibility the filter
  // commands use: a view that refuses to toggle a filter must not be seeded with
  // it either, or the reader would see a filter they cannot clear. `ListFiltersEligible`
  // is the one place that decision is made.
  const listFilterEligible: Record<string, boolean> = {
    UNREAD: canFilterUnread,
    IMPORTANT: canFilterImportant,
    STARRED: canFilterStarred,
    [NO_REPLY_FILTER_ID]: canFilterNoReply,
  };
  useEffect(() => {
    if (writeListFilter) {
      const seedIdentity = `${filterMatcherKey}\u0000${linkFilterSignature ?? ""}`;
      if (seededLinkFiltersRef.current === seedIdentity) return;
      seededLinkFiltersRef.current = seedIdentity;
      const next = (initialListFilters ?? []).filter(
        (filter) => listFilterEligible[filter] === true,
      );
      setListFilters((current) => ({ ...current, [filterMatcherKey]: next }));
      return;
    }
    if (!linkFilterSignature) {
      // No filters in the link: the reader's own choice stays, and the seed is
      // re-armed so a link that does carry filters applies them again.
      seededLinkFiltersRef.current = null;
      return;
    }
    const seedIdentity = `${filterMatcherKey}\u0000${linkFilterSignature}`;
    if (seededLinkFiltersRef.current === seedIdentity) return;
    seededLinkFiltersRef.current = seedIdentity;
    const next = (initialListFilters ?? []).filter(
      (filter) => listFilterEligible[filter] === true,
    );
    setListFilters((current) => ({ ...current, [filterMatcherKey]: next }));
  }, [
    linkFilterSignature,
    filterMatcherKey,
    initialListFilters,
    canFilterUnread,
    canFilterImportant,
    canFilterStarred,
    canFilterNoReply,
    writeListFilter,
  ]);
  const toggleStarred = useCallback(() => {
    if (!canFilterStarred) return;
    if (searchOpen) {
      const next = toggleStarredSearch(queryText);
      setQueryText(next);
      commitSearch(next);
    } else {
      writeListFilter?.(starredFilter ? null : "starred");
      setListFilters((current) => ({
        ...current,
        [filterMatcherKey]: toggleStarredListFilter(
          current[filterMatcherKey] ?? [],
        ),
      }));
    }
  }, [
    canFilterStarred,
    starredFilter,
    writeListFilter,
    searchOpen,
    queryText,
    filterMatcherKey,
    commitSearch,
  ]);

  // Unread and Important are list filters with the same shape as the keyboard
  // shortcuts in `handleWorkspaceListShortcut`: in an open search they become an
  // `is:` operator, otherwise they toggle the per-folder list filter.
  const toggleListFilter = useCallback(
    (filter: "unread" | "important") => {
      if (!(filter === "unread" ? canFilterUnread : canFilterImportant)) return;
      if (searchOpen) {
        const next = toggleInboxSearchFilter(queryText, filter);
        setQueryText(next);
        commitSearch(next);
        return;
      }
      const name = filter.toUpperCase();
      writeListFilter?.(
        (filter === "unread" ? unreadFilter : importantFilter) ? null : filter,
      );
      setListFilters((current) => ({
        ...current,
        [filterMatcherKey]: toggleInboxFilter(
          current[filterMatcherKey] ?? [],
          name,
        ),
      }));
    },
    [
      canFilterUnread,
      canFilterImportant,
      unreadFilter,
      importantFilter,
      writeListFilter,
      searchOpen,
      queryText,
      filterMatcherKey,
      commitSearch,
      setListFilters,
    ],
  );
  const toggleUnread = useCallback(
    () => toggleListFilter("unread"),
    [toggleListFilter],
  );
  // No reply narrows the list the same two ways: an operator while a search is
  // open, the per-matcher list filter otherwise.
  const toggleNoReply = useCallback(() => {
    if (!canFilterNoReply) return;
    if (searchOpen) {
      const next = toggleNoReplySearchFilter(queryText);
      setQueryText(next);
      commitSearch(next);
      return;
    }
    writeListFilter?.(noReplyFilter ? null : "noreply");
    setListFilters((current) => ({
      ...current,
      [filterMatcherKey]: toggleNoReplyListFilter(
        current[filterMatcherKey] ?? [],
      ),
    }));
  }, [
    canFilterNoReply,
    noReplyFilter,
    writeListFilter,
    searchOpen,
    queryText,
    filterMatcherKey,
    commitSearch,
  ]);
  // filter commands put in an open search, so the view returns to the
  // unfiltered list it was before.
  const clearFilters = useCallback(() => {
    if (!searchOpen) writeListFilter?.(null);
    setListFilters((current) =>
      current[filterMatcherKey]?.length
        ? { ...current, [filterMatcherKey]: [] }
        : current,
    );
    if (!searchOpen) return;
    const cleared = stripFilterOperators(queryText);
    if (cleared === queryText) {
      writeListFilter?.(null);
      return;
    }
    setQueryText(cleared);
    if (!publishSearch) writeListFilter?.(null);
    commitSearch(cleared, true);
  }, [
    filterMatcherKey,
    queryText,
    searchOpen,
    commitSearch,
    publishSearch,
    writeListFilter,
  ]);
  const toggleImportant = useCallback(
    () => toggleListFilter("important"),
    [toggleListFilter],
  );

  return {
    filterMatcherKey,
    starredFilter,
    unreadFilter,
    importantFilter,
    noReplyFilter,
    anyFilterActive,
    canFilterStarred,
    canFilterUnread,
    canFilterImportant,
    canFilterNoReply,
    toggleStarred,
    toggleUnread,
    toggleImportant,
    toggleNoReply,
    clearFilters,
    setListFilters,
  };
}
