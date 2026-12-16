export function resolveHeaderToggleMessageId({
  focusedByTarget,
  focusedByRef,
  initial,
  messageIds,
}: {
  focusedByTarget: string | undefined;
  focusedByRef: string | undefined;
  initial: string | undefined;
  messageIds: readonly string[];
}): string | undefined {
  // Shift+H acts on the message the reader is on: the one holding focus, else
  // the last one focused, else the message the thread opened on.
  return [focusedByTarget, focusedByRef, initial].find(
    (id): id is string => id !== undefined && messageIds.includes(id),
  );
}
