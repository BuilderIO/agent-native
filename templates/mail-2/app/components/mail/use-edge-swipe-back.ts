import {
  FLUID_EDGE_ZONE_PX,
  createSpringAnimation,
  shouldCommitVelocitySwipe,
  type SpringAnimationHandle,
} from "@agent-native/toolkit/hooks/fluid-gesture-physics";
import { triggerHapticImpact } from "@agent-native/toolkit/hooks/haptics";
import { useEffect, useRef, type RefObject } from "react";

import { bindTouchGesture, createAxisGesture } from "./touch-gesture";

const EDGE_COMMIT_RATIO = 0.3;
const EDGE_SCRIM_MAX_OPACITY = 0.28;
const EDGE_CLICK_SUPPRESS_MS = 250;
const THREAD_AXIS_LOCK = { slopPx: 13, ratio: 1.4 };
const SWIPE_EDITABLE =
  "input, textarea, select, [contenteditable], [role=dialog]";

function blocksThreadSwipe(path: EventTarget[], pane: HTMLElement) {
  for (const element of path) {
    if (element === pane) return false;
    if (!(element instanceof Element)) continue;
    if (
      element.matches(
        `${SWIPE_EDITABLE}, [role="textbox"], [data-phone-triage-pill]`,
      ) ||
      (element.scrollWidth > element.clientWidth &&
        /^(auto|scroll)$/.test(getComputedStyle(element).overflowX))
    )
      return true;
  }
  return true;
}

interface EdgeSwipeBackOptions {
  underlayRef?: RefObject<HTMLElement | null>;
  scrimRef?: RefObject<HTMLElement | null>;
  surfaceRef?: RefObject<HTMLElement | null>;
  drawer?: boolean;
  fullPage?: boolean;
}

