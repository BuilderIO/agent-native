import { useEffect, useState } from "react";

export const MOBILE_CHROME_HIDE_DELTA_PX = 24;
export const MOBILE_CHROME_HIDE_SCROLL_TOP_PX = 40;
export const MOBILE_CHROME_SHOW_DELTA_PX = 12;
export const MOBILE_CHROME_TOP_REVEAL_PX = 16;

interface ScrollTracker {
  anchorTop: number;
  lastTop: number;
}

export interface MobileScrollChromeOptions {
  active: boolean;
  resetKey?: string | undefined;
}

const IGNORED_SCROLL_TARGET_SELECTOR =
  '[data-split-tabs], [role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]';

const BLOCKING_OVERLAY_SELECTOR =
  '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"], [aria-modal="true"]:not([aria-hidden="true"]):not([data-state="closed"])';

function hasBlockingOverlay(workspace: Element): boolean {
  return Boolean(
    document.querySelector(BLOCKING_OVERLAY_SELECTOR) ||
    workspace.querySelector(".mail-inbox-selection-toolbar"),
  );
}

export function useMobileScrollChromeHidden({
  active,
  resetKey,
}: MobileScrollChromeOptions): boolean {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    setHidden(false);
  }, [resetKey]);

  useEffect(() => {
    if (!active) {
      setHidden(false);
      return;
    }

    const trackers = new WeakMap<EventTarget, ScrollTracker>();
    let hiddenNow = false;

    const commitHidden = (next: boolean) => {
      if (hiddenNow === next) return;
      hiddenNow = next;
      setHidden(next);
    };

    const onScroll = (event: Event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const workspace = target.closest(".mail-workspace");
      if (!workspace) return;
      if (target.closest(IGNORED_SCROLL_TARGET_SELECTOR)) return;

      if (hasBlockingOverlay(workspace)) {
        commitHidden(false);
        return;
      }

      const top = Math.max(0, target.scrollTop);
      let tracker = trackers.get(target);
      if (!tracker) {
        tracker = { anchorTop: 0, lastTop: 0 };
        trackers.set(target, tracker);
      }

      if (top === tracker.lastTop) return;

      const movingDown = top > tracker.lastTop;
      tracker.lastTop = top;

      if (top <= MOBILE_CHROME_TOP_REVEAL_PX) {
        tracker.anchorTop = top;
        commitHidden(false);
        return;
      }

      if (!hiddenNow) {
        if (!movingDown) {
          tracker.anchorTop = top;
        } else if (
          top > MOBILE_CHROME_HIDE_SCROLL_TOP_PX &&
          top - tracker.anchorTop >= MOBILE_CHROME_HIDE_DELTA_PX
        ) {
          tracker.anchorTop = top;
          commitHidden(true);
        }
      } else if (movingDown) {
        tracker.anchorTop = Math.max(tracker.anchorTop, top);
      } else if (tracker.anchorTop - top >= MOBILE_CHROME_SHOW_DELTA_PX) {
        tracker.anchorTop = top;
        commitHidden(false);
      }
    };

    document.addEventListener("scroll", onScroll, {
      capture: true,
      passive: true,
    });
    return () => document.removeEventListener("scroll", onScroll, true);
  }, [active, resetKey]);

  return hidden;
}
