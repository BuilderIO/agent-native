import { useLocale, useT } from "@agent-native/core/client/i18n";
import {
  IconBolt,
  IconCheck,
  IconClock,
  IconMenu2,
  IconSquare,
  IconSquareCheck,
} from "@tabler/icons-react";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";

import type { GmailOutboxOperation } from "../../../shared/gmail-outbox.js";
import { hasThreadReminder } from "../../../shared/inbox-threads.js";
import { useMailExperience } from "../experience/MailExperienceProvider";
import {
  getMailListBoundaryDirection,
  getInboxSurfacePageDirection,
  getMailListPageTargetIndex,
  getMailListRangeSelectionDirection,
  getMailListSelectionCommand,
  getMailListSelectionDirection,
} from "../lists/list-keyboard";
import {
  getNextInboxSelectionIndex,
  reduceActionSelection,
} from "../mail/inbox-keyboard";
import { getVisibleMailSplits } from "../mail/mail-navigation-state";
import { isMailEditableTarget } from "../mail/mail-workflow-keyboard";
import { normalizeSearchQueryForMatching } from "../mail/search-state";
import type {
  InboxConnectionAccount,
  InboxSplit,
  InboxThreadItem,
  ThreadReminderState,
} from "../mail/types";
import { monthBeforeDayFor } from "../reminders/time-suggest";
import { Button } from "../ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../ui/tooltip";
import { getMailThreadUnreadState } from "./thread-state";

import "./inbox-surface.css";

type ArchiveOrSnooze = Extract<
  GmailOutboxOperation,
  { type: "archive" | "snooze" }
>;

type InboxSurfaceItem = InboxThreadItem & {
  draftRecipient?: string | null;
};

export type InboxEmptyListState =
  | { kind: "mailbox-empty" }
  | { kind: "folder-empty" }
  | { kind: "partial-offline"; message: string };

interface InboxSurfaceProps {
  items: InboxSurfaceItem[];
  splits: InboxSplit[];
  activeSplitId: string;
  askAiOpen?: boolean | undefined;
  selectedThreadId?: string | null | undefined;
  selectedForActionId?: string | null | undefined;
  selectedForActionIds?: readonly string[] | undefined;
  searchQuery?: string | undefined;
  emptyListState?: InboxEmptyListState | undefined;
  isLoading?: boolean | undefined;
  hasMore?: boolean | undefined;
  isLoadingMore?: boolean | undefined;
  loadMoreError?: boolean | undefined;
  error?: boolean | undefined;
  focusSelectedRow?: boolean | undefined;
  manageListKeyboardNavigation?: boolean | undefined;
  onMoveFocusOutOfList?: ((target: "search" | "header") => void) | undefined;
  onFolderSwitcherKey?: ((action: "open" | "close") => void) | undefined;
  toolbar?: ReactNode | undefined;
  accountChoices?: InboxConnectionAccount[] | undefined;
  accountSelectionRequired?: boolean | undefined;
  selectedAccount?: string | undefined;
  notConnected?: boolean | undefined;
  needsReauth?: boolean | undefined;
  canEditSample?: boolean | undefined;
  canEditGmail?: boolean | undefined;
  onConnect?: (() => void) | undefined;
  onReconnect?: (() => void) | undefined;
  onAccountChange?: ((email: string) => void) | undefined;
  onOpenNavigation?: (() => void) | undefined;
  onSplitChange: (splitId: string) => void;
  onActiveSplitClick?: ((splitId: string) => void) | undefined;
  onOpen: (item: InboxThreadItem) => void;
  onPreviewContact?: ((item: InboxThreadItem) => void) | undefined;
  onRowFocus?: ((item: InboxThreadItem) => void) | undefined;
  onRowVisible?: ((item: InboxThreadItem) => void) | undefined;
  onSetSampleTriage?:
    | ((
        item: InboxThreadItem,
        patch: {
          isUnread?: boolean;
          isStarred?: boolean;
          isArchived?: boolean;
          reminder?: ThreadReminderState | null;
          reminderAt?: string | null;
        },
      ) => void)
    | undefined;
  onGmailOperation?: ((operation: ArchiveOrSnooze) => void) | undefined;
  onRequestReminder?: ((item: InboxThreadItem) => void) | undefined;
  onToggleActionSelection?: ((item: InboxThreadItem) => void) | undefined;
  onClearActionSelection?: (() => void) | undefined;
  onSelectFromCurrentItem?: ((item: InboxThreadItem) => void) | undefined;
  onSelectAllItems?: (() => void) | undefined;
  onDeselectAllItems?: (() => void) | undefined;
  onExtendSelection?:
    | ((item: InboxThreadItem, direction: 1 | -1) => void)
    | undefined;
  onOpenCommand?: ((item: InboxThreadItem) => void) | undefined;
  onRetry?: (() => void) | undefined;
  onLoadMore?: (() => void) | undefined;
  onRetryLoadMore?: (() => void) | undefined;
}

const splitMessageKeys: Partial<Record<string, string>> = {
  important: "mail.inbox.splitImportant",
  other: "mail.inbox.splitOther",
};

export type MailReminderChoice =
  | "later-today"
  | "tomorrow-morning"
  | "next-week";

