import type { KeyboardEvent } from "react";

const SELECTION_STEP_KEYS: Record<string, 1 | -1> = {
  ArrowDown: 1,
  ArrowUp: -1,
};

export function stopSelectionWrap(event: KeyboardEvent<HTMLInputElement>) {
  const step =
    SELECTION_STEP_KEYS[event.key] ??
    (event.ctrlKey ? { n: 1, j: 1, p: -1 }[event.key] : undefined);
  if (step === undefined) return;
  const items = Array.from(
    event.currentTarget
      .closest("[cmdk-root]")
      ?.querySelectorAll<HTMLElement>(
        '[cmdk-item]:not([aria-disabled="true"])',
      ) ?? [],
  );
  const current = items.findIndex(
    (item) => item.getAttribute("aria-selected") === "true",
  );
  if (current < 0) return;
  const next = current + step;
  if (next < 0 || next >= items.length) event.preventDefault();
}
