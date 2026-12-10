export type HoverPeekState = "closed" | "peeking" | "pinned";

export interface HoverPeekOptions {
  openDelayMs: number;
  closeDelayMs: number;
  rearmDelayMs?: number;
  settleMs?: number;
  setExpanded: (expanded: boolean) => void;
}

export interface HoverPeek {
  hover: (hovered: boolean) => void;
  toggle: () => void;
  interact: () => void;
  justPeeked: () => boolean;
  pin: () => void;
  /** The owner already collapsed the pill natively; forget any peek or pin. */
  reset: () => void;
  setEnabled: (enabled: boolean) => void;
  state: () => HoverPeekState;
  dispose: () => void;
}

/**
 * Expanded is one state with three owners: a hover peek, an explicit pin, and
 * nothing. A peek closes when the pointer leaves; a pin only closes on toggle.
 */
export function createHoverPeek(options: HoverPeekOptions): HoverPeek {
  const rearmDelayMs = options.rearmDelayMs ?? 0;
  const settleMs = options.settleMs ?? 0;
  let state: HoverPeekState = "closed";
  let hovered = false;
  let enabled = true;
  let suppressed = false;
  let peekedAt: number | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let rearmTimer: ReturnType<typeof setTimeout> | null = null;

  const clearTimer = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };

  const clearRearm = () => {
    if (rearmTimer !== null) clearTimeout(rearmTimer);
    rearmTimer = null;
  };

  const suppress = () => {
    clearRearm();
    suppressed = true;
  };

  const releaseSuppression = () => {
    if (!suppressed || rearmTimer !== null) return;
    if (rearmDelayMs <= 0) {
      suppressed = false;
      return;
    }
    rearmTimer = setTimeout(() => {
      rearmTimer = null;
      if (!hovered) suppressed = false;
    }, rearmDelayMs);
  };

  const suppressUntilAway = () => {
    suppress();
    if (!hovered) releaseSuppression();
  };

  const transition = (next: HoverPeekState) => {
    const wasExpanded = state !== "closed";
    state = next;
    const expanded = next !== "closed";
    if (expanded !== wasExpanded) {
      peekedAt = next === "peeking" ? Date.now() : null;
    }
    if (expanded !== wasExpanded) options.setExpanded(expanded);
  };

  const scheduleOpen = () => {
    if (!enabled || suppressed || state !== "closed" || timer !== null) return;
    timer = setTimeout(() => {
      timer = null;
      if (hovered && enabled && !suppressed && state === "closed") {
        transition("peeking");
      }
    }, options.openDelayMs);
  };

  const justPeeked = () =>
    peekedAt !== null && Date.now() - peekedAt < settleMs;

  const collapse = () => {
    clearTimer();
    suppressUntilAway();
    transition("closed");
  };

  return {
    hover(next) {
      hovered = next;
      if (next) {
        clearRearm();
        if (state === "peeking") clearTimer();
        else scheduleOpen();
        return;
      }
      releaseSuppression();
      clearTimer();
      if (state !== "peeking") return;
      timer = setTimeout(() => {
        timer = null;
        if (!hovered && state === "peeking") transition("closed");
      }, options.closeDelayMs);
    },
    toggle() {
      if (state !== "closed" && !justPeeked()) {
        collapse();
        return;
      }
      clearTimer();
      transition("pinned");
    },
    interact() {
      if (state === "closed") {
        clearTimer();
        suppressUntilAway();
        return;
      }
      if (state !== "peeking") return;
      clearTimer();
      transition("pinned");
    },
    justPeeked,
    pin() {
      clearTimer();
      transition("pinned");
    },
    reset() {
      clearTimer();
      if (hovered) {
        suppress();
      } else {
        clearRearm();
        suppressed = false;
      }
      state = "closed";
      peekedAt = null;
    },
    setEnabled(next) {
      enabled = next;
      if (!next) {
        clearTimer();
        if (state === "peeking") transition("closed");
        return;
      }
      if (hovered) scheduleOpen();
    },
    state: () => state,
    dispose() {
      clearTimer();
      clearRearm();
    },
  };
}
