import { LEFT_SIDEBAR_MIN_WIDTH } from "./left-sidebar-width";

export const DEFAULT_INSPECTOR_WIDTH = 280;
export const INSPECTOR_MIN_WIDTH = 240;
export const INSPECTOR_MAX_WIDTH = 400;
const INSPECTOR_WIDTH_STEP = 8;

export function resolveInspectorWidth(storedWidth: number): number {
  return Math.max(
    Math.min(storedWidth, INSPECTOR_MAX_WIDTH),
    INSPECTOR_MIN_WIDTH,
  );
}

export function snapInspectorDragWidth(width: number): number {
  const snapped =
    Math.round(width / INSPECTOR_WIDTH_STEP) * INSPECTOR_WIDTH_STEP;
  return resolveInspectorWidth(snapped);
}

export const MIN_DOCKED_CANVAS_WIDTH = 320;

export function fitDockedPanelWidths({
  left,
  right,
  viewportWidth,
}: {
  left: number;
  right: number;
  viewportWidth: number;
}): { left: number; right: number } {
  let overflow = left + right + MIN_DOCKED_CANVAS_WIDTH - viewportWidth;
  if (overflow <= 0) return { left, right };
  const rightGive = Math.min(
    overflow,
    Math.max(0, right - INSPECTOR_MIN_WIDTH),
  );
  overflow -= rightGive;
  const leftGive = Math.min(
    overflow,
    Math.max(0, left - LEFT_SIDEBAR_MIN_WIDTH),
  );
  return { left: left - leftGive, right: right - rightGive };
}
