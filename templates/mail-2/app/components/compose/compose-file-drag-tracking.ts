// Window-level file-drag tracking for the compose attachment affordance.
//
// The attachment row already reacts when the pointer is over it. This helper
// watches the whole window so the affordance lights up as soon as a file drag
// enters the page, keeps it steady while the pointer moves between nested
// elements, and clears it when the drag leaves, ends, is dropped, is
// cancelled, or the window loses focus.
//
// It is intentionally observation-only: no listener here calls
// preventDefault, attaches a drop handler, or mutates the data transfer, so
// the compose form's own drop handling keeps working unchanged.

interface DragItemLike {
  kind?: string;
}

interface DataTransferLike {
  types?: readonly string[] | null;
  items?: ArrayLike<DragItemLike> | null;
}

export interface WindowFileDragSubscriber {
  onActiveChange(active: boolean): void;
}

// Browsers can report a null relatedTarget while the pointer is still inside
// the page, so a dragleave is only a hint. Leave the state alone for a short
// grace period and let the next dragenter/dragover cancel the pending clear.
const LEAVE_GRACE_MS = 50;

function hasFileType(dataTransfer: DataTransferLike): boolean {
  const types = dataTransfer.types;
  if (!types) return false;
  for (const type of Array.from(types)) {
    if (type === "Files") return true;
  }
  return false;
}

function hasFileItem(dataTransfer: DataTransferLike): boolean {
  const items = dataTransfer.items;
  if (!items) return false;
  for (const item of Array.from(items)) {
    if (item?.kind === "file") return true;
  }
  return false;
}

/** True when a drag carries files rather than text, a URI, or custom data. */
export function isFileDrag(
  dataTransfer: DataTransferLike | null | undefined,
): boolean {
  if (!dataTransfer) return false;
  return hasFileType(dataTransfer) || hasFileItem(dataTransfer);
}

/**
 * True when a dragleave means the pointer left the page. A nested move sets
 * relatedTarget to the element being entered, so those never clear the state.
 */
export function isLeavingWindow(event: { relatedTarget?: unknown }): boolean {
  const related = event.relatedTarget;
  if (related === null || related === undefined) return true;
  if (typeof Node !== "undefined" && related instanceof Node) return false;
  return true;
}

/**
 * Subscribe to window-level file drags while a compose attachment row is
 * mounted. Returns a cleanup that removes exactly the listeners it added and
 * cancels any pending leave.
 */
export function subscribeWindowFileDrag(
  subscriber: WindowFileDragSubscriber,
): () => void {
  let active = false;
  let leaveTimer: ReturnType<typeof setTimeout> | null = null;

  const setActive = (next: boolean) => {
    if (active === next) return;
    active = next;
    subscriber.onActiveChange(next);
  };

  const cancelPendingLeave = () => {
    if (leaveTimer !== null) {
      clearTimeout(leaveTimer);
      leaveTimer = null;
    }
  };

  const clearNow = () => {
    cancelPendingLeave();
    setActive(false);
  };

  const handleDragEnter = (event: DragEvent) => {
    cancelPendingLeave();
    if (isFileDrag(event.dataTransfer)) setActive(true);
  };

  const handleDragOver = (event: DragEvent) => {
    cancelPendingLeave();
    if (isFileDrag(event.dataTransfer)) setActive(true);
  };

  const handleDragLeave = (event: DragEvent) => {
    if (!active || !isLeavingWindow(event)) return;
    cancelPendingLeave();
    leaveTimer = setTimeout(() => {
      leaveTimer = null;
      setActive(false);
    }, LEAVE_GRACE_MS);
  };

  const handleDrop = () => clearNow();
  const handleDragEnd = () => clearNow();
  const handleBlur = () => clearNow();
  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") clearNow();
  };

  window.addEventListener("dragenter", handleDragEnter);
  window.addEventListener("dragover", handleDragOver);
  window.addEventListener("dragleave", handleDragLeave);
  window.addEventListener("drop", handleDrop);
  window.addEventListener("dragend", handleDragEnd);
  window.addEventListener("blur", handleBlur);
  window.addEventListener("keydown", handleKeyDown);

  return () => {
    cancelPendingLeave();
    window.removeEventListener("dragenter", handleDragEnter);
    window.removeEventListener("dragover", handleDragOver);
    window.removeEventListener("dragleave", handleDragLeave);
    window.removeEventListener("drop", handleDrop);
    window.removeEventListener("dragend", handleDragEnd);
    window.removeEventListener("blur", handleBlur);
    window.removeEventListener("keydown", handleKeyDown);
  };
}
