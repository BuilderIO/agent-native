import { isMailDestinationSplitId } from "../../../shared/mail-destination-splits.js";

export const MAIL_SELECTION_APP_STATE_KEY = "mail-selection";
export const MAIL_SELECTED_SPLIT_KEY = "mail-2.selected-split";

export function readSelectedMailSplit(storage: Pick<Storage, "getItem">) {
  return storage.getItem(MAIL_SELECTED_SPLIT_KEY);
}

export function writeSelectedMailSplit(
  storage: Pick<Storage, "setItem">,
  splitId: string,
): void {
  storage.setItem(MAIL_SELECTED_SPLIT_KEY, splitId);
}

export function restoreSelectedMailSplit(
  params: URLSearchParams,
  storage: Pick<Storage, "getItem">,
): URLSearchParams {
  if (params.has("split")) return params;
  if (params.has("folder") || params.has("filters") || params.has("priority"))
    return params;
  const splitId = readSelectedMailSplit(storage);
  if (!splitId) return params;
  const restored = new URLSearchParams(params);
  restored.set("split", splitId);
  return restored;
}

export function isVisibleMailSplitId(
  splitId: string,
  visibleSplits?: readonly { id: string }[],
): boolean {
  return isMailDestinationSplitId(
    splitId,
    visibleSplits?.map(({ id }) => id),
  );
}

export function getVisibleMailSplits<
  T extends { id: string; total?: number; complete?: boolean },
>(
  splits: readonly T[],
  hideEmptySplits: readonly string[] = [],
  options: {
    selectedId?: string;
    countsIncomplete?: boolean;
    lastVisibility?: Map<string, boolean>;
    unseenVisible?: boolean;
  } = {},
) {
  return splits.filter((split) => {
    if (!isVisibleMailSplitId(split.id)) return false;
    if (!hideEmptySplits.includes(split.id) || split.id === options.selectedId)
      return true;
    const estimated =
      split.complete === undefined ? options.countsIncomplete : !split.complete;
    const visible =
      (split.total ?? 0) === 0 && estimated
        ? (options.lastVisibility?.get(split.id) ??
          options.unseenVisible ??
          true)
        : (split.total ?? 0) > 0;
    options.lastVisibility?.set(split.id, visible);
    return visible;
  });
}

export function getAdjacentMailSplit<T extends { id: string; total?: number }>(
  splits: readonly T[],
  currentSplitId: string,
  direction: 1 | -1,
  hideEmptySplits: readonly string[] = [],
) {
  const visibleSplits = getVisibleMailSplits(splits, hideEmptySplits);
  if (visibleSplits.length === 0) return null;

  const currentIndex = visibleSplits.findIndex(
    (split) => split.id === currentSplitId,
  );
  const startIndex =
    currentIndex >= 0 ? currentIndex : direction === 1 ? -1 : 0;
  const nextIndex =
    (startIndex + direction + visibleSplits.length) % visibleSplits.length;
  return visibleSplits[nextIndex] ?? null;
}

export function getMailTabSequence<T extends { id: string }>(
  splits: readonly T[],
  modsOn = true,
): Array<T | { id: "inbox" }> {
  if (!modsOn) {
    const originalTabs = splits.filter((split) => split.id !== "inbox");
    return originalTabs.length > 0 ? originalTabs : [...splits];
  }
  return [
    ...(splits.find((split) => split.id === "inbox")
      ? []
      : [{ id: "inbox" as const }]),
    ...splits,
  ];
}

export function getModsOffParams(
  params: URLSearchParams,
  splitId: string,
  splits: readonly { id: string }[],
): Record<string, null | string> | null {
  const firstSplit = splits.find(({ id }) => id !== "inbox")?.id;
  const leaveAllTab =
    splitId === "inbox" && firstSplit !== undefined && !params.has("folder");
  if (!leaveAllTab && !params.has("priority")) return null;
  return {
    priority: null,
    ...(leaveAllTab ? { split: firstSplit, selected: null } : {}),
  };
}

export function getPrioritySortStartupParams({
  savedSort,
  defaultToPriority,
  priorityTab,
  explicitSplit,
}: {
  savedSort: string | null;
  defaultToPriority: boolean;
  priorityTab: string | null;
  explicitSplit: string | null;
}): Record<string, string> | null {
  if (explicitSplit === "inbox") return { priority: "1" };
  if (!explicitSplit && priorityTab === "all") {
    return { priority: "1", split: "inbox" };
  }
  if (savedSort !== "priority" && !(savedSort === null && defaultToPriority))
    return null;
  const prioritySplit =
    priorityTab === "all"
      ? "inbox"
      : priorityTab === "other"
        ? "other"
        : "important";
  if (explicitSplit) {
    return explicitSplit === "important" || explicitSplit === "inbox"
      ? { priority: "1" }
      : null;
  }
  return {
    priority: "1",
    split: prioritySplit,
  };
}

export const MAIL_PRIORITY_RETURN_SPLIT_KEY = "mail-2.priority-return-split";

export function readPriorityReturnSplit(
  storage: Pick<Storage, "getItem">,
): string | null {
  return storage.getItem(MAIL_PRIORITY_RETURN_SPLIT_KEY);
}

export function writePriorityReturnSplit(
  storage: Pick<Storage, "setItem" | "removeItem">,
  splitId: string | null,
): void {
  if (splitId) storage.setItem(MAIL_PRIORITY_RETURN_SPLIT_KEY, splitId);
  else storage.removeItem(MAIL_PRIORITY_RETURN_SPLIT_KEY);
}

export function getPrioritySortToggleParams({
  sortedByPriority,
  currentSplit,
  priorityTab,
  returnSplit,
}: {
  sortedByPriority: boolean;
  currentSplit: string;
  priorityTab: string | null;
  returnSplit: string | null;
}): {
  params: Record<string, string | null>;
  returnSplit: string | null;
} {
  if (sortedByPriority) {
    return {
      params: {
        priority: null,
        split: returnSplit ?? currentSplit,
        selected: null,
      },
      returnSplit: null,
    };
  }
  return {
    params: {
      priority: "1",
      split:
        priorityTab === "all"
          ? "inbox"
          : priorityTab === "other"
            ? "other"
            : "important",
      selected: null,
    },
    returnSplit: currentSplit,
  };
}

export function createMailSelectionAppState(
  selectedThreadId: string | null,
  selectedAccountEmail: string | null,
) {
  return {
    selectedThreadId,
    selectedAccountEmail,
    selectedMessageIds: [] as string[],
  };
}
