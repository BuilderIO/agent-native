import { startTransition } from "react";
import type {
  Dispatch,
  MutableRefObject,
  RefObject,
  SetStateAction,
} from "react";

import {
  EMPTY_INBOX_ROW_SELECTION,
  reduceInboxRowSelection,
  type InboxRowSelection,
} from "./inbox-keyboard";
import type { InboxListProps } from "./InboxList";
import { writeSelectedMailSplit } from "./mail-navigation-state";
import { navigateToSplit } from "./navigate-to-split";
import type { InboxThreadItem } from "./types";

export function createWorkspaceInboxActions({
  setListKeyboardFocused,
  updateParams,
  setQueryText,
  setSelectedFolderQuery,
  setSelectedForAction,
  setSearchSuggestionsOpen,
  setSearchSuggestionSelected,
  prioritizeSplitPaint,
  openItem,
  threadOpen = false,
  activeSplitId,
  pendingSplitIdRef,
  pendingSplitItemsRef,
  filteredItems,
  commandStartsUnhighlightedRef,
  setCommandThread,
  setCommandOpen,
}: {
  setListKeyboardFocused: Dispatch<SetStateAction<boolean>>;
  updateParams: (
    updates: Record<string, string | null>,
    replace?: boolean,
    searchQuery?: string,
    flushSync?: boolean,
  ) => void;
  setQueryText: Dispatch<SetStateAction<string>>;
  setSelectedFolderQuery: Dispatch<SetStateAction<string | null>>;
  setSelectedForAction: Dispatch<SetStateAction<InboxRowSelection>>;
  setSearchSuggestionsOpen: Dispatch<SetStateAction<boolean>>;
  setSearchSuggestionSelected: Dispatch<SetStateAction<boolean>>;
  prioritizeSplitPaint: (splitId: string) => void;
  openItem: (item: InboxThreadItem, replace?: boolean) => void;
  threadOpen?: boolean;
  activeSplitId: string;
  pendingSplitIdRef: MutableRefObject<string | null>;
  pendingSplitItemsRef: MutableRefObject<InboxThreadItem[] | null>;
  filteredItems: InboxThreadItem[];
  commandStartsUnhighlightedRef: RefObject<boolean>;
  setCommandThread: Dispatch<SetStateAction<InboxThreadItem | null>>;
  setCommandOpen: Dispatch<SetStateAction<boolean>>;
}): Pick<
  InboxListProps,
  | "onRowFocus"
  | "onLabelClick"
  | "onAutoLabelClick"
  | "onSplitChange"
  | "onOpen"
  | "onClearSelection"
  | "onSelectAll"
  | "onOpenSelectionCommand"
  | "onToggleSelect"
  | "onOpenCommand"
> {
  const isPendingSplitItem = (item: InboxThreadItem) => {
    const pendingSplitId = pendingSplitIdRef.current;
    if (pendingSplitId === null) return false;
    if (
      pendingSplitId !== activeSplitId ||
      filteredItems === pendingSplitItemsRef.current ||
      !filteredItems.some(
        (visibleItem) => visibleItem.threadId === item.threadId,
      )
    )
      return true;
    pendingSplitIdRef.current = null;
    pendingSplitItemsRef.current = null;
    return false;
  };

  // One label-navigation behaviour for the display label and the auto-label chips: open that
  // label's own view without opening the conversation the chip sits on.
  const openLabel = (labelText: string) => {
    setQueryText("");
    setSelectedFolderQuery(null);
    setSelectedForAction(EMPTY_INBOX_ROW_SELECTION);
    setListKeyboardFocused(true);
    setSearchSuggestionsOpen(false);
    setSearchSuggestionSelected(false);
    updateParams(
      {
        folder: `label:${labelText}`,
        selected: null,
        thread: null,
        search: null,
        filters: null,
      },
      false,
    );
  };
  return {
    onRowFocus: (item) => {
      if (isPendingSplitItem(item)) return;
      if (
        document.activeElement instanceof HTMLElement &&
        document.activeElement.hasAttribute("data-mail-keyboard-navigation")
      )
        return;
      setListKeyboardFocused(true);
      updateParams({ selected: item.threadId }, true);
    },
    onLabelClick: (item) => {
      if (!item.displayLabel) return;
      openLabel(item.displayLabel);
    },
    onAutoLabelClick: (label) => {
      if (!label) return;
      openLabel(label);
    },
    onSplitChange: (nextSplitId) => {
      pendingSplitIdRef.current = nextSplitId;
      pendingSplitItemsRef.current = filteredItems;
      prioritizeSplitPaint(nextSplitId);
      if (typeof window !== "undefined") {
        try {
          writeSelectedMailSplit(window.localStorage, nextSplitId);
        } catch (error) {
          console.warn("Mail selected tab could not be saved", error);
        }
      }
      setSelectedFolderQuery(null);
      setSelectedForAction(EMPTY_INBOX_ROW_SELECTION);
      setListKeyboardFocused(false);
      navigateToSplit(updateParams, nextSplitId);
    },
    onOpen: (item) => {
      if (isPendingSplitItem(item)) return;
      startTransition(() => {
        setListKeyboardFocused(false);
        setSelectedForAction(EMPTY_INBOX_ROW_SELECTION);
        openItem(item, threadOpen);
      });
    },
    onClearSelection: () =>
      setSelectedForAction((current) =>
        reduceInboxRowSelection(current, { type: "clear" }),
      ),
    onSelectAll: () =>
      setSelectedForAction((current) =>
        reduceInboxRowSelection(current, {
          type: "select-all",
          threadId: filteredItems[0]?.threadId ?? "",
          orderedThreadIds: filteredItems.map((row) => row.threadId),
        }),
      ),
    onToggleSelect: (item, modifiers) =>
      setSelectedForAction((current) =>
        modifiers?.shiftKey
          ? reduceInboxRowSelection(current, {
              type: "range",
              threadId: item.threadId,
              orderedThreadIds: filteredItems.map((row) => row.threadId),
            })
          : reduceInboxRowSelection(current, {
              type: "toggle",
              threadId: item.threadId,
              orderedThreadIds: filteredItems.map((row) => row.threadId),
            }),
      ),
    onOpenSelectionCommand: () => {
      commandStartsUnhighlightedRef.current = false;
      setCommandThread(null);
      setCommandOpen(true);
    },
    onOpenCommand: (item) => {
      commandStartsUnhighlightedRef.current = false;
      setCommandThread(item);
      setCommandOpen(true);
    },
  };
}
