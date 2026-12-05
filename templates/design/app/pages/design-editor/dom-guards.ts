export const OVERLAY_POPUP_SELECTOR =
  '[role="menu"], [role="listbox"], [role="dialog"], [role="alertdialog"], [data-slot="popover-content"]';

export const OVERLAY_STATE_ATTRIBUTES = ["data-open", "data-closed", "hidden"];

export function isOverlayPopupOpen(popup: Element): boolean {
  return (
    popup.hasAttribute("data-open") &&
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
