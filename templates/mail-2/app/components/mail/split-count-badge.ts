// Shown only for 0 < total < 1000; beyond that the tab carries no number.
const COUNT_CEILING = 1_000;

const ALL_COUNT_CAP = 200;

export function describeAllCountBadge(
  total: number | undefined,
  incomplete: boolean,
): (SplitCountBadge & { count: number }) | null {
  if (total === undefined) return null;
  const count = Math.min(total, ALL_COUNT_CAP);
  const badge = describeSplitCountBadge(
    count,
    incomplete || total > ALL_COUNT_CAP,
  );
  return badge && { ...badge, count };
}

export interface SplitCountBadge {
  digits: number;
  incomplete: boolean;
  classes: string[];
}

export function describeSplitCountBadge(
  total: number | undefined,
  hasMore: boolean,
): SplitCountBadge | null {
  if (typeof total !== "number" || !(total > 0) || total >= COUNT_CEILING)
    return null;
  const classes: string[] = [];
  if (total > 9 && total < 100) classes.push("double-digit");
  else if (total >= 100) classes.push("triple-digit");
  if (hasMore) classes.push("incomplete");
  return { digits: String(total).length, incomplete: hasMore, classes };
}
