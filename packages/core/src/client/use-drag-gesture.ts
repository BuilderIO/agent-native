import { useEffect, useRef, type RefObject } from "react";

import {
  createDragGesture,
  type DragGestureController,
  type DragGestureOptions,
} from "./drag-gesture.js";

/**
 * React binding for `createDragGesture`. Options are read through a ref, so
 * passing fresh callbacks each render never re-attaches listeners and the
 * drag itself never causes a render. Commit state in `onEnd`, not `onMove`.
 */
export function useDragGesture(
  ref: RefObject<HTMLElement | null>,
  options: DragGestureOptions,
): RefObject<DragGestureController | null> {
  const controllerRef = useRef<DragGestureController | null>(null);
  const optionsRef = useRef(options);
  optionsRef.current = options;

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const controller = createDragGesture(element, {
      ...optionsRef.current,
      target: () => {
        const t = optionsRef.current.target;
        return typeof t === "function" ? t() : (t ?? null);
      },
      canStart: (event) => optionsRef.current.canStart?.(event) ?? true,
      onLock: () => optionsRef.current.onLock?.(),
      onMove: (detail) => optionsRef.current.onMove?.(detail),
      onThresholdChange: (armed) =>
        optionsRef.current.onThresholdChange?.(armed),
      onEnd: (detail) => optionsRef.current.onEnd?.(detail),
    });
    controllerRef.current = controller;
    return () => {
      controller.destroy();
      controllerRef.current = null;
    };
  }, [ref]);

  const {
    axis,
    threshold,
    bounds,
    rubberBandDimension,
    slop,
    axisBias,
    edgeGuardPx,
    flickVelocity,
    hysteresisPx,
    allowMouse,
    ignoreSelector,
    enabled,
  } = options;
  const boundsMin = bounds?.min;
  const boundsMax = bounds?.max;
  useEffect(() => {
    controllerRef.current?.update({
      axis,
      threshold,
      bounds: { min: boundsMin, max: boundsMax },
      rubberBandDimension,
      slop,
      axisBias,
      edgeGuardPx,
      flickVelocity,
      hysteresisPx,
      allowMouse,
      ignoreSelector,
      enabled,
    });
  }, [
    axis,
    threshold,
    boundsMin,
    boundsMax,
    rubberBandDimension,
    slop,
    axisBias,
    edgeGuardPx,
    flickVelocity,
    hysteresisPx,
    allowMouse,
    ignoreSelector,
    enabled,
  ]);

  return controllerRef;
}
