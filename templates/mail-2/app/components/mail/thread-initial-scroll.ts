export const THREAD_ROW_SELECTOR =
  ".mail-thread-message, .mail-thread-trash-marker";

const LATEST_MESSAGE_SELECTOR = ".mail-message-stack > .mail-thread-message";

// A latest message taller than the pane must open at its top; scrolling to the very bottom would
// leave its top above the viewport.
export function threadBottomScrollTop(region: HTMLElement): number {
  const bottom = Math.max(0, region.scrollHeight - region.clientHeight);
  const messages = region.querySelectorAll?.(LATEST_MESSAGE_SELECTOR);
  const latest = messages?.[messages.length - 1];
  if (!latest) return bottom;
  const box = latest.getBoundingClientRect();
  if (box.height <= region.clientHeight) return bottom;
  const top = box.top - region.getBoundingClientRect().top + region.scrollTop;
  return Math.max(0, Math.min(bottom, Math.round(top)));
}
