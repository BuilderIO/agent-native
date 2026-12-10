export type BuildLanding = { batchId: string; ticks: number };

export function nextBuildLanding(
  seen: BuildLanding | null,
  buildBatchId: string | undefined,
  ticks: number,
): { seen: BuildLanding | null; refresh: boolean } {
  if (!buildBatchId) return { seen: null, refresh: false };
  if (seen?.batchId !== buildBatchId) {
    return { seen: { batchId: buildBatchId, ticks }, refresh: false };
  }
  if (ticks <= seen.ticks) return { seen, refresh: false };
  return { seen: { batchId: buildBatchId, ticks }, refresh: true };
}
