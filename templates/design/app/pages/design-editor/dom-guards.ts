export const OVERLAY_POPUP_SELECTOR =
  '[role="menu"], [role="listbox"], [role="dialog"], [role="alertdialog"], [data-slot="popover-content"]';

export const OVERLAY_STATE_ATTRIBUTES = ["data-open", "data-closed", "hidden"];

export function isOverlayPopupOpen(popup: Element): boolean {
  return (
    popup.hasAttribute("data-open") &&
    !popup.hasAttribute("data-design-canvas-passthrough") &&
    !popup.hasAttribute("data-closed") &&
    !popup.hasAttribute("hidden") &&
    popup.getAttribute("aria-hidden") !== "true"
  );
}

export function hasOpenOverlay(root: ParentNode = document): boolean {
  return Array.from(root.querySelectorAll(OVERLAY_POPUP_SELECTOR)).some(
    isOverlayPopupOpen,
  );
}

export function isArrowKeyOwnedByTarget(event: KeyboardEvent) {
  if (!(event.target instanceof Element)) return false;
  if (
    event.target.closest(
      '[data-review-click-plane],[role="separator"],[role="slider"],[role="tablist"],[role="radiogroup"]',
    )
  ) {
    return true;
  }
  if (event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) {
    return false;
  }
  const expanded = event.target
    .closest('[role="treeitem"]')
    ?.getAttribute("aria-expanded");
  return (
    (event.key === "ArrowRight" && expanded === "false") ||
    (event.key === "ArrowLeft" && expanded === "true")
  );
}
