export type BuildLanding = {
  batchId: string | null;
  building: boolean;
  ticks: number;
};

export function readyTickKey(screenId: string, route: string) {
  return `${screenId}\n${route.split(/[?#]/)[0]}`;
}

export function nextBuildLanding(
  seen: BuildLanding | null,
  build: { batchId: string | undefined; running: boolean },
  ticks: number,
): { seen: BuildLanding | null; refresh: boolean } {
  if (build.running) {
    return {
      seen: {
        batchId: seen?.batchId ?? null,
        building: true,
        ticks: seen?.building ? seen.ticks : ticks,
      },
      refresh: false,
    };
  }
  if (!build.batchId) return { seen: null, refresh: false };
  const next = { batchId: build.batchId, building: false, ticks };
  const tracking =
    seen !== null && (seen.building || seen.batchId === build.batchId);
  if (!tracking) return { seen: next, refresh: false };
  return { seen: next, refresh: ticks > seen.ticks };
}
