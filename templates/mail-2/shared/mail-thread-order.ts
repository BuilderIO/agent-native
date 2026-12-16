export function compareThreadOrder(
  left: { sort: number; id: string },
  right: { sort: number; id: string },
): number {
  const l = Number.isNaN(left.sort) ? -Infinity : left.sort;
  const r = Number.isNaN(right.sort) ? -Infinity : right.sort;
  if (l !== r) return r > l ? 1 : -1;
  return compareIdsNewestFirst(left.id, right.id);
}

export function compareIdsNewestFirst(left: string, right: string): number {
  return left < right ? 1 : left > right ? -1 : 0;
}

export function uniqueByThreadId<T>(
  rows: readonly T[],
  threadId: (row: T) => string,
): T[] {
  const seen = new Set<string>();
  return rows.filter((row) => {
    const id = threadId(row);
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}
