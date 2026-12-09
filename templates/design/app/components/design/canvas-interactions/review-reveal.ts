export interface ReviewRevealPoint {
  x: number;
  y: number;
}

export function animateReviewReveal(
  element: Element,
  read: () => ReviewRevealPoint,
  write: (point: ReviewRevealPoint) => void,
  to: ReviewRevealPoint,
  onDone: () => void,
): () => void {
  const from = read();
  const duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ? 0
    : Number.parseFloat(
        window.getComputedStyle(element).getPropertyValue("--duration-3"),
      );
  if (!(duration > 0)) {
    write(to);
    onDone();
    return () => {};
  }
  const start = performance.now();
  let last = from;
  let frame: number | null = window.requestAnimationFrame(function step(now) {
    const current = read();
    if (Math.abs(current.x - last.x) > 1 || Math.abs(current.y - last.y) > 1) {
      frame = null;
      onDone();
      return;
    }
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - (1 - t) ** 3;
    write({
      x: from.x + (to.x - from.x) * eased,
      y: from.y + (to.y - from.y) * eased,
    });
    last = read();
    if (t < 1) {
      frame = window.requestAnimationFrame(step);
    } else {
      frame = null;
      onDone();
    }
  });
  return () => {
    if (frame !== null) window.cancelAnimationFrame(frame);
    frame = null;
  };
}
