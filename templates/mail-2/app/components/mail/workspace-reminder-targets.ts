export interface ReminderKeyInput {
  key: string;
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  repeat: boolean;
  isComposing: boolean;
  defaultPrevented: boolean;
}

export interface ReminderThreadLike {
  threadId: string;
  labels?: readonly string[] | null;
}

export interface ReminderContext<T extends ReminderThreadLike> {
  platform: "mac" | "other";
  blocked: boolean;
  editable: boolean;
  scopeAvailable: boolean;
  activeThreadId: string | null | undefined;
  selectedItem: T | null | undefined;
  visibleItems: readonly T[];
  highlightedThreadId: string | null | undefined;
  selectedThreadIds: ReadonlySet<string>;
}

const isDraft = (item: ReminderThreadLike) =>
  !!item.labels?.some((label) => label.toUpperCase() === "DRAFT");

function isReminderChord(e: ReminderKeyInput, platform: "mac" | "other") {
  if (e.key.toLowerCase() !== "h" || e.altKey) return false;
  // Unmodified h
  if (!e.shiftKey && !e.metaKey && !e.ctrlKey) return true;
  // Platform primary + Shift + h; the other primary key must not be held
  const primary =
    platform === "mac" ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey;
  return e.shiftKey && primary;
}

/**
 * Returns the threads a reminder shortcut should target, or null when the
 * event must not be handled. Pure: no DOM, no React.
 */
export function getWorkspaceReminderTargets<T extends ReminderThreadLike>(
  event: ReminderKeyInput,
  ctx: ReminderContext<T>,
): T[] | null {
  if (event.defaultPrevented || event.repeat || event.isComposing) return null;
  if (ctx.blocked || ctx.editable || !ctx.scopeAvailable) return null;
  if (!isReminderChord(event, ctx.platform)) return null;
  if (ctx.activeThreadId && !event.metaKey && !event.ctrlKey) return null;

  // Open thread: only the matching selectedItem may be targeted.
  if (ctx.activeThreadId) {
    const item = ctx.selectedItem;
    if (!item || item.threadId !== ctx.activeThreadId || isDraft(item)) {
      return null;
    }
    return [item];
  }

  const byId = new Map<string, T>();
  for (const item of ctx.visibleItems) {
    if (!byId.has(item.threadId)) byId.set(item.threadId, item);
  }

  // Explicit selection: every selected id must still be visible. A stale
  // selection never falls back to the highlighted row.
  if (ctx.selectedThreadIds.size > 0) {
    for (const id of ctx.selectedThreadIds) {
      if (!byId.has(id)) return null;
    }
    const targets = [...byId.values()].filter((item) =>
      ctx.selectedThreadIds.has(item.threadId),
    );
    return targets.length && !targets.some(isDraft) ? targets : null;
  }

  const highlightedId = ctx.highlightedThreadId ?? ctx.selectedItem?.threadId;
  const highlighted = highlightedId ? byId.get(highlightedId) : undefined;
  return highlighted && !isDraft(highlighted) ? [highlighted] : null;
}
