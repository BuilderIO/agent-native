export function updateFocusedInboxRow(
  previous: HTMLElement | null,
  next: HTMLElement | null,
) {
  if (previous === next) return next;
  if (previous?.isConnected) previous.removeAttribute("data-row-focused");
  next?.setAttribute("data-row-focused", "true");
  return next;
}
