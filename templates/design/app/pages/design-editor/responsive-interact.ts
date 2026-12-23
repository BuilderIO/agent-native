import {
  DEFAULT_INTERACT_DEVICE_PRESET,
  findInteractDevicePreset,
  INTERACT_CUSTOM_DEVICE_NAME,
  INTERACT_DEVICE_PRESETS,
  SELECTABLE_INTERACT_DEVICE_PRESETS,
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

export const DEFAULT_INTERACT_FORMAT: InteractFormat = "responsive";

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

export function canRotateInteractDevice(
  category: InteractDeviceCategory | undefined,
): boolean {
  return category === "tablet" || category === "phone";
}

export function rotateInteractDevice(current: {
  name: string;
  width: number;
  height: number;
}): { name: string; width: number; height: number } {
  const preset = findInteractDevicePreset(current.name);
  const width = current.height;
  const height = current.width;
  const twin = preset
    ? SELECTABLE_INTERACT_DEVICE_PRESETS.find(
        (candidate) =>
          candidate.category === preset.category &&
          candidate.width === width &&
          candidate.height === height,
      )
    : undefined;
  return { name: twin?.name ?? current.name, width, height };
}

export function resolveInteractPreviewSize(params: {
  format: InteractFormat;
  device: { width: number; height: number };
  available: { width: number; height: number } | null;
}): { width: number; height: number } {
  const { format, device, available } = params;
  if (format === "fixed" || !available) {
    return { width: device.width, height: device.height };
  }
  return { width: available.width, height: available.height };
}

export const INTERACT_TOOLBAR_SELECTOR = "[data-design-bottom-toolbar]";

export function computeInteractBottomInset(
  containerBottom: number,
  toolbarTop: number | null,
  containerHeight = Number.POSITIVE_INFINITY,
): number {
  if (toolbarTop === null) return 0;
  return Math.min(
    Math.max(0, containerHeight),
    Math.max(0, Math.round(containerBottom - toolbarTop)),
  );
}

export function findInteractToolbar(root: ParentNode): HTMLElement | null {
  const toolbar = root.querySelector<HTMLElement>(INTERACT_TOOLBAR_SELECTOR);
  return toolbar?.isConnected ? toolbar : null;
}

const INTERACT_CHROME_SELECTOR = `${INTERACT_TOOLBAR_SELECTOR}, [data-design-ask-agent-bar]`;

/** The open Ask Agent bar sits above the toolbar inside the same flex dock. */
export function findInteractDock(
  toolbar: HTMLElement | null,
): HTMLElement | null {
  return (
    toolbar?.closest<HTMLElement>("[data-design-bottom-toolbar-dock]") ??
    toolbar
  );
}

// The dock sets the visible scroll area. Only the toolbar row sizes the
// device, so composing a longer question never changes its viewport or zoom.
export function measureInteractLayout(
  root: ParentNode,
  container: HTMLElement,
) {
  const bottom = container.getBoundingClientRect().bottom;
  const overlap = (element: HTMLElement | null) =>
    computeInteractBottomInset(
      bottom,
      element?.getBoundingClientRect().top ?? null,
      container.clientHeight,
    );
  const toolbar = findInteractToolbar(root);
  const dock = findInteractDock(toolbar);
  return {
    inset: overlap(dock),
    width: Math.max(1, Math.round(container.clientWidth - 48)),
    height: Math.max(
      1,
      Math.round(container.clientHeight - 48 - overlap(toolbar)),
    ),
  };
}

export function mutationsTouchInteractToolbar(
  records: ReadonlyArray<{
    addedNodes: ArrayLike<Node>;
    removedNodes: ArrayLike<Node>;
  }>,
): boolean {
  const touches = (nodes: ArrayLike<Node>) =>
    Array.from(nodes).some(
      (node) =>
        node instanceof Element &&
        (node.matches(INTERACT_CHROME_SELECTOR) ||
          node.querySelector(INTERACT_CHROME_SELECTOR) !== null),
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
