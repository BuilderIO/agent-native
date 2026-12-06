import { useRef, useState } from "react";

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

export function useShownChoice<T>(value: T) {
  const [pending, setPending] = useState<{ next: T } | null>(null);
  const show = (next: T) => {
    const choice = { next };
    setPending(choice);
    afterNextPaint(() =>
      setPending((current) => (current === choice ? null : current)),
    );
  };
  return [pending ? pending.next : value, show] as const;
}

export function useViewChangeAfterPaint<View extends { id: string }>(
  activeViewId: string,
  update: (change: (view: View) => View) => void,
) {
  const latest = useRef({ activeViewId, update });
  latest.current = { activeViewId, update };
  return (change: (view: View) => View) =>
    afterNextPaint(() => {
      if (latest.current.activeViewId !== activeViewId) return;
      latest.current.update((view) =>
        view.id === activeViewId ? change(view) : view,
      );
    });
}
