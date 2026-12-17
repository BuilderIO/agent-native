import {
  FLUID_AXIS_LOCK_PX,
  FLUID_FLICK_VELOCITY,
  FLUID_VELOCITY_STALE_MS,
  createSpringAnimation,
  prefersReducedMotion,
  rubberBandDamp,
  shouldCommitVelocitySwipe,
  type SpringAnimationHandle,
} from "@agent-native/toolkit/hooks/fluid-gesture-physics";
import { triggerHapticImpact } from "@agent-native/toolkit/hooks/haptics";

const SHEET_DISMISS_THRESHOLD_PX = 96;
const SHEET_EXPAND_THRESHOLD_PX = 48;
const SHEET_COLLAPSE_THRESHOLD_PX = 56;
const SHEET_BACKDROP_MAX_OPACITY = 0.3;
const SHEET_AXIS_RATIO = 1.15;

export interface CalendarSheetSwipeOptions {
  canExpand?: boolean;
  isExpanded?: () => boolean;
  onExpandChange?: (expanded: boolean) => void;
  backdropMaxOpacity?: number;
}

function findScrollableAncestor(target: Element | null, boundary: HTMLElement) {
  let node: Element | null = target;
  while (node && node !== boundary) {
    if (
      node instanceof HTMLElement &&
      node.scrollHeight > node.clientHeight + 2
    ) {
      const style = window.getComputedStyle(node);
      if (style.overflowY === "auto" || style.overflowY === "scroll") {
        return node;
      }
    }
    node = node.parentElement;
  }
  return boundary;
}

