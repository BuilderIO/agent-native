export function selectMailCommandThreadIds({
  activeThreadId,
  commandThreadId,
  selectedThreadIds,
}: {
  activeThreadId: string | null;
  commandThreadId: string | null;
  selectedThreadIds: readonly string[];
}) {
  const focusedThreadId = activeThreadId ?? commandThreadId;
  if (focusedThreadId) return [focusedThreadId];
  return [...new Set(selectedThreadIds)];
}

export function hasMultipleActionableThreads(
  threadPane: boolean,
  selectedThreadIds: ReadonlySet<string>,
  visibleThreadIds: readonly string[],
) {
  return (
    !threadPane &&
    new Set(visibleThreadIds.filter((id) => selectedThreadIds.has(id))).size > 1
  );
}
