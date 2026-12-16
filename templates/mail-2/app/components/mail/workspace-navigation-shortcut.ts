import type { Dispatch, SetStateAction } from "react";

import type { GmailDraftListItem } from "../../../server/lib/gmail-draft-list";
import { isInboxSplitId } from "../../../shared/inbox-threads";
import type { useMailLocalInbox } from "../../hooks/use-mail-local-inbox";
import { isInsideKeyOverlay } from "../../lib/key-dispatcher";
import { prioritizeCachedSplitPaint } from "../../lib/mail-navigation-pause";
import {
  EMPTY_INBOX_ROW_SELECTION,
  getInboxEscapeAction,
  getInboxLetterNavigationDirection,
  reduceInboxRowSelection,
  type InboxRowSelection,
} from "./inbox-keyboard";
import { getMailTabSequence } from "./mail-navigation-state";
import { focusMailSettingsTrigger } from "./mail-settings-focus";
import { navigateToSplit } from "./navigate-to-split";
import type { InboxSplit, InboxThreadItem } from "./types";

export function handleWorkspaceNavigationShortcut(
  event: KeyboardEvent,
  {
    searchInput,
    draftsFolderOpen,
    moveDraftSelection,
    moveSelection,
    editable,
    command,
    destination,
    threadId,
    composeOpen,
    setLabelPaneOpen,
    setKeyboardHelpOpen,
    updateParams,
    askAiOpen,
    listKeyboardFocused,
    selectedDraftId,
    toggleDraftSelection,
    selectedId,
    setSelectedForAction,
    drafts,
    openGmailDraft,
    filteredItems,
    openItem,
    selectedDraftIds,
    setSelectedDraftIds,
    discardSelectedDrafts,
    selectedForAction,
    queryText,
    searchOpen,
    setListKeyboardFocused,
    setQueryText,
    clearCommittedSearch,
    exitCommittedSearch,
    splits,
    activeSplitId,
    modsOn,
    store,
    draftSelection,
    setDraftSelection,
    visibleDraftIds,
    focusInboxItem,
    focusDraftItem,
    canEditMail,
    dataSource,
    onBulkAction,
    onBulkLabels,
    activePanel,
    returnPanel = "contact",
    closeCompose,
    filtersActive,
    clearFilters,
    goHome,
    goMenuOpen = false,
  }: {
    searchInput: HTMLTextAreaElement | null;
    draftsFolderOpen: boolean;
    moveDraftSelection: (
      direction: 1 | -1,
      initialHighlight?: boolean,
      startId?: string,
    ) => void;
    moveSelection: (
      direction: 1 | -1,
      initialHighlight?: boolean,
      startId?: string,
    ) => void;
    editable: boolean;
    command: boolean;
    destination: "mail" | "calendar";
    threadId: string | null;
    composeOpen: boolean;
    setLabelPaneOpen: Dispatch<SetStateAction<boolean>>;
    setKeyboardHelpOpen: Dispatch<SetStateAction<boolean>>;
    updateParams: (
      updates: Record<string, string | null>,
      replace?: boolean,
      searchQuery?: string,
      flushSync?: boolean,
    ) => void;
    askAiOpen: boolean;
    listKeyboardFocused: boolean;
    selectedDraftId: string | null;
    toggleDraftSelection: (draftId: string) => void;
    selectedId: string | null;
    setSelectedForAction: Dispatch<SetStateAction<InboxRowSelection>>;
    drafts: GmailDraftListItem[] | undefined;
    openGmailDraft: (draft: GmailDraftListItem) => void;
    filteredItems: InboxThreadItem[];
    openItem: (item: InboxThreadItem, replace?: boolean) => void;
    selectedDraftIds: Set<string>;
    setSelectedDraftIds: Dispatch<SetStateAction<Set<string>>>;
    selectedForAction: InboxRowSelection;
    queryText: string;
    searchOpen: boolean;
    setListKeyboardFocused: Dispatch<SetStateAction<boolean>>;
    setQueryText: Dispatch<SetStateAction<string>>;
    clearCommittedSearch?: () => void;
    exitCommittedSearch?: () => void;
    splits: InboxSplit[];
    activeSplitId: string;
    modsOn?: boolean;
    store: ReturnType<typeof useMailLocalInbox>["store"];
    draftSelection?: InboxRowSelection;
    setDraftSelection?: Dispatch<SetStateAction<InboxRowSelection>>;
    visibleDraftIds?: string[];
    focusInboxItem?: (
      id: string,
      options?: { keyboardNavigation?: boolean },
    ) => void;
    focusDraftItem?: (id: string) => void;
    canEditMail?: boolean;
    dataSource?: "sample" | "gmail" | undefined;
    onBulkAction?: (key: "e" | "s" | "u", restore?: boolean) => void;
    onBulkLabels?: () => void;
    activePanel?: string;
    returnPanel?: string;
    /** Saves and closes the open composer so leaving its thread never strands `compose=1`. */
    closeCompose?: () => void;
    filtersActive?: boolean;
    clearFilters?: () => void;
    /** Opens the account home list; set only while a folder or label view is showing. */
    goHome?: (() => void) | undefined;
    discardSelectedDrafts?: ((draftIds: string[]) => void) | undefined;
    goMenuOpen?: boolean | undefined;
  },
): void {
  if (event.key === "ArrowDown" && searchInput === event.target) {
    event.preventDefault();
    if (draftsFolderOpen) moveDraftSelection(1);
    else moveSelection(1);
    return;
  }

  if (
    command &&
    !editable &&
    !event.altKey &&
    event.shiftKey &&
    draftsFolderOpen &&
    !composeOpen &&
    discardSelectedDrafts &&
    selectedDraftIds.size > 0 &&
    (event.code === "Comma" ||
      event.code === "Period" ||
      event.key === "," ||
      event.key === "<" ||
      event.key === "." ||
      event.key === ">")
  ) {
    event.preventDefault();
    discardSelectedDrafts([...selectedDraftIds]);
    return;
  }

  if (
    command &&
    !editable &&
    !event.altKey &&
    (event.key === "?" || (event.key === "/" && event.shiftKey))
  ) {
    event.preventDefault();
    setKeyboardHelpOpen(true);
    return;
  }

  const target =
    typeof Element !== "undefined" && event.target instanceof Element
      ? event.target
      : null;
  const defaultListFocus = activePanel !== "settings";
  const rowSelector = draftsFolderOpen
    ? ".mail-draft-row-shell"
    : ".mail-density-list, .compiled-inbox-list";
  const listRegion =
    destination === "mail" &&
    !threadId &&
    !composeOpen &&
    !isInsideKeyOverlay(event.target) &&
    (listKeyboardFocused ||
      defaultListFocus ||
      Boolean(target?.closest(rowSelector)));

  if (
    command &&
    !editable &&
    !event.altKey &&
    !event.shiftKey &&
    listRegion &&
    !draftsFolderOpen &&
    (event.key === "ArrowDown" || event.key === "ArrowUp")
  ) {
    event.preventDefault();
    const direction = event.key === "ArrowDown" ? 1 : -1;
    const item = filteredItems[direction === 1 ? filteredItems.length - 1 : 0];
    if (item) moveSelection(direction, false, item.threadId);
    return;
  }

  if (editable || event.altKey || command) return;

  const focusedDraftId = target
    ?.closest(".mail-draft-row-shell")
    ?.querySelector<HTMLElement>("[data-mail-draft-id]")?.dataset.mailDraftId;
  const focusedVisibleDraftId =
    focusedDraftId &&
    (!visibleDraftIds || visibleDraftIds.includes(focusedDraftId))
      ? focusedDraftId
      : undefined;
  const stepDraftSelection = (direction: 1 | -1) => {
    if (focusedVisibleDraftId) {
      moveDraftSelection(direction, false, focusedVisibleDraftId);
    } else {
      moveDraftSelection(direction);
    }
  };
  const key = event.key.toLowerCase();
  const isListNavigationKey = key === "j" || key === "k";
  const letterNavigationDirection = getInboxLetterNavigationDirection(key);
  if (
    isListNavigationKey &&
    !event.shiftKey &&
    letterNavigationDirection !== null &&
    destination === "mail" &&
    !composeOpen &&
    !target?.closest('[role="menu"], [role="dialog"]')
  ) {
    event.preventDefault();
    if (draftsFolderOpen) stepDraftSelection(letterNavigationDirection);
    else moveSelection(letterNavigationDirection);
    return;
  }

  const nonRowControl =
    Boolean(target?.closest("button, a, [role=button], [role=checkbox]")) &&
    !target?.closest(".mail-row-hit, .mail-draft-row-hit");
  const focusedInboxId = target
    ?.closest(".mail-row-shell, .compiled-inbox-row")
    ?.getAttribute("data-mail-thread-id");
  const selectedVisibleCount = filteredItems.filter((item) =>
    selectedForAction.selectedThreadIds.has(item.threadId),
  ).length;
  const inboxHighlightId =
    filteredItems.find((item) => item.threadId === focusedInboxId)?.threadId ??
    filteredItems.find(
      (item) => item.threadId === selectedId || item.id === selectedId,
    )?.threadId ??
    (listRegion ? filteredItems[0]?.threadId : undefined);
  const draftHighlightId =
    visibleDraftIds?.find((id) => id === focusedDraftId) ??
    visibleDraftIds?.find((id) => id === selectedDraftId) ??
    (listRegion ? visibleDraftIds?.[0] : undefined);

  if (
    event.key === "ArrowLeft" &&
    destination === "mail" &&
    !threadId &&
    !composeOpen
  ) {
    event.preventDefault();
    setLabelPaneOpen(true);
    return;
  }

  if (event.key === "?" || (event.code === "Slash" && event.shiftKey)) {
    event.preventDefault();
    if (!askAiOpen) updateParams({ askAi: "1" });
    return;
  }

  const rangeDirection = event.shiftKey
    ? ((isListNavigationKey ? letterNavigationDirection : null) ??
      (event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : null))
    : null;
  if (listRegion && rangeDirection !== null) {
    if (
      draftsFolderOpen &&
      draftHighlightId &&
      draftSelection &&
      setDraftSelection &&
      visibleDraftIds
    ) {
      const next = reduceInboxRowSelection(draftSelection, {
        type: "extend",
        threadId: draftHighlightId,
        direction: rangeDirection,
        orderedThreadIds: visibleDraftIds,
      });
      event.preventDefault();
      setDraftSelection(next);
      if (next.focusThreadId) {
        updateParams({ selectedDraft: next.focusThreadId }, true);
        focusDraftItem?.(next.focusThreadId);
      }
      return;
    }
    if (!draftsFolderOpen && inboxHighlightId) {
      const next = reduceInboxRowSelection(selectedForAction, {
        type: "extend",
        threadId: inboxHighlightId,
        direction: rangeDirection,
        orderedThreadIds: filteredItems.map((item) => item.threadId),
      });
      event.preventDefault();
      setSelectedForAction(next);
      if (next.focusThreadId) {
        // Commit the cursor with the selection. Focusing the row must not
        // start a second navigation for the same key.
        updateParams({ selected: next.focusThreadId }, true, undefined, true);
        focusInboxItem?.(next.focusThreadId, { keyboardNavigation: true });
      }
      return;
    }
  }
  if (
    !event.shiftKey &&
    listRegion &&
    !draftsFolderOpen &&
    canEditMail &&
    selectedVisibleCount
  ) {
    const key = event.key.toLowerCase();
    if (key === "l" && dataSource === "gmail" && onBulkLabels) {
      event.preventDefault();
      onBulkLabels();
      return;
    }
    if ((key === "e" || key === "s" || key === "u") && onBulkAction) {
      event.preventDefault();
      onBulkAction(key, false);
      return;
    }
  }
  if (
    event.shiftKey &&
    event.key.toLowerCase() === "e" &&
    listRegion &&
    !draftsFolderOpen &&
    canEditMail &&
    selectedVisibleCount &&
    onBulkAction
  ) {
    event.preventDefault();
    onBulkAction("e", true);
    return;
  }
  if (event.shiftKey && event.key !== "Tab") return;
  if (
    letterNavigationDirection !== null &&
    !isListNavigationKey &&
    listRegion
  ) {
    event.preventDefault();
    if (draftsFolderOpen) stepDraftSelection(letterNavigationDirection);
    else moveSelection(letterNavigationDirection);
    return;
  }

  if (event.key === "ArrowDown" && listRegion) {
    event.preventDefault();
    if (draftsFolderOpen) stepDraftSelection(1);
    else moveSelection(1);
    return;
  }

  if (event.key === "ArrowUp" && listRegion) {
    event.preventDefault();
    if (draftsFolderOpen) stepDraftSelection(-1);
    else moveSelection(-1);
    return;
  }

  if (
    draftsFolderOpen &&
    event.key.toLowerCase() === "x" &&
    listRegion &&
    draftHighlightId
  ) {
    event.preventDefault();
    toggleDraftSelection(draftHighlightId);
    if (selectedDraftId !== draftHighlightId) {
      setListKeyboardFocused(true);
      updateParams({ selectedDraft: draftHighlightId }, true);
      focusDraftItem?.(draftHighlightId);
    }
    return;
  }

  if (
    event.key.toLowerCase() === "x" &&
    !threadId &&
    listRegion &&
    inboxHighlightId
  ) {
    event.preventDefault();
    setSelectedForAction((current) =>
      reduceInboxRowSelection(current, {
        type: "toggle",
        threadId: inboxHighlightId,
        orderedThreadIds: filteredItems.map((item) => item.threadId),
      }),
    );
    if (selectedId !== inboxHighlightId) {
      setListKeyboardFocused(true);
      updateParams({ selected: inboxHighlightId }, true);
      focusInboxItem?.(inboxHighlightId);
    }
    return;
  }

  if (
    draftsFolderOpen &&
    listRegion &&
    !threadId &&
    !event.repeat &&
    !nonRowControl &&
    ["enter", "o"].includes(event.key.toLowerCase())
  ) {
    const draft = drafts?.find((row) => row.draftId === draftHighlightId);
    if (draft) {
      event.preventDefault();
      openGmailDraft(draft);
    }
    return;
  }

  if (
    ["enter", "o"].includes(event.key.toLowerCase()) &&
    !event.repeat &&
    listRegion &&
    !nonRowControl
  ) {
    const item = filteredItems.find((row) => row.threadId === inboxHighlightId);
    if (item) {
      event.preventDefault();
      openItem(item);
    }
    return;
  }

  if (
    event.key === "Escape" ||
    (event.key === "Backspace" && listRegion && !threadId)
  ) {
    if (
      event.key === "Escape" &&
      (event.defaultPrevented ||
        (typeof document !== "undefined" &&
          document.querySelector(
            '[data-agent-native-composer-popover], [role="dialog"], [role="alertdialog"], [role="menu"]',
          ) !== null))
    ) {
      return;
    }
    if (draftsFolderOpen && selectedDraftIds.size > 0) {
      event.preventDefault();
      setSelectedDraftIds(new Set());
      return;
    }
    // Escape in the list regions hides the settings pane (HideSettingsMenu); a dialog or menu
    // opened from the pane takes its own Escape first.
    if (event.key === "Escape" && activePanel === "settings") {
      event.preventDefault();
      const fromSettingsPane =
        event.target instanceof Element &&
        event.target.closest(".mail-context-panel") !== null;
      updateParams({
        panel: fromSettingsPane ? returnPanel : null,
        panelReturn: null,
      });
      focusMailSettingsTrigger();
      return;
    }
    const escapeAction = getInboxEscapeAction({
      threadOpen: Boolean(threadId),
      actionSelected: selectedVisibleCount > 0,
      queryPresent: Boolean(queryText),
      searchOpen,
      askAiOpen,
      filtersActive: Boolean(filtersActive) && listRegion,
      offHome: Boolean(goHome) && listRegion && activePanel !== "settings",
    });

    if (escapeAction === "reset-list") {
      // home list.
      if (filtersActive) clearFilters?.();
      goHome?.();
    } else if (escapeAction === "close-thread") {
      setSelectedForAction(EMPTY_INBOX_ROW_SELECTION);
      setListKeyboardFocused(false);
      if (composeOpen) {
        closeCompose?.();
        // Committed synchronously: the composer and the thread leave on this
        // keypress, not after the router's deferred render (the draft save
        // keeps the main thread busy; DAILY-F9-ESC2-LINGER-1118).
        updateParams(
          {
            thread: null,
            selected: threadId,
            compose: null,
            draftId: null,
            selectedDraft: null,
          },
          true,
          undefined,
          true,
        );
      } else updateParams({ thread: null, selected: threadId });
      if (threadId) {
        setListKeyboardFocused(true);
        focusInboxItem?.(threadId, { keyboardNavigation: true });
      }
    } else if (escapeAction === "clear-selection") {
      setSelectedForAction((current) =>
        reduceInboxRowSelection(current, { type: "clear" }),
      );
    } else if (escapeAction === "clear-query") {
      setQueryText("");
      if (clearCommittedSearch) clearCommittedSearch();
      else updateParams({ search: null });
    } else if (escapeAction === "close-search") {
      if (exitCommittedSearch) exitCommittedSearch();
      else updateParams({ search: null });
    } else if (escapeAction === "close-ask-ai") {
      updateParams({ askAi: "0" });
    }
    return;
  }

  // An open conversation owns Tab: there it moves focus through the reader
  // instead of cycling splits, which would close the thread the user is reading
  // (CEN-mail-2-027).
  if (
    destination === "mail" &&
    event.key === "Tab" &&
    threadId === null &&
    !composeOpen &&
    activePanel !== "settings" &&
    splits.length > 0
  ) {
    if (goMenuOpen) return;
    const target = event.target;
    // This shortcut is registered by region, so it fires from anywhere on screen that is not an
    // editable field (which returns earlier) and not an open menu, popover or dialog. The old rule
    // required document.activeElement to be body, so clicking the header, the tab row, a list row,
    // the side rail or a toolbar button left Tab doing the browser default. InboxSurface's own Tab
    // handling was narrower still. One rule now.
    const insideOverlay =
      target instanceof Element &&
      target.closest(
        '[role="menu"], [role="dialog"], [role="listbox"], [data-radix-popper-content-wrapper]',
      ) !== null;
    if (insideOverlay) return;
    // When search is open, Tab keeps its normal focus movement, and Shift+Tab refocuses the search
    // bar instead of cycling.
    if (searchOpen) {
      if (event.shiftKey && searchInput) {
        event.preventDefault();
        searchInput.focus();
        searchInput.select();
      }
      return;
    }
    event.preventDefault();
    const splitFromUrl = new URLSearchParams(window.location.search).get(
      "split",
    );
    const currentSplitId =
      isInboxSplitId(splitFromUrl) &&
      splits.some((split) => split.id === splitFromUrl)
        ? splitFromUrl
        : activeSplitId;
    const tabs = getMailTabSequence(splits, modsOn);
    const index = tabs.findIndex((split) => split.id === currentSplitId);
    const direction = event.shiftKey ? -1 : 1;
    const nextIndex =
      index < 0
        ? direction === 1
          ? 0
          : tabs.length - 1
        : (index + direction + tabs.length) % tabs.length;
    const nextSplit = tabs[nextIndex];
    if (nextSplit === undefined) return;
    const fromHeader =
      target instanceof Element &&
      target.closest("[data-split-header], .inbox-surface__header");
    prioritizeCachedSplitPaint(store, nextSplit.id);
    setSelectedForAction(EMPTY_INBOX_ROW_SELECTION);
    navigateToSplit(updateParams, nextSplit.id);
    // Keep list-origin Tab in the list so the next Enter opens the highlight.
    if (fromHeader) {
      window.dispatchEvent(
        new CustomEvent("mail:split-cycled", {
          detail: { splitId: nextSplit.id },
        }),
      );
    }
    return;
  }
}
