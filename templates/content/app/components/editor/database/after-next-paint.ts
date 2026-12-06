export const PAINT_WAIT_LIMIT_MS = 100;

export function afterNextPaint(apply: () => void) {
  let applied = false;
  const once = () => {
    if (applied) return;
    applied = true;
    apply();
  };
  const limit = setTimeout(once, PAINT_WAIT_LIMIT_MS);
  requestAnimationFrame(() =>
    setTimeout(() => {
      clearTimeout(limit);
      once();
    }, 0),
  );
}
