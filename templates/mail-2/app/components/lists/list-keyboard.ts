export function getMailListSelectionDirection(
  key: string,
  itemCount: number,
  targetIsEditable: boolean,
  modifiers: {
    metaKey?: boolean;
    ctrlKey?: boolean;
    altKey?: boolean;
    shiftKey?: boolean;
    platform?: string;
  } = {},
): -1 | 1 | null {
  if (targetIsEditable || itemCount === 0) return null;

  const normalizedKey = key.toLocaleLowerCase();
  const {
    metaKey = false,
    ctrlKey = false,
    altKey = false,
    shiftKey = false,
  } = modifiers;
  const isUnmodified = !metaKey && !ctrlKey && !altKey && !shiftKey;
  const isPlatformNavigation = modifiers.platform?.includes("Mac")
    ? !metaKey && ctrlKey && !altKey && !shiftKey
    : !metaKey && !ctrlKey && altKey && !shiftKey;

  if (
    (isUnmodified && key === "ArrowDown") ||
    ((isUnmodified || isPlatformNavigation) &&
      (normalizedKey === "j" || normalizedKey === "n"))
  ) {
    return 1;
  }
  if (
    (isUnmodified && key === "ArrowUp") ||
    ((isUnmodified || isPlatformNavigation) &&
      (normalizedKey === "k" || normalizedKey === "p"))
  ) {
    return -1;
  }
  return null;
}

export function getMailListRangeSelectionDirection(
  key: string,
  shiftKey: boolean,
  itemCount: number,
  targetIsEditable: boolean,
  modifiers: { metaKey?: boolean; ctrlKey?: boolean; altKey?: boolean } = {},
): -1 | 1 | null {
  if (!shiftKey || modifiers.metaKey || modifiers.ctrlKey || modifiers.altKey) {
    return null;
  }
  if (targetIsEditable || itemCount === 0) return null;

  const normalizedKey = key.toLocaleLowerCase();
  if (key === "ArrowDown" || normalizedKey === "j") return 1;
  if (key === "ArrowUp" || normalizedKey === "k") return -1;
  return null;
}

export function getMailListBoundaryDirection(
  key: string,
  modifiers: {
    metaKey: boolean;
    ctrlKey: boolean;
    altKey: boolean;
    shiftKey: boolean;
    targetIsEditable: boolean;
    platform?: string;
  },
): "start" | "end" | null {
  if (modifiers.targetIsEditable || modifiers.altKey) return null;

  const normalizedKey = key.toLocaleLowerCase();
  const isMac = modifiers.platform?.includes("Mac") ?? false;
  const primaryModifier = isMac
    ? modifiers.metaKey && !modifiers.ctrlKey
    : modifiers.ctrlKey && !modifiers.metaKey;
  if (primaryModifier && !modifiers.shiftKey) {
    if (key === "ArrowUp") return "start";
    if (key === "ArrowDown") return "end";
    return null;
  }
  if (primaryModifier) return null;
  if (modifiers.metaKey || modifiers.ctrlKey) return null;

  if (!modifiers.shiftKey) {
    if (key === "Home") return "start";
    if (key === "End") return "end";
    return null;
  }
  return normalizedKey === "g" ? "end" : null;
}

export function getMailListPageDirection(
  key: string,
  modifiers: {
    metaKey: boolean;
    ctrlKey: boolean;
    altKey: boolean;
    shiftKey: boolean;
    targetIsEditable: boolean;
  },
): -1 | 1 | null {
  if (
    modifiers.targetIsEditable ||
    modifiers.metaKey ||
    modifiers.ctrlKey ||
    modifiers.altKey
  ) {
    return null;
  }

  if (!modifiers.shiftKey && (key === "PageDown" || key === " ")) return 1;
  if (
    (!modifiers.shiftKey && key === "PageUp") ||
    (modifiers.shiftKey && key === " ")
  ) {
    return -1;
  }
  return null;
}

