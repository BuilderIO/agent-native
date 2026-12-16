import type { Dispatch, MutableRefObject, SetStateAction } from "react";

import { isInsideKeyOverlay } from "../../lib/key-dispatcher";
import {
  getMailListBoundaryDirection,
  getMailListPageDirection,
  getMailListPageTargetIndex,
  getMailListSelectionCommand,
  getMailListSelectionDirection,
} from "../lists/list-keyboard";
import {
  EMPTY_INBOX_ROW_SELECTION,
  reduceInboxRowSelection,
  type InboxRowSelection,
} from "./inbox-keyboard";
import type { InboxThreadItem } from "./types";

export function handleWorkspaceSelectionShortcut(
  event: KeyboardEvent,
  {
    editable,
    destination,
    threadId,
    composeOpen,
    draftsFolderOpen,
    listKeyboardFocused,
    activePanel,
    filteredItems,
    visibleDraftIds,
    selectedId,
    selectedDraftId,
    setSelectedForAction,
    setDraftSelection,
    updateParams,
    setListKeyboardFocused,
    focusInboxItem,
    highlightInboxItem,
    focusDraftItem,
    moveSelection,
    moveDraftSelection,
    inboxRowRefs,
  }: {
    editable: boolean;
    destination: "mail" | "calendar";
    threadId: string | null;
    composeOpen: boolean;
    draftsFolderOpen: boolean;
    listKeyboardFocused: boolean;
    activePanel: string;
    filteredItems: InboxThreadItem[];
    visibleDraftIds: string[];
    selectedId: string | null;
    selectedDraftId: string | null;
    setSelectedForAction: Dispatch<SetStateAction<InboxRowSelection>>;
    setDraftSelection: Dispatch<SetStateAction<InboxRowSelection>>;
    inboxComplete: boolean;
    draftsComplete: boolean;
    updateParams: (
      updates: Record<string, string | null>,
      replace?: boolean,
    ) => void;
    setListKeyboardFocused: Dispatch<SetStateAction<boolean>>;
    focusInboxItem: (id: string) => void;
    highlightInboxItem: (id: string) => void;
    focusDraftItem: (id: string) => void;
    moveSelection: (
      direction: 1 | -1,
      initialHighlight?: boolean,
      startId?: string,
    ) => void;
    moveDraftSelection: (
      direction: 1 | -1,
      initialHighlight?: boolean,
      startId?: string,
    ) => void;
    inboxRowRefs: MutableRefObject<ReadonlyMap<string, HTMLElement>>;
  },
): boolean {
  if (/^[jk]$/i.test(event.key) && !event.ctrlKey && !event.altKey)
    return false;
  const target = event.target instanceof Element ? event.target : null;
  const defaultListFocus = activePanel !== "settings";
  const focusedInboxId = target
    ?.closest(".mail-row-shell, .compiled-inbox-row")
    ?.getAttribute("data-mail-thread-id");
  const focusedDraftId = target
    ?.closest(".mail-draft-row-shell")
    ?.querySelector<HTMLElement>("[data-mail-draft-id]")?.dataset.mailDraftId;
  const listActive =
    destination === "mail" &&
    !threadId &&
    !composeOpen &&
    !isInsideKeyOverlay(event.target) &&
    (listKeyboardFocused ||
      defaultListFocus ||
      Boolean(focusedInboxId) ||
      Boolean(focusedDraftId));
  const inInbox = listActive && !draftsFolderOpen;
  const inDraft = listActive && draftsFolderOpen;
  if (!inInbox && !inDraft) return false;
  const ids = inDraft
    ? visibleDraftIds
    : filteredItems.map((item) => item.threadId);
  const focusedId = inDraft ? focusedDraftId : focusedInboxId;
  const selected = inDraft ? selectedDraftId : selectedId;
  const highlighted =
    ids.find((id) => id === focusedId) ??
    ids.find((id) => id === selected) ??
    ids[0];
  const focus = (id: string) => {
    setListKeyboardFocused(true);
    updateParams(inDraft ? { selectedDraft: id } : { selected: id }, true);
    if (inDraft) focusDraftItem(id);
    else {
      highlightInboxItem(id);
      focusInboxItem(id);
    }
  };
  const modifiers = {
    metaKey: event.metaKey,
    ctrlKey: event.ctrlKey,
    altKey: event.altKey,
    shiftKey: event.shiftKey,
    targetIsEditable: editable,
    platform: navigator.platform,
  };
  const selectionCommand = getMailListSelectionCommand(event.key, modifiers);
  if (selectionCommand && selectionCommand !== "toggle-highlighted") {
    const setSelection = inDraft ? setDraftSelection : setSelectedForAction;
    if (selectionCommand === "deselect-all") {
      event.preventDefault();
      setSelection(EMPTY_INBOX_ROW_SELECTION);
      return true;
    }
    // the highlighted one down (or every loaded one for Select All) and never
    // leaves the key to the browser's select-all-text default. It does not
    // require the whole mailbox to be paged in first, and neither should we:
    // gating on `inboxComplete` made Cmd+A / Cmd+Shift+A inert on every real
    // paginated inbox and let the browser highlight the page text instead
    // (Steve's report, KEYS K-01/K-02). The selection is bounded to the loaded
    // ids either way, so a bulk action still applies only to what the user sees
    // selected.
    event.preventDefault();
    if (highlighted) {
      setSelection((current) =>
        reduceInboxRowSelection(current, {
          type:
            selectionCommand === "select-all" ? "select-all" : "select-from",
          threadId: highlighted,
          orderedThreadIds: ids,
        }),
      );
      if (selected !== highlighted) focus(highlighted);
    }
    return true;
  }
  const boundary = getMailListBoundaryDirection(event.key, modifiers);
  if (boundary) {
    const id = boundary === "start" ? ids[0] : ids[ids.length - 1];
    if (id) {
      event.preventDefault();
      focus(id);
      return true;
    }
  }
  const nonRowControl =
    Boolean(target?.closest("button, a, [role=button], [role=checkbox]")) &&
    !target?.closest(".mail-row-hit, .mail-draft-row-hit");
  const pageDirection = getMailListPageDirection(event.key, modifiers);
  if (pageDirection !== null && !nonRowControl && highlighted) {
    const index = ids.indexOf(highlighted);
    const viewport = document
      .querySelector(
        inDraft
          ? ".mail-draft-rows"
          : ".mail-density-list, .compiled-inbox-list",
      )
      ?.getBoundingClientRect();
    const draftRows = inDraft
      ? Array.from(
          document.querySelectorAll<HTMLButtonElement>("[data-mail-draft-id]"),
        )
      : [];
    const bounds = ids.map((id) => {
      const row = inDraft
        ? draftRows.find((element) => element.dataset.mailDraftId === id)
        : inboxRowRefs.current.get(id);
      const rect = row?.getBoundingClientRect();
      return rect ? { top: rect.top, bottom: rect.bottom } : null;
    });
    const next =
      getMailListPageTargetIndex(
        index,
        pageDirection,
        bounds,
        viewport ? { top: viewport.top, bottom: viewport.bottom } : null,
      ) ?? Math.max(0, Math.min(ids.length - 1, index + pageDirection));
    const id = ids[next];
    if (id) {
      event.preventDefault();
      focus(id);
      return true;
    }
  }
  const platformDirection = getMailListSelectionDirection(
    event.key,
    ids.length,
    editable,
    modifiers,
  );
  if ((event.ctrlKey || event.altKey) && platformDirection !== null) {
    event.preventDefault();
    if (inDraft)
      moveDraftSelection(
        platformDirection,
        defaultListFocus && !selectedDraftId,
        highlighted,
      );
    else
      moveSelection(
        platformDirection,
        defaultListFocus && !selectedId,
        highlighted,
      );
    return true;
  }
  return false;
}
