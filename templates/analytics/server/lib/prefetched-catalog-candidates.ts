import { getRequestRunContext } from "@agent-native/core/server";

// Keyed by the run context, so a run resumed in another process reads nothing
// and the final-answer check falls back to this turn's tool results.
const candidatesByRun = new WeakMap<object, readonly unknown[]>();

export function rememberPrefetchedCatalogCandidates(
  candidates: readonly unknown[],
): void {
  const run = getRequestRunContext();
  if (run) candidatesByRun.set(run, candidates);
}

export function prefetchedCatalogCandidates(): readonly unknown[] {
  const run = getRequestRunContext();
  return (run && candidatesByRun.get(run)) ?? [];
}
