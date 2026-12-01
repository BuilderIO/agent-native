export {
  accumulateZoomFactor,
  clampZoomFactor,
  isPinchZoomDelta,
  MAX_PINCH_DELTA_PX,
  MAX_ZOOM_FACTOR_PER_FRAME,
  MOUSE_WHEEL_NOTCH_PX,
  normalizeWheelDeltaPx,
  PINCH_ZOOM_SENSITIVITY,
  resolveZoomGestureDevice,
  ZOOM_GESTURE_IDLE_RESET_MS,
  ZOOM_STEP_PER_NOTCH,
  zoomFactorForWheelDelta,
  type ZoomGestureDevice,
} from "@agent-native/core/client/zoom-gesture";

export function resolveExternalZoomAnchor(args: {
  frameCenter: { x: number; y: number } | null;
  surfaceSize: { width: number; height: number };
}): { x: number; y: number } {
  const { frameCenter, surfaceSize } = args;
  const viewportCenter = {
    x: surfaceSize.width / 2,
    y: surfaceSize.height / 2,
  };
  if (!frameCenter) return viewportCenter;
  if (
    !Number.isFinite(frameCenter.x) ||
    !Number.isFinite(frameCenter.y) ||
    surfaceSize.width <= 0 ||
    surfaceSize.height <= 0
  ) {
    return viewportCenter;
  }
  const onScreen =
    frameCenter.x >= 0 &&
    frameCenter.x <= surfaceSize.width &&
    frameCenter.y >= 0 &&
    frameCenter.y <= surfaceSize.height;
  return onScreen ? frameCenter : viewportCenter;
}

export function panAfterWindowResize(
  pan: { x: number; y: number },
  from: { width: number; height: number },
  to: { width: number; height: number },
): { x: number; y: number } {
  if (!(from.width > 0 && from.height > 0 && to.width > 0 && to.height > 0)) {
    return pan;
  }
  const dx = (to.width - from.width) / 2;
  const dy = (to.height - from.height) / 2;
  if (dx === 0 && dy === 0) return pan;
  return { x: pan.x + dx, y: pan.y + dy };
}

export function panAfterSurfaceLeftShift(
  pan: { x: number; y: number },
  deltaLeft: number,
): { x: number; y: number } {
  if (!Number.isFinite(deltaLeft) || deltaLeft === 0) return pan;
  return { x: pan.x - deltaLeft, y: pan.y };
}
