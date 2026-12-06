import { useState } from "react";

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

export function useChoiceAfterPaint<T>(
  value: T,
  apply: ((next: T) => void) | undefined,
) {
  const [pending, setPending] = useState<{ next: T } | null>(null);
  const choose = (next: T) => {
    const choice = { next };
    setPending(choice);
    afterNextPaint(() => {
      apply?.(next);
      setPending((current) => (current === choice ? null : current));
    });
  };
  return [pending ? pending.next : value, choose] as const;
}
