export const priorityTiers = ["high", "medium", "low", "noise"] as const;
export type PriorityTier = (typeof priorityTiers)[number];

export function priorityTierForScore(score: number): PriorityTier {
  if (!Number.isFinite(score)) return "noise";
  if (score >= 0.7) return "high";
  if (score >= 0.4) return "medium";
  if (score >= 0.2) return "low";
  return "noise";
}

export function groupByPriority<
  T extends { priority?: PriorityTier; priorityScore?: number; date: string },
>(items: readonly T[]) {
  const groups: Record<PriorityTier, T[]> = {
    high: [],
    medium: [],
    low: [],
    noise: [],
  };
  for (const item of items) {
    if (item.priority) groups[item.priority].push(item);
  }
  for (const tier of priorityTiers) {
    groups[tier].sort(
      (a, b) =>
        (b.priorityScore ?? 0) - (a.priorityScore ?? 0) ||
        Date.parse(b.date) - Date.parse(a.date),
    );
  }
  return groups;
}