export function getMailListPageTargetIndex(
  currentIndex: number,
  direction: 1 | -1,
  rowBounds: readonly ({ top: number; bottom: number } | null)[],
  viewport: { top: number; bottom: number } | null,
): number | null {
  const currentRow = rowBounds[currentIndex];
  const rowHeight = currentRow ? currentRow.bottom - currentRow.top : 0;
  if (
    !currentRow ||
    rowHeight <= 0 ||
    !viewport ||
    viewport.bottom <= viewport.top
  ) {
    return null;
  }

  let boundary =
    direction > 0
      ? viewport.bottom - rowHeight / 2
      : viewport.top + rowHeight / 2;

  if (direction > 0 && viewport.bottom - currentRow.top <= rowHeight * 1.5) {
    boundary += currentRow.top - viewport.top;
  } else if (direction < 0 && currentRow.top < viewport.top + rowHeight / 2) {
    boundary -= viewport.bottom - currentRow.bottom;
  }

  let targetIndex: number | null = null;
  let nearestDistance = Number.POSITIVE_INFINITY;

  rowBounds.forEach((row, index) => {
    if (
      !row ||
      (direction > 0 ? index <= currentIndex : index >= currentIndex)
    ) {
      return;
    }

    const distance =
      boundary < row.top
        ? row.top - boundary
        : boundary >= row.bottom
          ? boundary - row.bottom
          : 0;
    const isCloser = distance < nearestDistance;
    const breaksTieInDirection =
      distance === nearestDistance &&
      targetIndex !== null &&
      (direction > 0 ? index > targetIndex : index < targetIndex);
    if (isCloser || breaksTieInDirection) {
      nearestDistance = distance;
      targetIndex = index;
    }
  });

  return targetIndex;
}

export function getInboxSurfacePageDirection(
  key: string,
  modifiers: {
    metaKey: boolean;
    ctrlKey: boolean;
    altKey: boolean;
    shiftKey: boolean;
    targetIsEditable: boolean;
  },
): -1 | 1 | null {
  return getMailListPageDirection(key, modifiers);
}

export type MailListSelectionCommand =
  | "toggle-highlighted"
  | "select-from-highlighted"
  | "select-all"
  | "deselect-all";

export function getMailListSelectionCommand(
  key: string,
  modifiers: {
    metaKey: boolean;
    ctrlKey: boolean;
    altKey: boolean;
    shiftKey: boolean;
    targetIsEditable: boolean;
    platform?: string;
  },
): MailListSelectionCommand | null {
  if (modifiers.targetIsEditable) return null;

  const normalizedKey = key.toLocaleLowerCase();
  const isMac = modifiers.platform?.includes("Mac") ?? false;
  const hasPrimaryModifier = isMac
    ? modifiers.metaKey && !modifiers.ctrlKey
    : modifiers.ctrlKey && !modifiers.metaKey;
  if (hasPrimaryModifier && normalizedKey === "a") {
    if (modifiers.shiftKey && !modifiers.altKey) return "select-all";
    if (modifiers.altKey && !modifiers.shiftKey) return "deselect-all";
    if (!modifiers.altKey && !modifiers.shiftKey) {
      return "select-from-highlighted";
    }
    return null;
  }

  if (
    !modifiers.metaKey &&
    !modifiers.ctrlKey &&
    !modifiers.altKey &&
    !modifiers.shiftKey &&
    normalizedKey === "x"
  ) {
    return "toggle-highlighted";
  }

  return null;
}

export function getMailSplitNavigationDirection(
  key: string,
  shiftKey: boolean,
): -1 | 1 | null {
  if (key === "Tab") return shiftKey ? -1 : 1;
  return null;
}

export function getNextMailSplitIndex(
  currentIndex: number,
  splitCount: number,
  direction: -1 | 1,
): number | null {
  if (splitCount === 0) return null;
  const start = Math.min(Math.max(currentIndex, 0), splitCount - 1);
  return (start + direction + splitCount) % splitCount;
}
