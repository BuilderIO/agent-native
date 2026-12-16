import {
  useCallback,
  useLayoutEffect,
  useRef,
  type KeyboardEvent,
  type ReactNode,
} from "react";

import type { MailReminderChoice } from "../inbox/InboxSurface";
import { getMailThreadUnreadState } from "../inbox/thread-state";
import { MailListSpinner } from "../mail/mail-loading";
import { Button } from "../ui/button";
import {
  getMailListBoundaryDirection,
  getMailListPageTargetIndex,
  getMailListPageDirection,
  getMailListRangeSelectionDirection,
  getMailListSelectionCommand,
  getMailListSelectionDirection,
} from "./list-keyboard";
import type { MailListReminderLabels } from "./MailListReminderAction";

import "./mail-list-view.css";
import "../mail/inbox-density.css";

export type MailListDestination =
  | "done"
  | "archive"
  | "sent"
  | "drafts"
  | "starred"
  | {
      kind: "label";
      /** Exact stable label ID; never a display name or query string. */
      id: string;
    }
  | {
      kind: "folder";
      /** Exact stable label/folder ID; never a display name or query string. */
      id: string;
    };

export type MailListViewState =
  | { kind: "loading"; label: string }
  | { kind: "ready"; isRefreshing?: boolean }
  | {
      kind: "partial";
      message: ReactNode;
      isRefreshing?: boolean;
    }
  | {
      kind: "error";
      message: ReactNode;
      retryLabel: string;
      onRetry?: () => void;
    }
  | {
      kind: "blocked";
      reason: "account-selection" | "not-connected" | "reauth" | "policy";
      content: ReactNode;
    };

export interface MailListPaginationStatus {
  hasMore: boolean;
  isLoadingMore: boolean;
  loadMoreError: boolean;
  loadingLabel: string;
  retryLabel: string;
  onRetry?: () => void;
}

export interface MailListViewProps<Item> {
  ariaLabel: string;
  heading?: ReactNode;
  toolbar?: ReactNode;
  items: readonly Item[];
  getItemKey: (item: Item) => string;
  renderItem: (
    item: Item,
    actions: {
      selected: boolean;
      highlighted: boolean;
      unread: boolean;
      onSelect?: (() => void) | undefined;
      onOpen?: (() => void) | undefined;
      onPreviewContact?: (() => void) | undefined;
      onOpenRemind?: (() => void) | undefined;
      onRequestReminder?: (() => void) | undefined;
      onRemind?: ((choice: MailReminderChoice) => void) | undefined;
      onToggleSelection?: (() => void) | undefined;
    },
  ) => ReactNode;
  isItemUnread?: (item: Item) => boolean;
  reminderLabels?: MailListReminderLabels;
  selectedItemKey?: string | null;
  selectedItemKeys?: readonly string[];
  onSelectItem?: (item: Item) => void;
  onOpenItem?: (item: Item) => void;
  onPreviewContactItem?: (item: Item) => void;
  onOpenRemindItem?: (item: Item) => void;
  onRequestReminderItem?: (item: Item) => void;
  onRemindItem?: (item: Item, choice: MailReminderChoice) => void;
  onMoveSelection?: (direction: 1 | -1) => void;
  onMoveFocusOutOfList?: (target: "search" | "header") => void;
  onNavigateBack?: () => void;
  focusOutTarget?: "search" | "header";
  onFolderSwitcherKey?: (action: "open" | "close") => void;
  onToggleItemSelection?: (item: Item) => void;
  onSelectFromCurrentItem?: (item: Item) => void;
  onSelectAllItems?: () => void;
  onDeselectAllItems?: () => void;
  onExtendSelection?: (item: Item, direction: 1 | -1) => void;
  onMoveSelectionToBoundary?: (edge: "start" | "end") => void;
  onMoveSelectionByPage?: (direction: 1 | -1) => void;
  paginationStatus?: MailListPaginationStatus;
  state: MailListViewState;
  emptyTitle: ReactNode;
  emptyDescription?: ReactNode;
  className?: string;
}

function isEditableListTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  if (
    target.closest(
      "input, textarea, select, [role='combobox'], [role='textbox'], [role='searchbox']",
    )
  ) {
    return true;
  }
  if (target.isContentEditable) return true;

  let current: HTMLElement | null = target;
  while (current) {
    if (current.hasAttribute("contenteditable")) {
      const mode = current
        .getAttribute("contenteditable")
        ?.trim()
        .toLowerCase();
      if (mode === "false") return false;
      if (mode === "" || mode === "true" || mode === "plaintext-only") {
        return true;
      }
    }
    current = current.parentElement;
  }

  return false;
}

