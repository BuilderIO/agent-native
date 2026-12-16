// Pointer selection keeps its active edge separate from keyboard ranges.
// Selection order determines Backspace; clipboard and drag use field order.

export interface ChipSelection {
  /** Selected chip indices, deduplicated in selection order. */
  readonly indices: readonly number[];
  /** Index the next Shift-extension grows from, or null when unanchored. */
  readonly anchor: number | null;
}

/** Drop out-of-range or duplicate indices without changing selection order. */
export function normalizeChipIndices(
  indices: readonly number[],
  count: number,
): number[] {
  const valid = new Set<number>();
  for (const index of indices) {
    if (Number.isInteger(index) && index >= 0 && index < count) {
      valid.add(index);
    }
  }
  return [...valid];
}

/** Inclusive index range between two positions, clamped to the list. */
export function chipIndicesInRange(
  from: number,
  to: number,
  count: number,
): number[] {
  if (count <= 0) return [];
  const low = Math.max(0, Math.min(from, to));
  const high = Math.min(count - 1, Math.max(from, to));
  const indices: number[] = [];
  for (let index = low; index <= high; index++) {
    indices.push(index);
  }
  return indices;
}

/** Plain click on an unselected chip replaces the selection with it. */
export function selectSingleChip(index: number): ChipSelection {
  return { indices: [index], anchor: index };
}

/**
 * Shift-click: add the inclusive range from the current anchor to `index` on
 * top of whatever is already selected, then re-anchor at `index` so repeated
 * Shift-clicks keep growing from the newest edge.
 */
export function extendChipSelection(
  current: ChipSelection | null,
  index: number,
  count: number,
): ChipSelection {
  if (count <= 0) return { indices: [], anchor: null };
  if (!current || current.anchor === null) {
    return current ?? { indices: [], anchor: null };
  }
  const merged = normalizeChipIndices(
    [...current.indices, ...chipIndicesInRange(current.anchor, index, count)],
    count,
  );
  return { indices: merged, anchor: index };
}

/**
 * Platform-modifier click: flip the clicked chip in or out of the selection.
 * The anchor follows the selection only when a single chip remains, matching
 * native list behaviour where a lone chip becomes the extension origin.
 */
export function toggleChipSelection(
  current: ChipSelection | null,
  index: number,
  count: number,
): ChipSelection {
  if (count <= 0) return { indices: [], anchor: null };
  const base: ChipSelection = current ?? { indices: [], anchor: null };
  const hasIndex = base.indices.includes(index);
  const indices = hasIndex
    ? base.indices.filter((value) => value !== index)
    : normalizeChipIndices([...base.indices, index], count);
  const anchor =
    indices.length === 1 || (hasIndex && base.anchor === index)
      ? (indices[indices.length - 1] ?? null)
      : base.anchor;
  return { indices, anchor };
}
