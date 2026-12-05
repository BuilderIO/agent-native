export type ToolbarFold = { folded: number; compact: boolean };

export const FULL_TOOLBAR: ToolbarFold = { folded: 0, compact: false };

export const TOOLBAR_FOLD_HYSTERESIS = 8;

export type ToolbarFoldInput = {
  available: number;
  fixed: number;
  items: readonly number[];
  overflow: number;
  steps: "progressive" | "all";
  canCompact: boolean;
  current: ToolbarFold | null;
  hysteresis?: number;
};

export function toolbarFoldCandidates({
  itemCount,
  steps,
  canCompact,
}: {
  itemCount: number;
  steps: ToolbarFoldInput["steps"];
  canCompact: boolean;
}): ToolbarFold[] {
  const counts =
    steps === "all"
      ? itemCount > 0
        ? [0, itemCount]
        : [0]
      : Array.from({ length: itemCount + 1 }, (_, index) => index);
  const candidates = counts.map((folded) => ({ folded, compact: false }));
  if (canCompact) candidates.push({ folded: itemCount, compact: true });
  return candidates;
}

export function toolbarFoldWidth(
  fold: ToolbarFold,
  {
    fixed,
    items,
    overflow,
  }: Pick<ToolbarFoldInput, "fixed" | "items" | "overflow">,
): number {
  const width = items
    .slice(0, items.length - fold.folded)
    .reduce((sum, item) => sum + item, fixed);
  return fold.folded > 0 ? width + overflow : width;
}

export function pickToolbarFold(input: ToolbarFoldInput): ToolbarFold {
  const { available, current, hysteresis = TOOLBAR_FOLD_HYSTERESIS } = input;
  const candidates = toolbarFoldCandidates({
    itemCount: input.items.length,
    steps: input.steps,
    canCompact: input.canCompact,
  });
  const currentIndex = current
    ? candidates.findIndex(
        (candidate) =>
          candidate.folded === current.folded &&
          candidate.compact === current.compact,
      )
    : -1;
  const fitting = candidates.find((candidate, index) => {
    if (candidate.compact) return true;
    const spare = index < currentIndex ? hysteresis : 0;
    return toolbarFoldWidth(candidate, input) + spare <= available;
  });
  return fitting ?? { folded: input.items.length, compact: false };
}

export function sameToolbarFold(a: ToolbarFold | null, b: ToolbarFold) {
  return a !== null && a.folded === b.folded && a.compact === b.compact;
}