export function MailListView<Item>({
  ariaLabel,
  heading,
  toolbar,
  items,
  getItemKey,
  renderItem,
  isItemUnread,
  reminderLabels,
  selectedItemKey = null,
  selectedItemKeys = [],
  onSelectItem,
  onOpenItem,
  onPreviewContactItem,
  onOpenRemindItem,
  onRequestReminderItem,
  onRemindItem,
  onMoveSelection,
  onMoveFocusOutOfList,
  onNavigateBack,
  focusOutTarget = "header",
  onFolderSwitcherKey,
  onToggleItemSelection,
  onSelectFromCurrentItem,
  onSelectAllItems,
  onDeselectAllItems,
  onExtendSelection,
  onMoveSelectionToBoundary,
  onMoveSelectionByPage,
  paginationStatus,
  state,
  emptyTitle,
  emptyDescription,
  className = "",
}: MailListViewProps<Item>) {
  const lastTopJumpKeyAt = useRef<number | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const getListContainer = useCallback(() => listRef.current, []);
  const rowRefs = useRef(new Map<string, HTMLLIElement>());
  const pendingFocusKey = useRef<{
    itemKey: string;
    fromKey: string | null;
  } | null>(null);
  const isKeyboardReachableWithoutRows =
    state.kind === "loading" ||
    ((state.kind === "ready" || state.kind === "partial") &&
      items.length === 0);

  const focusRow = useCallback((itemKey: string) => {
    const row = rowRefs.current.get(itemKey);
    if (!row) return;
    const target =
      row.querySelector<HTMLElement>(
        ".mail-row-hit, button, [role='button']",
      ) ?? row;
    target.focus({ preventScroll: true });
    target.scrollIntoView?.({ block: "nearest" });
  }, []);

  const requestRowFocus = useCallback(
    (itemKey: string) => {
      if (selectedItemKey === itemKey) {
        pendingFocusKey.current = null;
        focusRow(itemKey);
      } else {
        pendingFocusKey.current = { itemKey, fromKey: selectedItemKey };
      }
    },
    [focusRow, selectedItemKey],
  );

  useLayoutEffect(() => {
    const pendingFocus = pendingFocusKey.current;
    if (!pendingFocus) return;
    if (selectedItemKey !== pendingFocus.itemKey) {
      if (selectedItemKey !== pendingFocus.fromKey) {
        pendingFocusKey.current = null;
      }
      return;
    }
    pendingFocusKey.current = null;
    focusRow(pendingFocus.itemKey);
  }, [focusRow, items, selectedItemKey]);

  function handleListKeyDown(event: KeyboardEvent<HTMLElement>) {
    const target = event.target;
    if (
      target !== event.currentTarget &&
      (!(target instanceof Element) || !target.closest("[data-list-state]"))
    ) {
      lastTopJumpKeyAt.current = null;
      return;
    }
    if (target instanceof Element && target.closest('[role="group"]')) {
      lastTopJumpKeyAt.current = null;
      return;
    }
    const targetIsEditable = isEditableListTarget(target);
    if (targetIsEditable) {
      lastTopJumpKeyAt.current = null;
      return;
    }

    const isUnmodifiedKey =
      !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey;
    if (
      isUnmodifiedKey &&
      selectedItemKeys.length === 0 &&
      (event.key === "Escape" || event.key === "Backspace") &&
      onNavigateBack
    ) {
      lastTopJumpKeyAt.current = null;
      event.preventDefault();
      onNavigateBack();
      return;
    }

    if (
      event.key === "Escape" &&
      selectedItemKeys.length > 0 &&
      onDeselectAllItems
    ) {
      lastTopJumpKeyAt.current = null;
      event.preventDefault();
      onDeselectAllItems();
      return;
    }

    if (state.kind !== "ready" && state.kind !== "partial") {
      lastTopJumpKeyAt.current = null;
      return;
    }

    if (onMoveSelectionToBoundary && isUnmodifiedKey && event.key === "g") {
      const now = Date.now();
      const previousKeyAt = lastTopJumpKeyAt.current;
      lastTopJumpKeyAt.current = now;
      if (previousKeyAt !== null && now - previousKeyAt <= 1000) {
        lastTopJumpKeyAt.current = null;
        event.preventDefault();
        const firstItem = items[0];
        if (firstItem) requestRowFocus(getItemKey(firstItem));
        onMoveSelectionToBoundary("start");
      }
      return;
    }
    lastTopJumpKeyAt.current = null;

    const isUnmodifiedArrow =
      !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey;
    const folderSwitcherAction =
      isUnmodifiedArrow && event.key === "ArrowLeft" ? "open" : null;
    const folderSwitcherCloseRequested =
      isUnmodifiedArrow && event.key === "ArrowRight";
    if (
      folderSwitcherAction &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.altKey &&
      !event.shiftKey &&
      onFolderSwitcherKey
    ) {
      event.preventDefault();
      onFolderSwitcherKey(folderSwitcherAction);
      return;
    }
    if (folderSwitcherCloseRequested && onFolderSwitcherKey) {
      event.preventDefault();
      onFolderSwitcherKey("close");
      return;
    }

    if (items.length === 0) {
      lastTopJumpKeyAt.current = null;
      return;
    }
    const selectedItem = items.find(
      (item) => getItemKey(item) === selectedItemKey,
    );
    if (
      isUnmodifiedKey &&
      event.key.toLocaleLowerCase() === "h" &&
      selectedItem &&
      reminderLabels?.trigger
    ) {
      const selectedRow = rowRefs.current.get(getItemKey(selectedItem));
      const reminderTrigger = Array.from(
        selectedRow?.querySelectorAll<HTMLButtonElement>("button") ?? [],
      ).find(
        (button) =>
          button.getAttribute("aria-label") === reminderLabels.trigger &&
          !button.disabled,
      );
      if (reminderTrigger) {
        event.preventDefault();
        if (onRequestReminderItem) {
          onOpenRemindItem?.(selectedItem);
          onRequestReminderItem(selectedItem);
          return;
        }
        reminderTrigger.focus({ preventScroll: true });
        reminderTrigger.dispatchEvent(
          new MouseEvent("pointerdown", {
            bubbles: true,
            cancelable: true,
            button: 0,
          }),
        );
        return;
      }
    }
    const command = getMailListSelectionCommand(event.key, {
      metaKey: event.metaKey,
      ctrlKey: event.ctrlKey,
      altKey: event.altKey,
      shiftKey: event.shiftKey,
      targetIsEditable,
      platform: navigator.platform,
    });
    if (
      command === "toggle-highlighted" &&
      selectedItem &&
      onToggleItemSelection
    ) {
      event.preventDefault();
      onToggleItemSelection(selectedItem);
      return;
    }
    if (command === "select-from-highlighted" && onSelectFromCurrentItem) {
      event.preventDefault();
      if (selectedItem) onSelectFromCurrentItem(selectedItem);
      return;
    }
    if (command === "select-all" && (onSelectAllItems || onDeselectAllItems)) {
      event.preventDefault();
      const allItemsSelected =
        state.kind === "ready" &&
        items.length > 0 &&
        items.every((item) => selectedItemKeys.includes(getItemKey(item)));
      if (allItemsSelected && onDeselectAllItems) onDeselectAllItems();
      else onSelectAllItems?.();
      return;
    }
    if (command === "deselect-all" && onDeselectAllItems) {
      event.preventDefault();
      onDeselectAllItems();
      return;
    }

    const rangeDirection = getMailListRangeSelectionDirection(
      event.key,
      event.shiftKey,
      items.length,
      targetIsEditable,
      {
        metaKey: event.metaKey,
        ctrlKey: event.ctrlKey,
        altKey: event.altKey,
      },
    );
    if (rangeDirection !== null && selectedItem && onExtendSelection) {
      event.preventDefault();
      onExtendSelection(selectedItem, rangeDirection);
      return;
    }

    const direction = getMailListSelectionDirection(
      event.key,
      items.length,
      targetIsEditable,
      {
        metaKey: event.metaKey,
        ctrlKey: event.ctrlKey,
        altKey: event.altKey,
        shiftKey: event.shiftKey,
        platform: navigator.platform,
      },
    );
    const selectedIndex = selectedItemKey
      ? items.findIndex((item) => getItemKey(item) === selectedItemKey)
      : -1;
    const isAtOrBeforeFirstRow = selectedIndex <= 0;
    if (
      direction === -1 &&
      event.key === "ArrowUp" &&
      isAtOrBeforeFirstRow &&
      isUnmodifiedKey &&
      onMoveFocusOutOfList
    ) {
      event.preventDefault();
      onMoveFocusOutOfList(focusOutTarget);
      return;
    }

    const normalizedKey = event.key.toLocaleLowerCase();
    const isContainedPreviousShortcut =
      normalizedKey === "k" || normalizedKey === "p";
    if (
      direction === -1 &&
      isAtOrBeforeFirstRow &&
      isContainedPreviousShortcut
    ) {
      event.preventDefault();
      return;
    }

    if (direction !== null && (onMoveSelection || onSelectItem)) {
      event.preventDefault();
      const nextIndex =
        selectedIndex < 0
          ? direction === 1
            ? 0
            : items.length - 1
          : Math.min(items.length - 1, Math.max(0, selectedIndex + direction));
      const nextItem = items[nextIndex];
      if (nextItem) {
        requestRowFocus(getItemKey(nextItem));
        if (onMoveSelection) onMoveSelection(direction);
        else onSelectItem?.(nextItem);
      }
      return;
    }

    const boundary = getMailListBoundaryDirection(event.key, {
      metaKey: event.metaKey,
      ctrlKey: event.ctrlKey,
      altKey: event.altKey,
      shiftKey: event.shiftKey,
      targetIsEditable,
      platform: navigator.platform,
    });
    if (boundary && onMoveSelectionToBoundary) {
      event.preventDefault();
      const item = boundary === "start" ? items[0] : items[items.length - 1];
      if (item) requestRowFocus(getItemKey(item));
      onMoveSelectionToBoundary(boundary);
      return;
    }

    const pageDirection = getMailListPageDirection(event.key, {
      metaKey: event.metaKey,
      ctrlKey: event.ctrlKey,
      altKey: event.altKey,
      shiftKey: event.shiftKey,
      targetIsEditable,
    });
    const currentIndex =
      pageDirection !== null && selectedItemKey
        ? items.findIndex((item) => getItemKey(item) === selectedItemKey)
        : -1;
    if (
      pageDirection !== null &&
      currentIndex >= 0 &&
      (onMoveSelectionByPage || onSelectItem)
    ) {
      event.preventDefault();
      const viewportRect = listRef.current?.getBoundingClientRect();
      const rowBounds = items.map((item) => {
        const rect = rowRefs.current
          .get(getItemKey(item))
          ?.getBoundingClientRect();
        return rect ? { top: rect.top, bottom: rect.bottom } : null;
      });
      const targetIndex =
        getMailListPageTargetIndex(
          currentIndex,
          pageDirection,
          rowBounds,
          viewportRect
            ? { top: viewportRect.top, bottom: viewportRect.bottom }
            : null,
        ) ??
        Math.min(items.length - 1, Math.max(0, currentIndex + pageDirection));
      const item = items[targetIndex];
      if (item) {
        requestRowFocus(getItemKey(item));
        if (onMoveSelectionByPage) onMoveSelectionByPage(pageDirection);
        else onSelectItem?.(item);
      }
      return;
    }

    const openWithEnterOrO =
      isUnmodifiedKey &&
      (event.key === "Enter" || event.key.toLocaleLowerCase() === "o");
    if (
      event.key === "Enter" &&
      target instanceof Element &&
      target.closest(
        'button, [role="button"], [role="checkbox"], [role="radio"], [role="switch"]',
      )
    ) {
      return;
    }
    if (targetIsEditable || !openWithEnterOrO || !onOpenItem) {
      return;
    }

    if (!selectedItem) return;

    event.preventDefault();
    onOpenItem(selectedItem);
  }

  function renderItems() {
    return items.map((item) => {
      const itemKey = getItemKey(item);
      const highlighted = selectedItemKey === itemKey;
      const unreadFallback =
        typeof item === "object" &&
        item !== null &&
        "isUnread" in item &&
        typeof item.isUnread === "boolean"
          ? item.isUnread
          : false;
      const unread =
        isItemUnread?.(item) ?? getMailThreadUnreadState(item, unreadFallback);
      return (
        <li
          ref={(element) => {
            if (element) rowRefs.current.set(itemKey, element);
            else rowRefs.current.delete(itemKey);
          }}
          className="mail-list-view__item"
          data-unread={unread ? "true" : undefined}
          key={itemKey}
          tabIndex={-1}
        >
          {renderItem(item, {
            selected: highlighted || selectedItemKeys.includes(itemKey),
            highlighted,
            unread,
            onSelect: onSelectItem ? () => onSelectItem(item) : undefined,
            onOpen: onOpenItem ? () => onOpenItem(item) : undefined,
            onPreviewContact: onPreviewContactItem
              ? () => onPreviewContactItem(item)
              : undefined,
            onOpenRemind: onOpenRemindItem
              ? () => onOpenRemindItem(item)
              : undefined,
            onRequestReminder: onRequestReminderItem
              ? () => onRequestReminderItem(item)
              : undefined,
            onRemind: onRemindItem
              ? (choice) => onRemindItem(item, choice)
              : undefined,
            onToggleSelection: onToggleItemSelection
              ? () => onToggleItemSelection(item)
              : undefined,
          })}
        </li>
      );
    });
  }

  return (
    <section
      aria-label={ariaLabel}
      aria-busy={
        state.kind === "loading" ||
        paginationStatus?.isLoadingMore ||
        ((state.kind === "ready" || state.kind === "partial") &&
          state.isRefreshing)
      }
      className={`flex min-h-0 flex-1 flex-col ${className}${
        isKeyboardReachableWithoutRows
          ? " focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring"
          : ""
      }`}
      onKeyDown={handleListKeyDown}
      tabIndex={isKeyboardReachableWithoutRows ? 0 : undefined}
    >
      {heading || toolbar ? (
        <header className="flex min-h-11 shrink-0 items-center justify-between gap-4 border-b border-border/70 px-5">
          <div className="min-w-0">{heading}</div>
          {toolbar ? (
            <div className="flex shrink-0 items-center">{toolbar}</div>
          ) : null}
        </header>
      ) : null}

      <div
        aria-live={
          state.kind === "ready" ||
          state.kind === "partial" ||
          state.kind === "loading"
            ? "polite"
            : undefined
        }
        className="mail-density-list min-h-0 flex-1 overflow-auto"
        data-list-state={state.kind}
        ref={listRef}
      >
        {state.kind === "loading" ? (
          <MailListSpinner
            label={state.label}
            getContainer={getListContainer}
          />
        ) : null}

        {state.kind === "error" ? (
          <div
            className="flex min-h-40 flex-col items-center justify-center gap-2 px-5 text-center"
            role="alert"
          >
            <p className="text-[13px] text-foreground">{state.message}</p>
            {state.onRetry ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={state.onRetry}
                className="h-auto rounded-sm px-2 py-1 text-[12px] text-primary hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                {state.retryLabel}
              </Button>
            ) : null}
          </div>
        ) : null}

        {state.kind === "blocked" ? (
          <div
            className="flex min-h-40 flex-col items-center justify-center px-5 py-8 text-center"
            data-blocked-reason={state.reason}
            role="status"
          >
            {state.content}
          </div>
        ) : null}

        {state.kind === "ready" && items.length === 0 ? (
          <div className="flex min-h-40 flex-col items-center justify-center gap-1 px-5 text-center">
            <p className="text-[13px] text-foreground">{emptyTitle}</p>
            {emptyDescription ? (
              <p className="text-[12px] text-muted-foreground">
                {emptyDescription}
              </p>
            ) : null}
          </div>
        ) : null}

        {state.kind === "ready" && items.length > 0 ? (
          <ul aria-label={ariaLabel} className="m-0 list-none p-0">
            {renderItems()}
          </ul>
        ) : null}

        {state.kind === "partial" ? (
          <>
            {items.length === 0 ? (
              <div className="flex min-h-40 items-center justify-center px-5 py-8 text-center">
                <p className="text-[12px] text-muted-foreground" role="status">
                  {state.message}
                </p>
              </div>
            ) : (
              <>
                <p
                  className="border-b border-border/45 px-5 py-2 text-[12px] text-muted-foreground"
                  role="status"
                >
                  {state.message}
                </p>
                <ul aria-label={ariaLabel} className="m-0 list-none p-0">
                  {renderItems()}
                </ul>
              </>
            )}
          </>
        ) : null}

        {paginationStatus?.hasMore &&
        (paginationStatus.isLoadingMore || paginationStatus.loadMoreError) ? (
          <div
            aria-live="polite"
            className="flex min-h-12 items-center justify-center border-t border-border/45"
          >
            {paginationStatus.loadMoreError ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={paginationStatus.onRetry}
                disabled={!paginationStatus.onRetry}
                className="h-auto rounded-sm px-2 py-1 text-[12px] text-primary hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                {paginationStatus.retryLabel}
              </Button>
            ) : (
              <span aria-label={paginationStatus.loadingLabel} role="status" />
            )}
          </div>
        ) : null}
      </div>
    </section>
  );
}
