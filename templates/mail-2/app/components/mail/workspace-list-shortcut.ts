import type { Dispatch, SetStateAction } from "react";

import {
  resolveInboxListRegionShortcut,
  toggleInboxFilter,
  toggleInboxSearchFilter,
} from "./inbox-keyboard";
import { isNoReplyFilterShortcut } from "./no-reply-filter";
import { folderSearchSeed } from "./search-state";
import { isStarredFilterShortcut } from "./starred-filter";
import type { InboxThreadItem } from "./types";
import { resolveWorkspaceFilterEligibility } from "./workspace-filter-eligibility";

export const SEARCH_FIELD_ID = "mail-workspace-search-input";

function focusSearchFieldWhenMounted(deadline = Date.now() + 1000) {
  if (typeof window === "undefined") return;
  window.requestAnimationFrame(() => {
    const field = document.getElementById(
      SEARCH_FIELD_ID,
    ) as HTMLTextAreaElement | null;
    if (field?.isConnected) {
      field.focus({ preventScroll: true });
      field.select();
    } else if (Date.now() < deadline) {
      focusSearchFieldWhenMounted(deadline);
    }
  });
}

export function handleWorkspaceListShortcut(
  event: KeyboardEvent,
  {
    editable,
    searchInput,
    destination,
    composeOpen,
    draftsFolderOpen,
    searchOpen,
    setQueryText,
    setSearchSuggestionsOpen,
    setSearchSuggestionSelected,
    updateParams,
    closeCommittedSearch,
    selectedItem,
    focusedItem,
    selectedRowItem,
    openLabelPicker,
    openMovePicker,
    startListSummary,
    threadId,
    folderId,
    activeSplitId,
    queryText,
    submitProviderSearch,
    setListFilters,
    filterMatcherKey,
    canFilterStarred,
    toggleStarred,
    toggleUnread,
    toggleImportant,
    canFilterNoReply,
    toggleNoReply,
    activePanel,
    rowSelectionActive = false,
    clearRowSelection,
    cancelSearchFocus,
    platform,
  }: {
    editable: boolean;
    searchInput: HTMLTextAreaElement | null;
    destination: "mail" | "calendar";
    composeOpen: boolean;
    draftsFolderOpen: boolean;
    searchOpen: boolean;
    setQueryText: Dispatch<SetStateAction<string>>;
    setSearchSuggestionsOpen: Dispatch<SetStateAction<boolean>>;
    setSearchSuggestionSelected: Dispatch<SetStateAction<boolean>>;
    updateParams: (
      updates: Record<string, string | null>,
      replace?: boolean,
      searchQuery?: string,
      flushSync?: boolean,
    ) => void;
    closeCommittedSearch?: () => void;
    selectedItem: InboxThreadItem | null;
    focusedItem?: InboxThreadItem | null;
    selectedRowItem?: InboxThreadItem | null;
    openLabelPicker: (thread: InboxThreadItem) => void;
    openMovePicker: (thread: InboxThreadItem) => void;
    startListSummary: (item: InboxThreadItem) => void;
    t: (key: string) => string;
    threadId: string | null;
    folderId: string | null;
    activeSplitId: string;
    queryText: string;
    submitProviderSearch: (query?: string) => void;
    setListFilters: Dispatch<SetStateAction<Record<string, string[]>>>;
    filterMatcherKey: string;
    canFilterStarred: boolean;
    toggleStarred: () => void;
    toggleUnread?: () => void;
    toggleImportant?: () => void;
    canFilterNoReply: boolean;
    toggleNoReply: () => void;
    activePanel?: string;
    rowSelectionActive?: boolean;
    clearRowSelection?: () => void;
    cancelSearchFocus?: () => void;
    platform?: "mac" | "other" | undefined;
  },
): boolean {
  const listShortcut = resolveInboxListRegionShortcut(event, {
    blocked: false,
    editable,
    searchField: event.target === searchInput,
    listRegion: destination === "mail" && !composeOpen && !draftsFolderOpen,
    platform,
  });
  if (listShortcut?.type === "toggle-search") {
    event.preventDefault();
    cancelSearchFocus?.();
    const seed = searchOpen || queryText ? "" : folderSearchSeed(folderId);
    if (seed) setQueryText(seed);
    // Entering search dismisses the settings panel first.
    const closeSettings =
      activePanel === "settings" ? { panel: null, panelReturn: null } : {};
    if (rowSelectionActive && !threadId && !event.metaKey && !event.ctrlKey) {
      clearRowSelection?.();
      if (searchOpen) {
        if (activePanel === "settings") updateParams(closeSettings);
        focusSearchFieldWhenMounted();
      } else {
        updateParams({ search: "1", ...closeSettings }, false, undefined, true);
      }
      return true;
    }
    // Already searching, the plain key selects the existing query rather than
    // leaving search; the modified form still toggles it closed.
    if (
      searchOpen &&
      searchInput &&
      !event.metaKey &&
      !event.ctrlKey &&
      !threadId
    ) {
      if (activePanel === "settings") updateParams(closeSettings);
      searchInput.focus();
      searchInput.select();
      return true;
    }
    if (threadId) {
      updateParams(
        { thread: null, search: "1", ...closeSettings },
        false,
        undefined,
        true,
      );
      focusSearchFieldWhenMounted();
      return true;
    }
    if (searchOpen) {
      setQueryText("");
      setSearchSuggestionsOpen(false);
      setSearchSuggestionSelected(false);
      if (closeCommittedSearch) closeCommittedSearch();
      else updateParams({ search: null });
    } else {
      updateParams({ search: "1", ...closeSettings }, false, undefined, true);
    }
    return true;
  }
  const listActionItem = focusedItem ?? selectedRowItem ?? selectedItem ?? null;
  if (listShortcut?.type === "open-label-picker" && listActionItem) {
    event.preventDefault();
    openLabelPicker(listActionItem);
    return true;
  }
  if (listShortcut?.type === "open-move-picker" && listActionItem) {
    event.preventDefault();
    openMovePicker(listActionItem);
    return true;
  }
  // H and Cmd/Ctrl+Shift+H are left unhandled here: MailWorkspace's reminder
  // handler opens the Remind me picker, and refuses any key already consumed.
  if (listShortcut?.type === "open-create-event" && listActionItem) {
    // The workspace owns the create-event dialog, so route the request through
    // a one-shot URL param instead of reaching across hooks.
    event.preventDefault();
    updateParams({ createEvent: "1" });
    return true;
  }
  if (
    listShortcut?.type === "summarize-conversation" &&
    listActionItem &&
    !threadId
  ) {
    // The thread pane owns "i" once a conversation is open (it toggles the
    // summary there), so the list binding only opens it.
    event.preventDefault();
    startListSummary(listActionItem);
    return true;
  }
  if (
    listShortcut?.type === "toggle-filter" &&
    listShortcut.filter !== "starred" &&
    !threadId &&
    folderId !== "snippets" &&
    folderId !== "knowledge-base"
  ) {
    const filter = listShortcut.filter;
    if (
      filter === "important" &&
      !resolveWorkspaceFilterEligibility({
        destination,
        composeOpen,
        draftsFolderOpen,
        threadId,
        folderId,
        splitId: activeSplitId,
        searchOpen,
        starredFilter: false,
      }).important
    )
      return true;
    event.preventDefault();
    const toggle = filter === "unread" ? toggleUnread : toggleImportant;
    if (toggle) {
      toggle();
    } else if (searchOpen) {
      const next = toggleInboxSearchFilter(queryText, filter);
      setQueryText(next);
      submitProviderSearch(next);
    } else {
      const name = filter.toUpperCase();
      setListFilters((current) => {
        const existing = current[filterMatcherKey] ?? [];
        return {
          ...current,
          [filterMatcherKey]: toggleInboxFilter(existing, name),
        };
      });
    }
    return true;
  }

  if (isStarredFilterShortcut(event, editable, canFilterStarred)) {
    event.preventDefault();
    toggleStarred();
    return true;
  }

  if (isNoReplyFilterShortcut(event, editable, canFilterNoReply)) {
    event.preventDefault();
    toggleNoReply();
    return true;
  }

  return false;
}
