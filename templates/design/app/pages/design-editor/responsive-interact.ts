import {
  DEFAULT_INTERACT_DEVICE_PRESET,
  INTERACT_CUSTOM_DEVICE_NAME,
  INTERACT_DEVICE_PRESETS,
  type InteractDeviceCategory,
  type InteractDevicePreset,
} from "@shared/interact-device-presets";

export {
  DEFAULT_INTERACT_DEVICE_PRESET,
  findInteractDevicePreset,
  findSelectableInteractDevicePreset,
  INTERACT_CUSTOM_DEVICE_NAME,
  INTERACT_DEVICE_PRESETS,
  SELECTABLE_INTERACT_DEVICE_PRESETS,
  type InteractDeviceCategory,
  type InteractDevicePreset,
} from "@shared/interact-device-presets";

export function resolveInteractDeviceForScreen(screen?: {
  width?: number | null;
  height?: number | null;
}): InteractDevicePreset {
  const width =
    typeof screen?.width === "number" &&
    Number.isFinite(screen.width) &&
    screen.width > 0
      ? Math.round(screen.width)
      : DEFAULT_INTERACT_DEVICE_PRESET.width;
  const height =
    typeof screen?.height === "number" &&
    Number.isFinite(screen.height) &&
    screen.height > 0
      ? Math.round(screen.height)
      : DEFAULT_INTERACT_DEVICE_PRESET.height;
  const preset = INTERACT_DEVICE_PRESETS.find(
    (candidate) =>
      candidate.category !== "custom" &&
      candidate.width === width &&
      candidate.height === height,
  );
  return (
    preset ?? {
      name: INTERACT_CUSTOM_DEVICE_NAME,
      category: "custom",
      width,
      height,
    }
  );
}

export type InteractFormat = "responsive" | "fixed";

export const DEFAULT_INTERACT_FORMAT: InteractFormat = "fixed";

export function isInteractFormat(value: unknown): value is InteractFormat {
  return value === "responsive" || value === "fixed";
}

export const INTERACT_FIXED_WIDTH_RANGE = { min: 240, max: 3840 } as const;
export const INTERACT_FIXED_HEIGHT_RANGE = { min: 240, max: 4000 } as const;

function clampInteractFixedSize(
  value: number,
  range: { min: number; max: number },
): number {
  return Math.min(range.max, Math.max(range.min, Math.round(value)));
}

export function resolveInteractFixedSize(
  current: { width: number; height: number },
  typed: { width?: number; height?: number },
): InteractDevicePreset {
  return resolveInteractDeviceForScreen({
    width: clampInteractFixedSize(
      typed.width ?? current.width,
      INTERACT_FIXED_WIDTH_RANGE,
    ),
    height: clampInteractFixedSize(
      typed.height ?? current.height,
      INTERACT_FIXED_HEIGHT_RANGE,
    ),
  });
}

export function resolveInteractPreviewSize(params: {
  format: InteractFormat;
  category: InteractDeviceCategory | undefined;
  device: { width: number; height: number };
  available: { width: number; height: number } | null;
}): { width: number; height: number } {
  const { format, category, device, available } = params;
  if (format === "fixed" || !available) {
    return { width: device.width, height: device.height };
  }
  const fills = category !== "tablet" && category !== "phone";
  return {
    width: fills ? available.width : Math.min(device.width, available.width),
    height: available.height,
  };
}

export function formatInteractZoom(zoom: number): string {
  return Number.isFinite(zoom) ? zoom.toFixed(1) : "100.0";
}

export const INTERACT_DOCK_SELECTOR = "[data-design-bottom-toolbar-dock]";

/** Pixels at the container's bottom covered by the fixed bottom toolbar dock. */
export function computeInteractBottomInset(
  containerBottom: number,
  dockTop: number | null,
  containerHeight = Number.POSITIVE_INFINITY,
): number {
  if (dockTop === null) return 0;
  return Math.min(
    Math.max(0, containerHeight),
    Math.max(0, Math.round(containerBottom - dockTop)),
  );
}

/** The mounted dock under `root`, or null when absent or detached. */
export function findInteractDock(root: ParentNode): HTMLElement | null {
  const dock = root.querySelector<HTMLElement>(INTERACT_DOCK_SELECTOR);
  return dock?.isConnected ? dock : null;
}

/** Whether a mutation batch added or removed the dock (not ordinary canvas churn). */
export function mutationsTouchInteractDock(
  records: ReadonlyArray<{
    addedNodes: ArrayLike<Node>;
    removedNodes: ArrayLike<Node>;
  }>,
): boolean {
  const touches = (nodes: ArrayLike<Node>) =>
    Array.from(nodes).some(
      (node) =>
        node instanceof Element &&
        (node.matches(INTERACT_DOCK_SELECTOR) ||
          node.querySelector(INTERACT_DOCK_SELECTOR) !== null),
    );
  return records.some(
    (record) => touches(record.addedNodes) || touches(record.removedNodes),
  );
}

export function computeInteractZoomToFit(params: {
  availableWidth: number;
  availableHeight: number;
  deviceWidth: number;
  deviceHeight: number;
  minZoom?: number;
}): number {
  const {
    availableWidth,
    availableHeight,
    deviceWidth,
    deviceHeight,
    minZoom = 10,
  } = params;
  if (deviceWidth <= 0 || deviceHeight <= 0) return 100;
  const widthScale = availableWidth / deviceWidth;
  const heightScale = availableHeight / deviceHeight;
  const optimalZoom = Math.min(widthScale, heightScale) * 100;
  if (optimalZoom >= 100) return 100;
  const stepped = Math.floor(optimalZoom / 5) * 5;
  return Math.max(minZoom, Math.min(100, stepped));
}