export function useEdgeSwipeBack(
  paneRef: RefObject<HTMLElement | null>,
  enabled: boolean,
  onBack: () => void,
  options?: EdgeSwipeBackOptions,
) {
  const backRef = useRef(onBack);
  backRef.current = onBack;
  const {
    underlayRef,
    scrimRef,
    surfaceRef,
    drawer = false,
    fullPage = false,
  } = options ?? {};

  useEffect(() => {
    const pane = paneRef.current;
    const surface = surfaceRef?.current ?? pane;
    if (!enabled || !pane || !surface) return;

    const underlay = underlayRef?.current;
    const scrim = scrimRef?.current;
    const gesture = createAxisGesture(
      "x",
      fullPage ? THREAD_AXIS_LOCK : undefined,
    );
    let spring: SpringAnimationHandle | null = null;
    let settling: ReturnType<typeof setTimeout> | undefined;
    let hasCommitted = false;
    let dragged = false;
    let armed = false;
    let width = 0;
    let travel = 0;
    let currentX = 0;
    let suppressClickUntil = 0;

    const clearBackdrop = () => {
      underlay?.removeAttribute("data-edge-underlay");
      underlay?.style.removeProperty("transform");
      scrim?.removeAttribute("data-edge-scrim-active");
      scrim?.style.removeProperty("opacity");
    };

    const clear = () => {
      spring?.cancel();
      spring = null;
      clearTimeout(settling);
      settling = undefined;
      dragged = false;
      armed = false;
      currentX = 0;
      pane.removeAttribute("data-edge-swipe");
      pane.removeAttribute("data-edge-swipe-armed");
      pane.style.removeProperty("transform");
      pane.style.removeProperty("--mail-swipe-back-offset");
      pane.style.removeProperty("visibility");
      pane.style.removeProperty("pointer-events");
      clearBackdrop();
    };

    const paint = (dx: number) => {
      currentX = Math.max(0, Math.min(travel, dx));
      const progress = currentX / travel;
      pane.style.transform = `translate3d(${currentX - (drawer ? travel : 0)}px, 0, 0)`;
      if (fullPage)
        pane.style.setProperty("--mail-swipe-back-offset", `${currentX}px`);
      if (underlay) {
        underlay.style.transform = `translate3d(${-width * 0.3 * (1 - progress)}px, 0, 0)`;
      }
      if (scrim) {
        scrim.style.opacity = String(EDGE_SCRIM_MAX_OPACITY * (1 - progress));
      }
    };

    const settle = (commit: boolean, velocity = 0) => {
      let didFinish = false;
      pane.dataset.edgeSwipe = "settling";
      pane.removeAttribute("data-edge-swipe-armed");
      armed = false;
      const finish = () => {
        if (didFinish) return;
        didFinish = true;
        clear();
        if (!commit) return;
        hasCommitted = true;
        pane.style.transform = "translate3d(100%, 0, 0)";
        pane.style.visibility = "hidden";
        pane.style.pointerEvents = "none";
        backRef.current();
      };
      settling = setTimeout(finish, 320);
      spring = createSpringAnimation({
        from: currentX,
        to: commit ? travel : 0,
        velocityPxPerMs: velocity,
        stiffness: 360,
        damping: 32,
        onFrame: paint,
        onComplete: finish,
      });
    };

    const unbind = bindTouchGesture(surface, {
      begin(target, x, y, time, path) {
        if (
          hasCommitted ||
          x < 0 ||
          (!fullPage && x > FLUID_EDGE_ZONE_PX) ||
          target.closest(SWIPE_EDITABLE) ||
          (fullPage && blocksThreadSwipe(path, pane))
        )
          return false;

        const resuming = pane.dataset.edgeSwipe === "settling";
        if (resuming) {
          spring?.cancel();
          spring = null;
          clearTimeout(settling);
          settling = undefined;
          pane.dataset.edgeSwipe = "active";
        } else {
          width = surface.getBoundingClientRect().width || window.innerWidth;
          travel = drawer ? pane.offsetWidth : width;
          if (travel <= 0) return false;
        }
        gesture.begin(x, y, time, currentX);
        return true;
      },
      move(x, y, time) {
        const sample = gesture.move(x, y, time);
        if (!sample) return false;
        if (!dragged) {
          if (sample.dx <= 0) {
            gesture.cancel();
            return false;
          }
          dragged = true;
          pane.dataset.edgeSwipe = "active";
          if (underlay) underlay.dataset.edgeUnderlay = "true";
          if (scrim) scrim.dataset.edgeScrimActive = "true";
        }
        paint(sample.dx);
        const threshold = width * EDGE_COMMIT_RATIO;
        const nextArmed = sample.dx > threshold - (armed ? 8 : 0);
        if (nextArmed !== armed) {
          armed = nextArmed;
          if (armed) pane.dataset.edgeSwipeArmed = "true";
          else pane.removeAttribute("data-edge-swipe-armed");
          triggerHapticImpact(armed ? "medium" : "light");
        }
        return true;
      },
      end(time) {
        const sample = gesture.end(time);
        if (!dragged) return;
        suppressClickUntil = Date.now() + EDGE_CLICK_SUPPRESS_MS;
        const threshold = width * EDGE_COMMIT_RATIO;
        const committed =
          sample !== null &&
          sample.dx > 0 &&
          shouldCommitVelocitySwipe(
            sample.dx,
            sample.velocity,
            sample.dx === threshold ? Infinity : threshold,
          );
        settle(committed, sample?.velocity);
      },
      cancel() {
        gesture.cancel();
        if (dragged) settle(false);
      },
    });

    const click = (event: MouseEvent) => {
      if (Date.now() >= suppressClickUntil) return;
      event.preventDefault();
      event.stopPropagation();
    };
    surface.addEventListener("click", click, true);
    return () => {
      unbind();
      clear();
      surface.removeEventListener("click", click, true);
    };
  }, [paneRef, enabled, underlayRef, scrimRef, surfaceRef, drawer, fullPage]);
}
