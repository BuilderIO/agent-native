const DAY_MS = 86_400_000;

export function pickForToday<T>(
  items: readonly [T, ...T[]],
  now = Date.now(),
): T {
  return items[Math.floor(now / DAY_MS) % items.length] ?? items[0];
}
