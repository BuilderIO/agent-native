// The page scrolls inside the shell, where the browser doesn't bring its own
// position back. Kept per history entry until the document reloads.
const positions = new Map<string, number>();

export function rememberScroll(key: string, top: number) {
  positions.set(key, top);
}

export function rememberedScroll(key: string) {
  return positions.get(key);
}
