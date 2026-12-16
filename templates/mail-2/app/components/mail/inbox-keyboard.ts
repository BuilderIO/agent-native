import { canCollapseItem } from "./thread-message-cycle";

export function getNextInboxSelectionIndex(
  itemCount: number,
  currentIndex: number,
  direction: 1 | -1,
) {
  if (itemCount === 0) return null;
  if (currentIndex < 0) return direction === 1 ? 0 : itemCount - 1;
  return Math.min(itemCount - 1, Math.max(0, currentIndex + direction));
}

export function getInboxLetterNavigationDirection(key: string): 1 | -1 | null {
  const normalizedKey = key.toLowerCase();
  if (normalizedKey === "j" || normalizedKey === "n") return 1;
  if (normalizedKey === "k" || normalizedKey === "p") return -1;
  return null;
}

export function isInboxPlatformModifierClick(
  event: { metaKey: boolean; ctrlKey: boolean },
  platform: string,
) {
  const isApplePlatform = /Mac|iPhone|iPad|iPod/i.test(platform);
  return isApplePlatform ? event.metaKey : event.ctrlKey;
}

export function isAskAiNewConversationShortcut(
  event: Pick<
    KeyboardEvent,
    "metaKey" | "ctrlKey" | "shiftKey" | "altKey" | "code"
  >,
) {
  return (
    (event.metaKey || event.ctrlKey) &&
    event.shiftKey &&
    !event.altKey &&
    event.code === "KeyJ"
  );
}

export function isInboxSearchShortcut(key: string) {
  return key === "/" || key === "&";
}

export function toggleInboxFilter(filters: readonly string[], filter: string) {
  return filters.includes(filter) ? [] : [filter];
}

export function toggleInboxSearchFilter(
  query: string,
  filter: "unread" | "important",
) {
  const token = new RegExp(
    `"[^"]*(?:"|$)|(?<=^|\\s)is:${filter}(?=\\s|$)\\s*`,
    "gi",
  );
  const without = query.replace(token, (match) =>
    match.startsWith('"') ? match : "",
  );
  return without !== query
    ? without.trim()
    : [query.trim(), `is:${filter}`].filter(Boolean).join(" ");
}

export function resolveInboxListRegionShortcut(
  event: Pick<
    KeyboardEvent,
    "key" | "metaKey" | "ctrlKey" | "shiftKey" | "altKey"
  > & { code?: string | undefined },
  context: {
    blocked: boolean;
    editable: boolean;
    searchField: boolean;
    listRegion: boolean;
    platform?: "mac" | "other" | undefined;
  },
) {
  if (context.blocked || !context.listRegion || event.altKey) return null;
  const command = event.metaKey || event.ctrlKey;
  const searchToggleModifier =
    context.platform === "mac" ? event.metaKey : event.ctrlKey;
  if (event.key === "/" && searchToggleModifier && !event.shiftKey) {
    return !context.editable || context.searchField
      ? { type: "toggle-search" as const }
      : null;
  }
  // H (or Cmd/Ctrl+Shift+H) opens the reminder picker for the highlighted
  // reminders palette. The modified form is checked before the plain-command
  // guard below so it is not dropped.
  if (
    !context.editable &&
    command &&
    event.shiftKey &&
    event.key.toLowerCase() === "h"
  )
    return { type: "open-reminder-picker" as const };
  if (command || context.editable) return null;
  if (!event.shiftKey && event.key.toLowerCase() === "h")
    return { type: "open-reminder-picker" as const };
  if (
    isInboxSearchShortcut(event.key) &&
    !(event.shiftKey && event.code === "Slash")
  )
    return { type: "toggle-search" as const };
  if (!event.shiftKey && event.key.toLowerCase() === "l")
    return { type: "open-label-picker" as const };
  // binds it for the list regions.
  if (!event.shiftKey && event.key.toLowerCase() === "v")
    return { type: "open-move-picker" as const };
  // B opens Create Event from the highlighted conversation, matching the
  // source's THREAD_LIST binding of "b" to Create Event / Instant Event.
  if (!event.shiftKey && event.key.toLowerCase() === "b")
    return { type: "open-create-event" as const };
  // I opens the highlighted conversation with its summary already running,
  // _showCurrentThreadWithSummary (entry.js:2312xx). Thread-scope "i" keeps
  // toggling in MailThreadSummary, so the list region only owns it here.
  if (!event.shiftKey && event.key.toLowerCase() === "i")
    return { type: "summarize-conversation" as const };
  if (!event.shiftKey) return null;
  const filters: Record<string, "unread" | "starred" | "important"> = {
    u: "unread",
    s: "starred",
    i: "important",
  };
  const filter = filters[event.key.toLowerCase()];
  return filter ? { type: "toggle-filter" as const, filter } : null;
}

