const MINUTE_MS = 60_000;

export function msUntilNextMinute(nowMs: number, marginMs = 50): number {
  if (!Number.isFinite(nowMs)) return MINUTE_MS;
  const into = ((nowMs % MINUTE_MS) + MINUTE_MS) % MINUTE_MS;
  return MINUTE_MS - into + marginMs;
}