export function getMailReminderTime(
  choice: MailReminderChoice,
  now = new Date(),
) {
  if (choice === "later-today") {
    const until = new Date(now.getTime() + 4 * 60 * 60 * 1000);
    until.setMinutes(0, 0, 0);
    return until;
  }

  const until = new Date(now);
  if (choice === "tomorrow-morning") {
    until.setDate(until.getDate() + 1);
  } else {
    const daysUntilMonday = (8 - until.getDay()) % 7 || 7;
    until.setDate(until.getDate() + daysUntilMonday);
  }
  until.setHours(8, 0, 0, 0);
  return until;
}

const listMonthLabels = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MAY",
  "JUN",
  "JUL",
  "AUG",
  "SEP",
  "OCT",
  "NOV",
  "DEC",
];

export function formatInboxListDate(
  value: string,
  locale: string,
  now = new Date(),
) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (sameDay) {
    const hour = date.getHours();
    return `${hour % 12 || 12}:${String(date.getMinutes()).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
  }

  const month = date.getMonth() + 1;
  const day = date.getDate();
  const year = date.getFullYear();
  const monthFirst = monthBeforeDayFor(locale);
  if (year !== now.getFullYear()) {
    return monthFirst ? `${month}/${day}/${year}` : `${day}/${month}/${year}`;
  }

  const monthLabel = listMonthLabels[date.getMonth()] ?? "";
  return monthFirst ? `${monthLabel} ${day}` : `${day} ${monthLabel}`;
}

function highlightQuery(value: string, query: string) {
  const terms = [
    ...query.matchAll(/(?:^|\s)(-?)(?:([a-z]+):)?(?:"([^"]+)"|(\S+))/gi),
  ]
    .map((match) => ({
      excluded: match[1] === "-",
      field: match[2]?.toLocaleLowerCase(),
      value: match[3] ?? match[4] ?? "",
    }))
    .filter(({ excluded, field, value: term }) => {
      if (excluded) return false;
      if (!term || /^(and|or)$/i.test(term)) return false;
      return !field || field === "subject";
    });
  const normalizedValue = value.toLocaleLowerCase();
  const match = terms
    .map(({ value: term }) => ({
      term,
      start: normalizedValue.indexOf(term.toLocaleLowerCase()),
    }))
    .find(({ start }) => start >= 0);
  if (!match) return value;

  return (
    <>
      {value.slice(0, match.start)}
      <mark className="inbox-surface__match">
        {value.slice(match.start, match.start + match.term.length)}
      </mark>
      {value.slice(match.start + match.term.length)}
    </>
  );
}

function isLabelOnlySearchQuery(query: string) {
  return /^\s*(?:-?label:(?:"[^"]+"|\S+)\s*)+$/i.test(
    normalizeSearchQueryForMatching(query),
  );
}

function getDraftRowRecipient(item: InboxSurfaceItem) {
  const formattedRecipient = /^draft\s+to\s+(.+)$/i.exec(item.from.trim())?.[1];
  const draftRecipient = item.draftRecipient?.trim();
  if (
    !item.labels?.includes("DRAFT") &&
    !formattedRecipient &&
    !draftRecipient
  ) {
    return null;
  }

  return draftRecipient || formattedRecipient || item.from;
}

function LoadingRows({ label }: { label: string }) {
  return (
    <div aria-label={label} className="inbox-surface__loading" role="status">
      {Array.from({ length: 8 }, (_, index) => (
        <div className="inbox-surface__skeleton-row" key={index}>
          <span />
          <span />
          <span />
        </div>
      ))}
    </div>
  );
}

export function InboxSurface({
  items,
  splits,
  activeSplitId,
  askAiOpen = false,
  selectedThreadId = null,
  selectedForActionId,
  selectedForActionIds,
  searchQuery = "",
  emptyListState,
  isLoading = false,
  hasMore = false,
  isLoadingMore = false,
  loadMoreError = false,
  error = false,
  focusSelectedRow = false,
  manageListKeyboardNavigation = true,
  onMoveFocusOutOfList,
  onFolderSwitcherKey,
  toolbar,
  accountChoices,
  accountSelectionRequired = false,
  selectedAccount,
  notConnected = false,
  needsReauth = false,
  canEditSample = false,
  canEditGmail = false,
  onConnect,
  onReconnect,
  onAccountChange,
  onOpenNavigation,
  onSplitChange,
  onActiveSplitClick,
  onOpen,
  onPreviewContact,
  onRowFocus,
  onRowVisible,
  onSetSampleTriage,
  onGmailOperation,
  onRequestReminder,
  onToggleActionSelection,
  onClearActionSelection,
  onSelectFromCurrentItem,
  onSelectAllItems,
  onDeselectAllItems,
  onExtendSelection,
  onOpenCommand,
  onRetry,
  onLoadMore,
  onRetryLoadMore,
}: InboxSurfaceProps) {
  const native = useMailExperience()?.data?.profile === "agent-native";
  const t = useT();
  const surfaceId = useId();
  const panelId = `${surfaceId}-panel`;
  const accountPickerTitleId = useId();
  const { locale } = useLocale();
  const [focusedThreadId, setFocusedThreadId] = useState<string | null>(null);
  const [localActionSelection, setLocalActionSelection] = useState<
    string | null
  >(null);
  const [openReminderThreadId, setOpenReminderThreadId] = useState<
    string | null
  >(null);
  const listRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef(new Map<string, HTMLButtonElement>());
  const splitTabRefs = useRef(new Map<string, HTMLButtonElement>());
  const pendingSplitFocusRef = useRef<string | null>(null);
  const lastGoToStartKeyAtRef = useRef<number | null>(null);
  const visibleThreadIdsRef = useRef(new Set<string>());
  const visibleSplits = getVisibleMailSplits(splits);
  const showSplitTabs = !searchQuery.trim();
  const activeSplit = visibleSplits.find((split) => split.id === activeSplitId);
  const activeSplitIndex = visibleSplits.findIndex(
    (split) => split.id === activeSplitId,
  );
  const activeTabId =
    showSplitTabs && activeSplitIndex >= 0
      ? `${surfaceId}-tab-${activeSplitIndex}`
      : undefined;
  const actionSelection = onToggleActionSelection
    ? (selectedForActionId ?? null)
    : localActionSelection;
  const actionSelectionIds =
    selectedForActionIds ?? (actionSelection ? [actionSelection] : []);
  const actionSelectionSet = new Set(actionSelectionIds);
  const canEditCurrentInbox = canEditSample
    ? Boolean(onSetSampleTriage)
    : canEditGmail && Boolean(onGmailOperation);
  const useReminderPicker = Boolean(onRequestReminder);

  const splitLabel = useCallback(
    (split: InboxSplit) => {
      const key = splitMessageKeys[split.id];
      if (!key) return split.name;

      return t(key);
    },
    [t],
  );

  const focusRow = useCallback(
    (item: InboxThreadItem) => {
      setFocusedThreadId(item.threadId);
      const row = rowRefs.current.get(item.threadId);
      row?.focus({ preventScroll: true });
      row?.scrollIntoView?.({ block: "nearest" });
    },
    [onRowFocus],
  );

  const moveFocus = useCallback(
    (direction: 1 | -1) => {
      const currentId = focusedThreadId ?? selectedThreadId;
      const currentIndex = items.findIndex(
        (item) => item.threadId === currentId,
      );
      const nextIndex = getNextInboxSelectionIndex(
        items.length,
        currentIndex,
        direction,
      );
      if (nextIndex !== null) {
        const next = items[nextIndex];
        if (next) focusRow(next);
      }
    },
    [focusRow, focusedThreadId, items, selectedThreadId],
  );

  const moveFocusToBoundary = useCallback(
    (edge: "start" | "end") => {
      const item = edge === "start" ? items[0] : items[items.length - 1];
      if (item) focusRow(item);
    },
    [focusRow, items],
  );

  const moveFocusByPage = useCallback(
    (direction: 1 | -1) => {
      if (items.length === 0) return;
      const focusedIndex = items.findIndex(
        (item) => item.threadId === focusedThreadId,
      );
      const selectedIndex = items.findIndex(
        (item) => item.threadId === selectedThreadId,
      );
      const currentIndex = focusedIndex >= 0 ? focusedIndex : selectedIndex;
      if (currentIndex < 0) return;
      const viewportRect = listRef.current?.getBoundingClientRect();
      const rowBounds = items.map((item) => {
        const rect = rowRefs.current
          .get(item.threadId)
          ?.getBoundingClientRect();
        return rect ? { top: rect.top, bottom: rect.bottom } : null;
      });
      const nextIndex =
        getMailListPageTargetIndex(
          currentIndex,
          direction,
          rowBounds,
          viewportRect
            ? { top: viewportRect.top, bottom: viewportRect.bottom }
            : null,
        ) ?? Math.min(items.length - 1, Math.max(0, currentIndex + direction));
      const next = items[nextIndex];
      if (next) focusRow(next);
    },
    [focusRow, focusedThreadId, items, selectedThreadId],
  );

  useEffect(() => {
    if (!focusSelectedRow || !selectedThreadId) return;
    const row = rowRefs.current.get(selectedThreadId);
    if (!row) return;
    setFocusedThreadId(selectedThreadId);
    if (row.parentElement?.contains(document.activeElement)) {
      row.scrollIntoView({ block: "nearest" });
      return;
    }
    row.focus({ preventScroll: true });
    row.scrollIntoView({ block: "nearest" });
  }, [focusSelectedRow, items, selectedThreadId]);

  useEffect(() => {
    if (
      focusedThreadId &&
      !items.some((item) => item.threadId === focusedThreadId)
    ) {
      setFocusedThreadId(null);
    }
  }, [focusedThreadId, items]);

  useEffect(() => {
    const onSplitCycled = (event: Event) => {
      const detail = (event as CustomEvent<{ splitId?: string }>).detail;
      if (typeof detail?.splitId === "string")
        pendingSplitFocusRef.current = detail.splitId;
    };
    window.addEventListener("mail:split-cycled", onSplitCycled);
    return () => window.removeEventListener("mail:split-cycled", onSplitCycled);
  }, []);

  useEffect(() => {
    if (pendingSplitFocusRef.current !== activeSplitId) return;
    splitTabRefs.current.get(activeSplitId)?.focus({ preventScroll: true });
    pendingSplitFocusRef.current = null;
  }, [activeSplitId]);

  useEffect(() => {
    const list = listRef.current;
    if (!list || !onRowVisible || typeof IntersectionObserver === "undefined") {
      return;
    }

    const itemsById = new Map(
      items.map((item) => [item.threadId, item] as const),
    );
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const threadId = (entry.target as HTMLElement).dataset.inboxThreadId;
          if (!threadId || visibleThreadIdsRef.current.has(threadId)) continue;
          const item = itemsById.get(threadId);
          if (!item) continue;
          visibleThreadIdsRef.current.add(threadId);
          onRowVisible(item);
        }
      },
      { root: list, threshold: 0 },
    );

    list
      .querySelectorAll<HTMLElement>("[data-inbox-thread-id]")
      .forEach((row) => observer.observe(row));

    return () => observer.disconnect();
  }, [items, onRowVisible]);

  useEffect(() => {
    const list = listRef.current;
    if (
      !list ||
      isLoading ||
      !hasMore ||
      isLoadingMore ||
      loadMoreError ||
      list.scrollHeight > list.clientHeight + 120
    ) {
      return;
    }
    onLoadMore?.();
  }, [
    hasMore,
    isLoading,
    isLoadingMore,
    items.length,
    loadMoreError,
    onLoadMore,
  ]);

  function toggleActionSelection(item: InboxThreadItem) {
    if (onToggleActionSelection) {
      onToggleActionSelection(item);
      return;
    }
    setLocalActionSelection((current) =>
      reduceActionSelection(current, {
        type: "toggle",
        threadId: item.threadId,
      }),
    );
  }

  function clearActionSelection() {
    if (onClearActionSelection) {
      onClearActionSelection();
      return;
    }
    setLocalActionSelection(null);
  }

  function setReminder(item: InboxThreadItem, choice: MailReminderChoice) {
    const until = getMailReminderTime(choice);
    if (canEditSample) {
      onSetSampleTriage?.(item, {
        reminder: {
          kind: "scheduled",
          scheduledAt: until.toISOString(),
        },
      });
    } else if (canEditGmail) {
      onGmailOperation?.({
        type: "snooze",
        threadIds: [item.threadId],
        until: until.toISOString(),
      });
    }
  }

  function handleListKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (isMailEditableTarget(event.target)) {
      lastGoToStartKeyAtRef.current = null;
      return;
    }
    const isUnmodifiedKey =
      !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey;
    const isGoToStartKey =
      isUnmodifiedKey && event.key.toLocaleLowerCase() === "g";
    if (!isGoToStartKey) lastGoToStartKeyAtRef.current = null;

    if (event.defaultPrevented) return;

    if (isGoToStartKey) {
      const now = Date.now();
      const previousGAt = lastGoToStartKeyAtRef.current;
      lastGoToStartKeyAtRef.current = now;
      if (previousGAt !== null && now - previousGAt <= 700) {
        lastGoToStartKeyAtRef.current = null;
        event.preventDefault();
        moveFocusToBoundary("start");
      }
      return;
    }

    const searchField =
      event.currentTarget.ownerDocument.querySelector("#mail-search-query");
    if (
      isUnmodifiedKey &&
      (searchQuery.trim() || Boolean(searchField)) &&
      onMoveFocusOutOfList &&
      event.key === "/"
    ) {
      event.preventDefault();
      event.stopPropagation();
      onMoveFocusOutOfList("search");
      return;
    }

    const currentItem = items.find(
      (candidate) =>
        candidate.threadId === (focusedThreadId ?? selectedThreadId),
    );
    if (
      currentItem &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.altKey &&
      !event.shiftKey &&
      event.key.toLocaleLowerCase() === "h"
    ) {
      event.preventDefault();
      if (useReminderPicker) onRequestReminder?.(currentItem);
      else setOpenReminderThreadId(currentItem.threadId);
      return;
    }

    const selectionCommand = getMailListSelectionCommand(event.key, {
      metaKey: event.metaKey,
      ctrlKey: event.ctrlKey,
      altKey: event.altKey,
      shiftKey: event.shiftKey,
      targetIsEditable: false,
      platform: navigator.platform,
    });
    if (selectionCommand === "toggle-highlighted" && currentItem) {
      event.preventDefault();
      toggleActionSelection(currentItem);
      return;
    }
    if (
      selectionCommand === "select-from-highlighted" &&
      onSelectFromCurrentItem
    ) {
      event.preventDefault();
      if (currentItem) onSelectFromCurrentItem(currentItem);
      return;
    }
    if (selectionCommand === "select-all" && onSelectAllItems) {
      event.preventDefault();
      const allItemsSelected =
        items.length > 0 &&
        actionSelectionSet.size === items.length &&
        items.every((item) => actionSelectionSet.has(item.threadId));
      if (allItemsSelected) {
        if (onDeselectAllItems) onDeselectAllItems();
        else clearActionSelection();
      } else {
        onSelectAllItems();
      }
      return;
    }
    if (selectionCommand === "deselect-all") {
      event.preventDefault();
      if (onDeselectAllItems) onDeselectAllItems();
      else clearActionSelection();
      return;
    }

    const rangeDirection = getMailListRangeSelectionDirection(
      event.key,
      event.shiftKey,
      items.length,
      false,
      { metaKey: event.metaKey, ctrlKey: event.ctrlKey, altKey: event.altKey },
    );
    if (rangeDirection !== null && currentItem && onExtendSelection) {
      event.preventDefault();
      onExtendSelection(currentItem, rangeDirection);
      return;
    }

    if (
      event.key === "ArrowUp" &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.altKey &&
      !event.shiftKey &&
      (!currentItem || items[0]?.threadId === currentItem.threadId) &&
      onMoveFocusOutOfList
    ) {
      event.preventDefault();
      onMoveFocusOutOfList(searchQuery.trim() ? "search" : "header");
      return;
    }

    const isUnmodifiedArrow =
      !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey;
    if (event.key === "ArrowLeft" && isUnmodifiedArrow && onFolderSwitcherKey) {
      event.preventDefault();
      onFolderSwitcherKey("open");
      return;
    }

    if (
      event.key === "ArrowRight" &&
      isUnmodifiedArrow &&
      onFolderSwitcherKey
    ) {
      event.preventDefault();
      onFolderSwitcherKey("close");
      return;
    }

    const direction = getMailListSelectionDirection(
      event.key,
      items.length,
      false,
      {
        metaKey: event.metaKey,
        ctrlKey: event.ctrlKey,
        altKey: event.altKey,
        shiftKey: event.shiftKey,
        platform: navigator.platform,
      },
    );
    if (direction !== null) {
      event.preventDefault();
      if (direction === -1 && !currentItem) return;
      moveFocus(direction);
      return;
    }

    const boundary = getMailListBoundaryDirection(event.key, {
      metaKey: event.metaKey,
      ctrlKey: event.ctrlKey,
      altKey: event.altKey,
      shiftKey: event.shiftKey,
      targetIsEditable: false,
      platform: navigator.platform,
    });
    if (boundary) {
      event.preventDefault();
      moveFocusToBoundary(boundary);
      return;
    }

    const pageDirection = getInboxSurfacePageDirection(event.key, {
      metaKey: event.metaKey,
      ctrlKey: event.ctrlKey,
      altKey: event.altKey,
      shiftKey: event.shiftKey,
      targetIsEditable: false,
    });
    if (pageDirection !== null) {
      event.preventDefault();
      moveFocusByPage(pageDirection);
      return;
    }

    if (
      event.key === "Enter" &&
      currentItem &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.altKey &&
      !event.shiftKey &&
      (event.target === listRef.current ||
        event.target === rowRefs.current.get(currentItem.threadId))
    ) {
      event.preventDefault();
      onOpen(currentItem);
      return;
    }

    if (
      currentItem &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.altKey &&
      !event.shiftKey &&
      event.key.toLowerCase() === "o"
    ) {
      event.preventDefault();
      onOpen(currentItem);
      return;
    }

    if (event.key === "Escape" && actionSelectionSet.size > 0) {
      event.preventDefault();
      clearActionSelection();
      return;
    }

    if (event.key === "Escape" && searchQuery.trim() && onMoveFocusOutOfList) {
      event.preventDefault();
      event.stopPropagation();
      onMoveFocusOutOfList("search");
    }
  }

  const scrollRafRef = useRef<number | null>(null);
  const scrollLoadMoreCheckRef = useRef<() => void>(() => {});
  scrollLoadMoreCheckRef.current = () => {
    const list = listRef.current;
    if (
      !list ||
      isLoading ||
      !hasMore ||
      isLoadingMore ||
      loadMoreError ||
      list.scrollTop + list.clientHeight < list.scrollHeight - 120
    ) {
      return;
    }
    onLoadMore?.();
  };

  useEffect(() => {
    return () => {
      if (
        scrollRafRef.current !== null &&
        typeof cancelAnimationFrame === "function"
      ) {
        cancelAnimationFrame(scrollRafRef.current);
        scrollRafRef.current = null;
      }
    };
  }, []);

  function handleListScroll() {
    if (
      isLoading ||
      !hasMore ||
      isLoadingMore ||
      loadMoreError ||
      scrollRafRef.current !== null
    ) {
      return;
    }
    if (typeof requestAnimationFrame !== "function") {
      scrollLoadMoreCheckRef.current();
      return;
    }
    scrollRafRef.current = requestAnimationFrame(() => {
      scrollRafRef.current = null;
      scrollLoadMoreCheckRef.current();
    });
  }

  return (
    <section
      aria-label={t("mail.inbox.conversations")}
      className="inbox-surface flex min-h-0 min-w-0 flex-1 flex-col"
      data-ask-ai-open={askAiOpen ? "true" : undefined}
    >
      <TooltipProvider delayDuration={800}>
        <header className="inbox-surface__header flex h-[78px] shrink-0 items-center border-b border-border/70 pr-5 pl-[19px]">
          {!native ? (
            <Button
              aria-label={t("mail.navigation.switchFolders")}
              className="inbox-surface__menu mr-[22px] size-7 shrink-0 rounded-sm text-muted-foreground"
              disabled={!onOpenNavigation}
              onClick={onOpenNavigation}
              size="icon"
              title={t("mail.navigation.switchFolders")}
              type="button"
              variant="ghost"
            >
              <IconMenu2 aria-hidden="true" className="size-4" />
            </Button>
          ) : null}
          {showSplitTabs ? (
            <div
              aria-label={t("mail.inbox.splitsLabel")}
              className="inbox-surface__tabs flex min-w-0 flex-1 items-center gap-[27px] overflow-x-auto"
              role="tablist"
            >
              {visibleSplits.map((split, index) => {
                const active = split.id === activeSplitId;
                return (
                  <button
                    aria-selected={active}
                    aria-controls={panelId}
                    className="inbox-surface__tab relative flex h-[78px] shrink-0 items-center gap-[5px] whitespace-nowrap transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    id={`${surfaceId}-tab-${index}`}
                    key={split.id}
                    onClick={() => {
                      if (active) onActiveSplitClick?.(split.id);
                      else onSplitChange(split.id);
                    }}
                    onKeyDown={(event) => {
                      if (
                        (event.key !== "ArrowLeft" &&
                          event.key !== "ArrowRight") ||
                        event.altKey ||
                        event.ctrlKey ||
                        event.metaKey ||
                        event.shiftKey
                      )
                        return;
                      event.preventDefault();
                      event.stopPropagation();
                      const direction = event.key === "ArrowRight" ? 1 : -1;
                      const next =
                        visibleSplits[
                          (index + direction + visibleSplits.length) %
                            visibleSplits.length
                        ];
                      if (!next || next.id === split.id) return;
                      splitTabRefs.current
                        .get(next.id)
                        ?.focus({ preventScroll: true });
                      onSplitChange(next.id);
                    }}
                    role="tab"
                    tabIndex={
                      active || (activeSplitIndex < 0 && index === 0) ? 0 : -1
                    }
                    ref={(element) => {
                      if (element) splitTabRefs.current.set(split.id, element);
                      else splitTabRefs.current.delete(split.id);
                    }}
                    type="button"
                  >
                    <span>{splitLabel(split)}</span>
                    {split.unread !== undefined &&
                    split.unread > 0 &&
                    split.unread <= 999 ? (
                      <span className="inbox-surface__tab-count tabular-nums">
                        {split.unread}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          ) : null}
          {toolbar}
        </header>

        <div
          aria-label={
            activeSplit && showSplitTabs
              ? undefined
              : t("mail.inbox.conversations")
          }
          aria-labelledby={showSplitTabs ? activeTabId : undefined}
          className="inbox-surface__panel flex min-h-0 flex-1 flex-col"
          id={panelId}
          role={activeSplit && showSplitTabs ? "tabpanel" : "region"}
          tabIndex={-1}
        >
          {!isLoading &&
          !error &&
          !accountSelectionRequired &&
          !needsReauth &&
          !notConnected &&
          accountChoices &&
          accountChoices.length > 1 ? (
            <div className="inbox-surface__account-row flex min-h-10 shrink-0 items-center justify-end border-b border-border/50 px-5 py-1.5">
              <label className="flex items-center gap-2 text-[11px] text-muted-foreground">
                <span>{t("mail.inbox.account")}</span>
                <Select
                  {...(selectedAccount !== undefined
                    ? { value: selectedAccount }
                    : {})}
                  {...(onAccountChange
                    ? { onValueChange: onAccountChange }
                    : {})}
                >
                  <SelectTrigger
                    aria-label={t("mail.inbox.chooseGmailAccount")}
                    className="h-7 w-auto max-w-[260px] border-0 bg-transparent px-1 text-right text-[11px] shadow-none focus:ring-1"
                    disabled={!onAccountChange}
                    size="sm"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent align="end">
                    {accountChoices.map((account) => (
                      <SelectItem key={account.email} value={account.email}>
                        {account.status === "needs_reauth"
                          ? `${account.email} (${t("mail.inbox.needsReconnect")})`
                          : account.email}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>
            </div>
          ) : null}

          <div
            aria-label={
              activeSplit && showSplitTabs
                ? t("mail.inbox.splitConversations", {
                    split: splitLabel(activeSplit),
                  })
                : t("mail.inbox.conversations")
            }
            aria-live="polite"
            className="inbox-surface__list min-h-0 flex-1 overflow-auto"
            onKeyDown={
              manageListKeyboardNavigation ? handleListKeyDown : undefined
            }
            onScroll={handleListScroll}
            ref={listRef}
            role="list"
            tabIndex={-1}
          >
            {isLoading ? <LoadingRows label={t("mail.inbox.loading")} /> : null}

            {!isLoading && error && !needsReauth ? (
              <div className="inbox-surface__message" role="alert">
                <p>{t("mail.inbox.loadError")}</p>{" "}
                <Button
                  disabled={!onRetry}
                  onClick={onRetry}
                  size="sm"
                  type="button"
                  variant="ghost"
                >
                  {t("mail.inbox.tryAgain")}
                </Button>
              </div>
            ) : null}

            {!isLoading && !error && accountSelectionRequired ? (
              <div className="inbox-surface__message">
                <section aria-labelledby={accountPickerTitleId}>
                  <h2 id={accountPickerTitleId}>
                    {t("mail.inbox.chooseGmailAccount")}
                  </h2>
                  {accountChoices && accountChoices.length > 0 ? (
                    <Select
                      {...(selectedAccount !== undefined
                        ? { value: selectedAccount }
                        : {})}
                      {...(onAccountChange
                        ? { onValueChange: onAccountChange }
                        : {})}
                    >
                      <SelectTrigger
                        aria-label={t("mail.inbox.chooseGmailAccount")}
                        disabled={!onAccountChange}
                      >
                        <SelectValue
                          placeholder={t("mail.inbox.selectAccount")}
                        />
                      </SelectTrigger>
                      <SelectContent>
                        {accountChoices.map((account) => (
                          <SelectItem key={account.email} value={account.email}>
                            {account.status === "needs_reauth"
                              ? `${account.email} (${t("mail.inbox.needsReconnect")})`
                              : account.email}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <>
                      <p>{t("mail.inbox.noGmailAccounts")}</p>
                      <Button
                        disabled={!onRetry}
                        onClick={onRetry}
                        size="sm"
                        type="button"
                        variant="ghost"
                      >
                        {t("mail.inbox.tryAgain")}
                      </Button>
                    </>
                  )}
                </section>
              </div>
            ) : null}

            {!isLoading && needsReauth ? (
              <div className="inbox-surface__message">
                <p>{t("mail.inbox.needsReconnect")}</p>
                {selectedAccount ? (
                  <p className="text-muted-foreground">
                    {t("mail.inbox.connectionNeedsAttention", {
                      account: selectedAccount,
                    })}
                  </p>
                ) : null}
                <Button
                  disabled={!onReconnect}
                  onClick={onReconnect}
                  size="sm"
                  type="button"
                  variant="ghost"
                >
                  {t("mail.inbox.reconnectGmail")}
                </Button>
              </div>
            ) : null}

            {!isLoading && !error && notConnected ? (
              <div className="inbox-surface__message">
                <p>{t("mail.workspace.gmailNotConnected")}</p>
                <Button
                  disabled={!onConnect}
                  onClick={onConnect}
                  size="sm"
                  type="button"
                  variant="ghost"
                >
                  {t("mail.workspace.connectGmail")}
                </Button>
              </div>
            ) : null}

            {!isLoading &&
            !error &&
            !accountSelectionRequired &&
            !notConnected &&
            !needsReauth &&
            items.length === 0 &&
            (emptyListState?.kind === "partial-offline" ||
              (!hasMore && !isLoadingMore && !loadMoreError)) &&
            !(
              emptyListState?.kind === "mailbox-empty" && !searchQuery.trim()
            ) ? (
              <div
                className={`inbox-surface__message${searchQuery ? " inbox-surface__message--search" : ""}`}
              >
                <p>
                  {emptyListState?.kind === "partial-offline"
                    ? emptyListState.message
                    : searchQuery
                      ? t("mail.inbox.noMatches")
                      : t("mail.inbox.noConversations")}
                </p>
              </div>
            ) : null}

            {!isLoading &&
            !error &&
            !accountSelectionRequired &&
            !notConnected &&
            !needsReauth ? (
              <div className="inbox-surface__rows">
                {items.map((item) => {
                  const focused = item.threadId === focusedThreadId;
                  const highlighted =
                    !searchQuery.trim() && item.threadId === selectedThreadId;
                  const actionSelected = actionSelectionSet.has(item.threadId);
                  const subject = item.subject || t("mail.inbox.noSubject");
                  const draftRecipient = getDraftRowRecipient(item);
                  const showLabel =
                    Boolean(item.displayLabel) &&
                    (searchQuery.trim().length === 0 ||
                      isLabelOnlySearchQuery(searchQuery));
                  return (
                    <div
                      aria-current={highlighted ? "true" : undefined}
                      className="inbox-surface__row"
                      data-action-selected={actionSelected ? "true" : undefined}
                      data-focused={focused ? "true" : undefined}
                      data-has-label={showLabel ? "true" : undefined}
                      data-highlighted={highlighted ? "true" : undefined}
                      data-inbox-thread-id={item.threadId}
                      data-unread={
                        getMailThreadUnreadState(item, item.isUnread)
                          ? "true"
                          : undefined
                      }
                      key={item.threadId}
                      role="listitem"
                    >
                      <Button
                        aria-label={subject}
                        aria-pressed={actionSelected}
                        className="inbox-surface__select"
                        onClick={(event) => {
                          event.stopPropagation();
                          toggleActionSelection(item);
                        }}
                        onFocus={() => {
                          setFocusedThreadId(item.threadId);
                          onRowFocus?.(item);
                        }}
                        size="icon"
                        title={t("mail.thread.conversationActions")}
                        type="button"
                        variant="ghost"
                      >
                        {actionSelected ? (
                          <IconSquareCheck aria-hidden="true" />
                        ) : (
                          <IconSquare aria-hidden="true" />
                        )}
                      </Button>
                      <button
                        className="inbox-surface__main"
                        data-has-label={showLabel ? "true" : undefined}
                        data-thread-id={item.threadId}
                        onClick={() => onOpen(item)}
                        onFocus={() => {
                          setFocusedThreadId(item.threadId);
                          onRowFocus?.(item);
                        }}
                        ref={(element) => {
                          if (element)
                            rowRefs.current.set(item.threadId, element);
                          else rowRefs.current.delete(item.threadId);
                        }}
                        tabIndex={
                          item.threadId ===
                          (focusedThreadId ?? items[0]?.threadId)
                            ? 0
                            : -1
                        }
                        type="button"
                      >
                        <span
                          className="inbox-surface__sender"
                          onMouseEnter={() => {
                            if (item.fromEmail) onPreviewContact?.(item);
                          }}
                        >
                          {draftRecipient ? (
                            <>
                              <span className="inbox-surface__draft-status">
                                {t("mail.compose.draft")}
                              </span>
                              <span className="inbox-surface__draft-recipient">
                                {` ${t("mail.compose.to").toLocaleLowerCase()} ${draftRecipient}`}
                              </span>
                            </>
                          ) : (
                            item.from
                          )}
                          {searchQuery.trim().length > 0 &&
                          item.messageCount > 1 ? (
                            <span className="inbox-surface__thread-count">
                              {` (${item.messageCount})`}
                            </span>
                          ) : null}
                        </span>
                        {showLabel ? (
                          <>
                            <span className="inbox-surface__label-slot">
                              <span className="inbox-surface__label">
                                {item.displayLabel}
                              </span>
                            </span>
                            <span
                              aria-hidden="true"
                              className="inbox-surface__label-gap"
                            />
                          </>
                        ) : null}
                        <span className="inbox-surface__subject">
                          {highlightQuery(subject, searchQuery)}
                        </span>
                        {showLabel ? (
                          <span
                            aria-hidden="true"
                            className="inbox-surface__preview-gap"
                          />
                        ) : null}
                        <span className="inbox-surface__snippet">
                          {item.snippet}
                        </span>
                        {showLabel ? (
                          <span
                            aria-hidden="true"
                            className="inbox-surface__spacer"
                          />
                        ) : null}
                        <time
                          className="inbox-surface__date"
                          dateTime={item.date}
                        >
                          {formatInboxListDate(item.date, locale)}
                        </time>
                      </button>
                      <div
                        aria-label={t("mail.thread.conversationActions")}
                        className="inbox-surface__actions"
                        role="group"
                      >
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              aria-label={t("mail.thread.markNotDoneAction")}
                              className="inbox-surface__action inbox-surface__action--complete"
                              disabled={!canEditCurrentInbox}
                              onClick={() =>
                                canEditSample
                                  ? onSetSampleTriage?.(item, {
                                      isArchived: true,
                                    })
                                  : canEditGmail
                                    ? onGmailOperation?.({
                                        type: "archive",
                                        threadIds: [item.threadId],
                                      })
                                    : undefined
                              }
                              size="icon"
                              type="button"
                              variant="ghost"
                            >
                              <IconCheck aria-hidden="true" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>
                            {t("mail.thread.markNotDoneAction")}
                          </TooltipContent>
                        </Tooltip>
                        {useReminderPicker ? (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                aria-label={t("mail.thread.remindMeAction")}
                                className="inbox-surface__action"
                                disabled={
                                  !canEditCurrentInbox && !onRequestReminder
                                }
                                onClick={() => onRequestReminder?.(item)}
                                size="icon"
                                type="button"
                                variant="ghost"
                              >
                                <span
                                  aria-hidden="true"
                                  className="inbox-surface__reminder-glyph"
                                >
                                  <IconSquare strokeWidth={1.5} />
                                  <IconClock strokeWidth={1.5} />
                                </span>
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>
                              {t("mail.thread.remindMeAction")}
                            </TooltipContent>
                          </Tooltip>
                        ) : (
                          <Tooltip>
                            <DropdownMenu
                              open={openReminderThreadId === item.threadId}
                              onOpenChange={(open) =>
                                setOpenReminderThreadId(
                                  open ? item.threadId : null,
                                )
                              }
                            >
                              <TooltipTrigger asChild>
                                <DropdownMenuTrigger asChild>
                                  <Button
                                    aria-label={t("mail.thread.remindMeAction")}
                                    className="inbox-surface__action"
                                    disabled={!canEditCurrentInbox}
                                    size="icon"
                                    type="button"
                                    variant="ghost"
                                  >
                                    <span
                                      aria-hidden="true"
                                      className="inbox-surface__reminder-glyph"
                                    >
                                      <IconSquare strokeWidth={1.5} />
                                      <IconClock strokeWidth={1.5} />
                                    </span>
                                  </Button>
                                </DropdownMenuTrigger>
                              </TooltipTrigger>
                              <TooltipContent>
                                {t("mail.thread.remindMeAction")}
                              </TooltipContent>
                              <DropdownMenuContent align="end" sideOffset={4}>
                                <DropdownMenuItem
                                  onSelect={() =>
                                    setReminder(item, "later-today")
                                  }
                                >
                                  {t("mail.thread.remindLaterToday")}
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onSelect={() =>
                                    setReminder(item, "tomorrow-morning")
                                  }
                                >
                                  {t("mail.thread.remindTomorrowMorning")}
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onSelect={() =>
                                    setReminder(item, "next-week")
                                  }
                                >
                                  {t("mail.thread.remindNextWeek")}
                                </DropdownMenuItem>
                                {canEditSample && hasThreadReminder(item) ? (
                                  <DropdownMenuItem
                                    onSelect={() =>
                                      onSetSampleTriage?.(item, {
                                        reminder: null,
                                      })
                                    }
                                  >
                                    {t("mail.thread.clearReminder")}
                                  </DropdownMenuItem>
                                ) : null}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </Tooltip>
                        )}
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              aria-label={t("mail.thread.openCommand")}
                              className="inbox-surface__action"
                              disabled={!onOpenCommand}
                              onClick={() => onOpenCommand?.(item)}
                              size="icon"
                              type="button"
                              variant="ghost"
                            >
                              <IconBolt aria-hidden="true" className="size-4" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>
                            {t("mail.thread.openCommand")}
                          </TooltipContent>
                        </Tooltip>
                      </div>
                    </div>
                  );
                })}
                {hasMore ? (
                  <div className="inbox-surface__more" aria-live="polite">
                    {loadMoreError ? (
                      <Button
                        disabled={!onRetryLoadMore}
                        onClick={onRetryLoadMore}
                        size="sm"
                        type="button"
                        variant="ghost"
                      >
                        {t("mail.inbox.tryAgain")}
                      </Button>
                    ) : isLoadingMore ? (
                      <span
                        aria-label={t("mail.inbox.loading")}
                        role="status"
                      />
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </TooltipProvider>
    </section>
  );
}
