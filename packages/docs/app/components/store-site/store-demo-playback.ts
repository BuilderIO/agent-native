/**
 * One page, one playing demo. Every demo joins here and only the one closest to
 * the middle of the viewport plays. Demos that are mostly off screen never win.
 */

/** Share of a demo that must be inside the viewport to be a candidate. */
export const MIN_VISIBLE = 0.25;

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export function visibleShare(box: Box, width: number, height: number) {
  const area = (box.right - box.left) * (box.bottom - box.top);
  if (area <= 0) return 0;
  const w = Math.min(box.right, width) - Math.max(box.left, 0);
  const h = Math.min(box.bottom, height) - Math.max(box.top, 0);
  return w > 0 && h > 0 ? (w * h) / area : 0;
}

/** Index of the visible box whose centre is nearest the viewport centre. */
export function pickCentered(
  boxes: readonly Box[],
  width: number,
  height: number,
): number {
  let best = -1;
  let bestDistance = Infinity;
  boxes.forEach((box, index) => {
    if (visibleShare(box, width, height) < MIN_VISIBLE) return;
    const dx = (box.left + box.right) / 2 - width / 2;
    const dy = (box.top + box.bottom) / 2 - height / 2;
    const distance = dx * dx + dy * dy;
    if (distance < bestDistance) {
      best = index;
      bestDistance = distance;
    }
  });
  return best;
}

interface Entry {
  el: Element;
  active: boolean;
  setActive: (active: boolean) => void;
}

const entries = new Set<Entry>();
let claimed: Entry | null = null;
let frame = 0;
let teardown: (() => void) | null = null;

function evaluate() {
  frame = 0;
  const list = [...entries];
  const boxes = list.map((entry) => entry.el.getBoundingClientRect());
  const { innerWidth: width, innerHeight: height } = window;
  let winner: Entry | undefined;
  if (claimed) {
    const box = boxes.find((_, index) => list[index] === claimed);
    if (box && visibleShare(box, width, height) >= MIN_VISIBLE)
      winner = claimed;
  }
  if (!winner) {
    claimed = null;
    winner = list[pickCentered(boxes, width, height)];
  }
  for (const entry of list) {
    const active = entry === winner;
    if (entry.active === active) continue;
    entry.active = active;
    entry.setActive(active);
  }
}

function schedule() {
  if (!frame) frame = window.requestAnimationFrame(evaluate);
}

function onScroll() {
  // Scrolling hands the stage back to whichever demo is now most centred.
  claimed = null;
  schedule();
}

function attach() {
  window.addEventListener("scroll", onScroll, { capture: true, passive: true });
  window.addEventListener("resize", schedule);
  const observers: Array<IntersectionObserver | ResizeObserver> = [];
  if (typeof IntersectionObserver !== "undefined") {
    const io = new IntersectionObserver(schedule, {
      threshold: [0, 0.25, 0.5, 0.75, 1],
    });
    entries.forEach((entry) => io.observe(entry.el));
    observers.push(io);
  }
  return () => {
    window.removeEventListener("scroll", onScroll, { capture: true });
    window.removeEventListener("resize", schedule);
    observers.forEach((observer) => observer.disconnect());
    if (frame) window.cancelAnimationFrame(frame);
    frame = 0;
  };
}

function restart() {
  teardown?.();
  teardown = entries.size ? attach() : null;
  if (entries.size) schedule();
}

/** Registers a demo. `claim` makes it play now, until the next scroll. */
export function joinPlayback(
  el: Element,
  setActive: (active: boolean) => void,
) {
  const entry: Entry = { el, active: false, setActive };
  entries.add(entry);
  restart();
  return {
    claim() {
      claimed = entry;
      schedule();
    },
    leave() {
      entries.delete(entry);
      if (claimed === entry) claimed = null;
      restart();
    },
  };
}