export function getInboxEscapeAction(state: {
  threadOpen: boolean;
  actionSelected: boolean;
  queryPresent: boolean;
  searchOpen: boolean;
  askAiOpen: boolean;
  /** A list filter is applied (Shift+U and friends). */
  filtersActive?: boolean;
  /** The list is a folder or label view rather than the account home list. */
  offHome?: boolean;
  focusedMessage?: {
    id: string;
    expanded: boolean;
    draftId?: string | null;
    isShared?: boolean;
  };
  messagePaneItems?: readonly { id: string; isTrashed?: boolean }[];
  focusRegion?: string;
  shortcutsDisabled?: boolean;
}) {
  if (
    state.threadOpen &&
    state.focusedMessage?.expanded &&
    state.focusRegion === "thread-messages" &&
    !state.shortcutsDisabled &&
    canCollapseItem(state.focusedMessage, state.messagePaneItems ?? [])
  )
    return "collapse-message";
  if (state.threadOpen) return "close-thread";
  if (state.actionSelected) return "clear-selection";
  if (state.queryPresent) return "clear-query";
  if (state.searchOpen) return "close-search";
  if (state.askAiOpen) return "close-ask-ai";
  if (state.filtersActive || state.offHome) return "reset-list";
  return null;
}

export function getNextInboxSplitIndex(
  currentIndex: number,
  splitCount: number,
  direction: 1 | -1,
) {
  if (splitCount === 0) return null;
  return (currentIndex + direction + splitCount) % splitCount;
}

export function reduceActionSelection(
  selectedThreadId: string | null,
  action: { type: "toggle"; threadId: string } | { type: "clear" },
) {
  if (action.type === "clear") return null;
  return selectedThreadId === action.threadId ? null : action.threadId;
}

export type InboxRowSelection = {
  selectedThreadIds: ReadonlySet<string>;
  anchorThreadId: string | null;
  focusThreadId: string | null;
  rangeThreadIds: ReadonlySet<string>;
  selectAllThreadIds?: ReadonlySet<string>;
  selectFromRepeat?: number;
};

export const EMPTY_INBOX_ROW_SELECTION: InboxRowSelection = {
  selectedThreadIds: new Set<string>(),
  anchorThreadId: null,
  focusThreadId: null,
  rangeThreadIds: new Set<string>(),
};

