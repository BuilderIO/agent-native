/** Browser commands reserved by the workspace, independently of active tools. */
export function isMailReservedBrowserShortcut(
  event: Pick<
    KeyboardEvent,
    "key" | "metaKey" | "ctrlKey" | "altKey" | "shiftKey"
  >,
  platform: "mac" | "other",
): boolean {
  if (event.altKey) return false;
  const primary =
    platform === "mac"
      ? event.metaKey && !event.ctrlKey
      : event.ctrlKey && !event.metaKey;
  if (!primary) return false;
  const key = event.key.toLowerCase();
  return (key === "s" && !event.shiftKey) || (key === "h" && event.shiftKey);
}