export function attachCalendarSheetSwipeDismiss(
  sheet: HTMLElement,
  backdrop: HTMLElement | null,
  onDismiss: () => void,
  options?: CalendarSheetSwipeOptions,
): () => void {
  const canExpand = Boolean(options?.canExpand && options.onExpandChange);
  const backdropMaxOpacity =
    options?.backdropMaxOpacity ?? SHEET_BACKDROP_MAX_OPACITY;
  let activeId: number | null = null;
  let pointerMode: "touch" | "pointer" | null = null;
  let startX = 0;
  let startY = 0;
  let lastY = 0;
  let lastTime = 0;
  let velocityY = 0;
  let axis: "pending" | "vertical" | "rejected" = "pending";
  let currentOffset = 0;
  let armed = false;
  let startedInHandleZone = false;
  let startScroller: HTMLElement | null = null;
  let springHandle: SpringAnimationHandle | null = null;
  let dismissTimer: ReturnType<typeof setTimeout> | null = null;

  const paint = (offsetY: number, trackArming: boolean) => {
    const height = Math.max(240, sheet.getBoundingClientRect().height || 480);
    const expanded = canExpand ? Boolean(options?.isExpanded?.()) : false;
    const visualY =
      offsetY < 0
        ? canExpand && !expanded
          ? Math.max(-Math.min(260, height * 0.55), offsetY)
          : rubberBandDamp(offsetY, 36)
        : Math.min(height, offsetY);
    currentOffset = visualY;
    sheet.style.setProperty(
      "--calendar-sheet-y",
      `${Math.round(visualY * 10) / 10}px`,
    );
    if (backdrop) {
      const progress = Math.max(0, Math.min(1, visualY / height));
      backdrop.style.opacity = (backdropMaxOpacity * (1 - progress)).toFixed(3);
    }
    if (trackArming) {
      const nextArmed = visualY >= SHEET_DISMISS_THRESHOLD_PX;
      if (nextArmed !== armed) {
        armed = nextArmed;
        if (nextArmed) {
          sheet.dataset.sheetSwipeArmed = "true";
          triggerHapticImpact("medium");
        } else {
          sheet.removeAttribute("data-sheet-swipe-armed");
          triggerHapticImpact("light");
        }
      }
    }
  };

  const cleanupStyles = () => {
    springHandle?.cancel();
    springHandle = null;
    if (dismissTimer !== null) {
      clearTimeout(dismissTimer);
      dismissTimer = null;
    }
    armed = false;
    currentOffset = 0;
    sheet.removeAttribute("data-sheet-swipe");
    sheet.removeAttribute("data-sheet-swipe-armed");
    sheet.style.removeProperty("--calendar-sheet-y");
    if (backdrop) {
      backdrop.style.removeProperty("opacity");
    }
  };

  const snapBack = (velocity: number) => {
    springHandle?.cancel();
    armed = false;
    sheet.removeAttribute("data-sheet-swipe-armed");
    sheet.dataset.sheetSwipe = "settling";
    springHandle = createSpringAnimation({
      from: currentOffset,
      to: 0,
      velocityPxPerMs: velocity,
      stiffness: 360,
      damping: 32,
      onFrame: (value) => paint(value, false),
      onComplete: () => {
        springHandle = null;
        cleanupStyles();
      },
    });
  };

  const begin = (
    target: EventTarget | null,
    x: number,
    y: number,
    now: number,
    id: number,
    mode: "touch" | "pointer",
  ) => {
    if (!(target instanceof Element)) return;
    if (target.closest("input, textarea, select, [contenteditable]")) return;
    const isSettling = sheet.dataset.sheetSwipe === "settling";
    const scroller = findScrollableAncestor(target, sheet);
    const sheetTop = sheet.getBoundingClientRect().top;
    const inHandleZone =
      y - sheetTop <= 64 ||
      target.closest(
        "[data-sheet-handle], .calendar-event-popover-header-row, .calendar-event-editor-header",
      ) !== null;
    if (!isSettling && !inHandleZone && scroller.scrollTop > 1) return;
    const resumeOffset = isSettling
      ? (springHandle?.cancel() ?? currentOffset)
      : 0;
    springHandle = null;
    if (dismissTimer !== null) {
      clearTimeout(dismissTimer);
      dismissTimer = null;
    }
    activeId = id;
    pointerMode = mode;
    startedInHandleZone = inHandleZone;
    startScroller = scroller;
    startX = x;
    startY = y - resumeOffset;
    lastY = y;
    lastTime = now;
    velocityY = 0;
    axis = resumeOffset !== 0 ? "vertical" : "pending";
    if (axis === "vertical") {
      sheet.dataset.sheetSwipe = "dragging";
    }
  };

  const move = (x: number, y: number, now: number, prevent: () => void) => {
    if (activeId === null || axis === "rejected") return;
    const dx = x - startX;
    const dy = y - startY;
    const dt = now - lastTime;
    if (dt >= 1) {
      const instant = (y - lastY) / dt;
      velocityY =
        velocityY === 0 || Math.sign(instant) !== Math.sign(velocityY)
          ? instant
          : instant * 0.65 + velocityY * 0.35;
      lastY = y;
      lastTime = now;
    }
    if (axis === "pending") {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < FLUID_AXIS_LOCK_PX) return;
      const expanded = canExpand ? Boolean(options?.isExpanded?.()) : false;
      const verticalDominant = Math.abs(dy) > Math.abs(dx) * SHEET_AXIS_RATIO;
      const canSwipeUpToExpand =
        canExpand &&
        !expanded &&
        dy < 0 &&
        verticalDominant &&
        (startedInHandleZone || !startScroller || startScroller.scrollTop <= 1);
      if (dy > 0 && verticalDominant) {
        axis = "vertical";
      } else if (canSwipeUpToExpand) {
        axis = "vertical";
      } else {
        axis = "rejected";
        return;
      }
    }
    prevent();
    sheet.dataset.sheetSwipe = "dragging";
    paint(dy, true);
  };

  const finish = (now: number, cancelled: boolean) => {
    if (activeId === null) return;
    activeId = null;
    pointerMode = null;
    if (axis !== "vertical") {
      axis = "pending";
      return;
    }
    axis = "pending";
    const stale = now - lastTime > FLUID_VELOCITY_STALE_MS;
    const vel = stale ? 0 : velocityY;
    const expanded = canExpand ? Boolean(options?.isExpanded?.()) : false;

    if (!cancelled && canExpand && !expanded && currentOffset < 0) {
      const shouldExpand =
        Math.abs(currentOffset) >= SHEET_EXPAND_THRESHOLD_PX ||
        -vel >= FLUID_FLICK_VELOCITY;
      if (shouldExpand) {
        triggerHapticImpact("light");
        cleanupStyles();
        options?.onExpandChange?.(true);
        return;
      }
      snapBack(vel);
      return;
    }

    const height = Math.max(240, sheet.getBoundingClientRect().height || 480);
    if (!cancelled && canExpand && expanded && currentOffset > 0) {
      const shouldDismissFromExpanded =
        currentOffset >=
          Math.max(SHEET_DISMISS_THRESHOLD_PX * 1.8, height * 0.45) ||
        (vel >= FLUID_FLICK_VELOCITY * 1.4 &&
          currentOffset >= SHEET_DISMISS_THRESHOLD_PX);
      if (!shouldDismissFromExpanded) {
        const shouldCollapse =
          currentOffset >= SHEET_COLLAPSE_THRESHOLD_PX ||
          vel >= FLUID_FLICK_VELOCITY;
        if (shouldCollapse) {
          triggerHapticImpact("light");
          cleanupStyles();
          options?.onExpandChange?.(false);
          return;
        }
        snapBack(vel);
        return;
      }
    }

    const committed =
      !cancelled &&
      currentOffset > 0 &&
      shouldCommitVelocitySwipe(
        currentOffset,
        vel,
        SHEET_DISMISS_THRESHOLD_PX,
        36,
        FLUID_FLICK_VELOCITY,
      );
    if (!committed) {
      snapBack(vel);
      return;
    }
    triggerHapticImpact("light");
    if (prefersReducedMotion()) {
      cleanupStyles();
      onDismiss();
      return;
    }
    sheet.dataset.sheetSwipe = "settling";
    springHandle?.cancel();
    springHandle = createSpringAnimation({
      from: currentOffset,
      to: height,
      velocityPxPerMs: Math.max(0.4, vel),
      stiffness: 380,
      damping: 36,
      onFrame: (value) => paint(value, false),
      onComplete: () => {
        springHandle = null;
        cleanupStyles();
        onDismiss();
      },
    });
    dismissTimer = setTimeout(() => {
      cleanupStyles();
      onDismiss();
    }, 260);
  };

  const onTouchStart = (event: TouchEvent) => {
    if (pointerMode === "pointer") return;
    if (event.touches.length !== 1) {
      finish(event.timeStamp || performance.now(), true);
      return;
    }
    const touch = event.touches.item(0);
    if (!touch) return;
    begin(
      event.target,
      touch.clientX,
      touch.clientY,
      event.timeStamp || performance.now(),
      touch.identifier,
      "touch",
    );
  };

  const onTouchMove = (event: TouchEvent) => {
    if (pointerMode !== "touch" || activeId === null) return;
    if (event.touches.length !== 1) {
      finish(event.timeStamp || performance.now(), true);
      return;
    }
    const touch = event.touches.item(0);
    if (!touch || touch.identifier !== activeId) return;
    move(
      touch.clientX,
      touch.clientY,
      event.timeStamp || performance.now(),
      () => {
        if (event.cancelable) event.preventDefault();
      },
    );
  };

  const onTouchEnd = (event: TouchEvent) => {
    if (pointerMode !== "touch") return;
    finish(event.timeStamp || performance.now(), false);
  };

  const onTouchCancel = (event: TouchEvent) => {
    if (pointerMode !== "touch") return;
    finish(event.timeStamp || performance.now(), true);
  };

  const onPointerDown = (event: PointerEvent) => {
    if (event.pointerType === "mouse" || pointerMode === "touch") return;
    if (activeId !== null || event.isPrimary === false) {
      finish(event.timeStamp || performance.now(), true);
      return;
    }
    begin(
      event.target,
      event.clientX,
      event.clientY,
      event.timeStamp || performance.now(),
      event.pointerId,
      "pointer",
    );
  };

  const onPointerMove = (event: PointerEvent) => {
    if (pointerMode !== "pointer" || activeId !== event.pointerId) return;
    move(
      event.clientX,
      event.clientY,
      event.timeStamp || performance.now(),
      () => {
        if (event.cancelable) event.preventDefault();
      },
    );
  };

  const onPointerUp = (event: PointerEvent) => {
    if (pointerMode !== "pointer" || activeId !== event.pointerId) return;
    finish(event.timeStamp || performance.now(), false);
  };

  const onPointerCancel = (event: PointerEvent) => {
    if (pointerMode !== "pointer" || activeId !== event.pointerId) return;
    finish(event.timeStamp || performance.now(), true);
  };

  sheet.addEventListener("touchstart", onTouchStart, { passive: true });
  sheet.addEventListener("touchmove", onTouchMove, { passive: false });
  sheet.addEventListener("touchend", onTouchEnd);
  sheet.addEventListener("touchcancel", onTouchCancel);
  sheet.addEventListener("pointerdown", onPointerDown);
  sheet.addEventListener("pointermove", onPointerMove);
  sheet.addEventListener("pointerup", onPointerUp);
  sheet.addEventListener("pointercancel", onPointerCancel);

  return () => {
    cleanupStyles();
    sheet.removeEventListener("touchstart", onTouchStart);
    sheet.removeEventListener("touchmove", onTouchMove);
    sheet.removeEventListener("touchend", onTouchEnd);
    sheet.removeEventListener("touchcancel", onTouchCancel);
    sheet.removeEventListener("pointerdown", onPointerDown);
    sheet.removeEventListener("pointermove", onPointerMove);
    sheet.removeEventListener("pointerup", onPointerUp);
    sheet.removeEventListener("pointercancel", onPointerCancel);
  };
}