export function reduceInboxRowSelection(
  current: InboxRowSelection,
  action:
    | { type: "toggle"; threadId: string; orderedThreadIds?: readonly string[] }
    | {
        type: "range";
        threadId: string;
        orderedThreadIds: readonly string[];
      }
    | {
        type: "extend";
        threadId: string;
        direction: 1 | -1;
        orderedThreadIds: readonly string[];
      }
    | {
        type: "select-from" | "select-all";
        threadId: string;
        orderedThreadIds: readonly string[];
      }
    | { type: "clear" },
): InboxRowSelection {
  if (action.type === "clear") return EMPTY_INBOX_ROW_SELECTION;

  if (action.type === "select-from" || action.type === "select-all") {
    const ids = action.orderedThreadIds;
    if (!ids.length) return current;
    if (
      action.type === "select-all" &&
      ids.every((id) => current.selectedThreadIds.has(id))
    ) {
      return EMPTY_INBOX_ROW_SELECTION;
    }
    const start =
      action.type === "select-all" ? 0 : ids.indexOf(action.threadId);
    if (start < 0) return current;
    const lastId = ids[ids.length - 1];
    const startId = ids[start];
    if (lastId === undefined || startId === undefined) return current;
    const range = ids.slice(start);
    const repeatedFromCutoff =
      action.type === "select-from" &&
      current.focusThreadId === action.threadId &&
      Boolean(current.selectAllThreadIds?.has(action.threadId));
    return {
      ...(repeatedFromCutoff
        ? { selectFromRepeat: (current.selectFromRepeat ?? 0) + 1 }
        : current.selectFromRepeat !== undefined
          ? { selectFromRepeat: current.selectFromRepeat }
          : {}),
      selectedThreadIds: new Set([...current.selectedThreadIds, ...range]),
      anchorThreadId: lastId,
      focusThreadId: startId,
      rangeThreadIds: new Set(range),
      selectAllThreadIds: new Set([
        ...(current.selectAllThreadIds ?? []),
        ...range,
      ]),
    };
  }

  if (
    action.type === "extend" ||
    (action.type === "toggle" && action.orderedThreadIds)
  ) {
    const ids = action.orderedThreadIds!;
    const selected = new Set(current.selectedThreadIds);
    let anchor = current.anchorThreadId;
    let focus = current.focusThreadId;
    const rank = (id: string | null) => (id === null ? -1 : ids.indexOf(id));
    const firstRange = () => {
      const start = ids.findIndex((id) => selected.has(id));
      if (start < 0) {
        anchor = null;
        focus = null;
        return;
      }
      let end = start;
      while (end + 1 < ids.length) {
        const next = ids[end + 1];
        if (next === undefined || !selected.has(next)) break;
        end++;
      }
      const anchorId = ids[start];
      const focusId = ids[end];
      if (anchorId === undefined || focusId === undefined) {
        anchor = null;
        focus = null;
        return;
      }
      anchor = anchorId;
      focus = focusId;
    };
    const merge = () => {
      let a = rank(anchor),
        f = rank(focus);
      if (a < 0 || f < 0) return;
      const fBefore = ids[f - 1];
      const fAfter = ids[f + 1];
      if (
        fBefore !== undefined &&
        fAfter !== undefined &&
        selected.has(fBefore) &&
        selected.has(fAfter)
      ) {
        const direction = f > a ? 1 : -1;
        while (true) {
          const candidate = ids[f + direction];
          if (
            candidate === undefined ||
            !selected.has(candidate) ||
            current.selectAllThreadIds?.has(candidate)
          )
            break;
          f += direction;
        }
        const nextFocus = ids[f];
        if (nextFocus !== undefined) focus = nextFocus;
      }
      const aBefore = ids[a - 1];
      const aAfter = ids[a + 1];
      if (
        aBefore !== undefined &&
        aAfter !== undefined &&
        selected.has(aBefore) &&
        selected.has(aAfter)
      ) {
        const direction = f > a ? -1 : 1;
        while (true) {
          const candidate = ids[a + direction];
          if (candidate === undefined || !selected.has(candidate)) break;
          a += direction;
        }
        const nextAnchor = ids[a];
        if (nextAnchor !== undefined) anchor = nextAnchor;
      }
    };
    const a = rank(anchor),
      f = rank(focus);
    let rangeHasGap = a < 0 || f < 0;
    if (!rangeHasGap) {
      const start = Math.min(a, f);
      const end = Math.max(a, f);
      for (let i = start; i <= end; i++) {
        if (!selected.has(ids[i]!)) {
          rangeHasGap = true;
          break;
        }
      }
    }
    if (!selected.size) {
      anchor = null;
      focus = null;
    } else if (rangeHasGap) firstRange();
    const target = rank(action.threadId);
    if (target < 0) return current;
    if (action.type === "extend") {
      if (focus === null) {
        anchor = action.threadId;
        focus = action.threadId;
        selected.add(action.threadId);
        const next = ids[target + action.direction];
        if (next) {
          focus = next;
          selected.add(next);
        }
        merge();
      } else {
        const anchorRank = rank(anchor),
          focusRank = rank(focus);
        const next = ids[focusRank + action.direction];
        if (next) {
          if (
            anchor !== focus &&
            (anchorRank < focusRank ? 1 : -1) !== action.direction
          )
            selected.delete(focus);
          focus = next;
          if (!selected.has(next)) {
            selected.add(next);
            merge();
          }
        }
      }
    } else if (selected.has(action.threadId)) {
      const anchorRank = rank(anchor),
        focusRank = rank(focus);
      if (anchor === focus && anchor === action.threadId) {
        selected.delete(action.threadId);
        firstRange();
      } else if (
        focus !== null &&
        target >= Math.min(anchorRank, focusRank) &&
        target <= Math.max(anchorRank, focusRank)
      ) {
        const direction = focusRank > anchorRank ? 1 : -1;
        if (anchor === action.threadId)
          anchor = ids[anchorRank + direction] ?? null;
        else if (focus === action.threadId)
          focus = ids[focusRank - direction] ?? null;
        else anchor = ids[target + direction] ?? null;
        selected.delete(action.threadId);
        if (focus === null) firstRange();
      } else selected.delete(action.threadId);
    } else {
      const anchorRank = rank(anchor),
        focusRank = rank(focus);
      if (focus === null || Math.abs(focusRank - target) !== 1) {
        anchor =
          focus !== null && Math.abs(anchorRank - target) === 1
            ? focus
            : action.threadId;
      }
      focus = action.threadId;
      selected.add(action.threadId);
      merge();
    }
    const anchorRank = rank(anchor),
      focusRank = rank(focus);
    return {
      ...current,
      selectedThreadIds: selected,
      anchorThreadId: anchor,
      focusThreadId: focus,
      rangeThreadIds: new Set(
        anchorRank < 0 || focusRank < 0
          ? []
          : ids.slice(
              Math.min(anchorRank, focusRank),
              Math.max(anchorRank, focusRank) + 1,
            ),
      ),
    };
  }

  if (action.type === "toggle") {
    const selectedThreadIds = new Set(current.selectedThreadIds);
    const rangeThreadIds = new Set(current.rangeThreadIds);
    if (selectedThreadIds.has(action.threadId)) {
      selectedThreadIds.delete(action.threadId);
      rangeThreadIds.delete(action.threadId);
    } else {
      selectedThreadIds.add(action.threadId);
    }

    const anchorThreadId =
      current.anchorThreadId && selectedThreadIds.has(current.anchorThreadId)
        ? current.anchorThreadId
        : (selectedThreadIds.values().next().value ?? null);
    return {
      ...current,
      selectedThreadIds,
      anchorThreadId,
      focusThreadId: selectedThreadIds.has(action.threadId)
        ? action.threadId
        : (selectedThreadIds.values().next().value ?? null),
      rangeThreadIds,
    };
  }

  const orderedThreadIds = [...new Set(action.orderedThreadIds)];
  const focusIndex = orderedThreadIds.indexOf(action.threadId);
  if (focusIndex < 0) return current;

  if (current.selectedThreadIds.size === 0) {
    return {
      ...current,
      selectedThreadIds: new Set([action.threadId]),
      anchorThreadId: action.threadId,
      focusThreadId: action.threadId,
      rangeThreadIds: new Set(),
    };
  }

  const anchorThreadId =
    (current.anchorThreadId && orderedThreadIds.includes(current.anchorThreadId)
      ? current.anchorThreadId
      : [...current.selectedThreadIds].find((threadId) =>
          orderedThreadIds.includes(threadId),
        )) ?? action.threadId;
  const anchorIndex = orderedThreadIds.indexOf(anchorThreadId);
  const nextRangeThreadIds = new Set(
    orderedThreadIds.slice(
      Math.min(anchorIndex, focusIndex),
      Math.max(anchorIndex, focusIndex) + 1,
    ),
  );
  const selectedThreadIds = new Set(
    [...current.selectedThreadIds].filter(
      (threadId) => !current.rangeThreadIds.has(threadId),
    ),
  );
  for (const threadId of nextRangeThreadIds) {
    selectedThreadIds.add(threadId);
  }

  return {
    ...current,
    selectedThreadIds,
    anchorThreadId,
    focusThreadId: action.threadId,
    rangeThreadIds: nextRangeThreadIds,
  };
}

let pointerHasMoved = false;
if (typeof window !== "undefined") {
  window.addEventListener(
    "pointermove",
    () => {
      pointerHasMoved = true;
    },
    { passive: true },
  );
}

/**
 * A list scrolling under a resting cursor makes the browser replay pointer events with no
 * movement; only a real move may take the highlight.
 */
export function isDeliberatePointerMove(event: {
  movementX: number;
  movementY: number;
  pointerType?: string;
  buttons?: number;
}): boolean {
  // A finger drag scrolls; selection follows the completed tap's click.
  if (event.pointerType === "touch") return false;
  if (event.buttons !== undefined && event.buttons !== 0) return false;
  const firstMove = !pointerHasMoved;
  pointerHasMoved = true;
  return firstMove || event.movementX !== 0 || event.movementY !== 0;
}
