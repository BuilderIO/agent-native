export function getMailThreadUnreadState(
  item: unknown,
  fallback: boolean,
): boolean {
  if (typeof item !== "object" || item === null) return fallback;

  const labelIds = "labelIds" in item ? item.labelIds : undefined;
  const labels = "labels" in item ? item.labels : undefined;
  const availableLabels =
    Array.isArray(labelIds) && labelIds.length > 0
      ? labelIds
      : Array.isArray(labels) && labels.length > 0
        ? labels
        : undefined;
  if (availableLabels) return availableLabels.includes("UNREAD");

  if ("isUnread" in item && typeof item.isUnread === "boolean") {
    return item.isUnread;
  }

  return fallback;
}
