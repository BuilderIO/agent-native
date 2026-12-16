export type TriageCursorMemory = {
  order: string[];
  acted: Set<string>;
  cursorId?: string | null;
};

// A row acted on by a triage key stays in the list until its optimistic
// removal renders, so a quick second key must skip past it to the row the
// cursor is moving to.
export function nextTriageTarget<T extends { threadId: string; id: string }>(
  rows: readonly T[],
  cursorId: string | null,
  pending: Set<string>,
  memory: TriageCursorMemory,
): T | null {
  if (memory.cursorId !== cursorId) {
    if (!cursorId || !memory.acted.has(cursorId)) memory.acted.clear();
    memory.cursorId = cursorId;
  }
  for (const id of [...pending]) {
    if (!rows.some((row) => row.threadId === id)) pending.delete(id);
  }
  const index = rows.findIndex(
    (row) => row.threadId === cursorId || row.id === cursorId,
  );
  const free = (row: T) =>
    !pending.has(row.threadId) && !memory.acted.has(row.threadId);
  if (index >= 0) {
    memory.order = rows.map((row) => row.threadId);
    return (
      rows.slice(index).find(free) ??
      rows.slice(0, index).reverse().find(free) ??
      null
    );
  }
  if (!cursorId || !memory.acted.has(cursorId)) return null;
  const left = memory.order.indexOf(cursorId);
  if (left < 0) return null;
  const listed = (ids: string[]) =>
    ids
      .map((id) => rows.find((row) => row.threadId === id))
      .find((row): row is T => row !== undefined && free(row));
  return (
    listed(memory.order.slice(left + 1)) ??
    listed(memory.order.slice(0, left).reverse()) ??
    null
  );
}
