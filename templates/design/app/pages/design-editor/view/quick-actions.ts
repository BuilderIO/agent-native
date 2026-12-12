export type QuickActionKind =
  | "none"
  | "multiple"
  | "instance"
  | "group"
  | "text"
  | "frame"
  | "vector"
  | "image"
  | "shape";

export const QUICK_ACTION_LIMIT = 6;

export const QUICK_ACTION_IDS: Record<QuickActionKind, readonly string[]> = {
  none: ["zoom-fit", "share"],
  multiple: [
    "tidy",
    "group",
    "frame-selection",
    "distribute-horizontal",
    "distribute-vertical",
    "copy-png",
  ],
  instance: ["detach-instance", "zoom-selection", "copy-png", "share"],
  group: [
    "ungroup",
    "frame-selection",
    "auto-layout",
    "create-component",
    "copy-png",
  ],
  text: [
    "text-align-left",
    "text-align-center",
    "text-align-right",
    "text-uppercase",
    "underline",
    "auto-layout",
  ],
  frame: [
    "auto-layout",
    "remove-auto-layout",
    "create-component",
    "tidy",
    "zoom-selection",
    "copy-png",
  ],
  vector: [
    "flip-horizontal",
    "flip-vertical",
    "swap-fill-stroke",
    "copy-properties",
    "paste-properties",
    "create-component",
  ],
  image: [
    "paste-replace",
    "copy-properties",
    "paste-properties",
    "create-component",
    "copy-png",
  ],
  shape: [
    "copy-properties",
    "paste-properties",
    "create-component",
    "copy-png",
  ],
};

const LOCKED_ACTION_IDS = ["toggle-locked", "zoom-selection", "copy-png"];

export interface QuickActionSelection {
  count: number;
  layerCount: number;
  hasElement: boolean;
  isInstance: boolean;
  isGroup: boolean;
  isText: boolean;
  isContainer: boolean;
  isVector: boolean;
  isImage: boolean;
}

export interface QuickActionState {
  kind: QuickActionKind;
  hasAutoLayout: boolean;
  locked: boolean;
  hidden: boolean;
}

const VECTOR_PRIMITIVES = new Set([
  "path",
  "line",
  "arrow",
  "polygon",
  "polyline",
  "star",
  "pasted-svg",
]);
const VECTOR_TAGS = new Set(["path", "polygon", "polyline", "line"]);

export function isVectorPath(element: {
  tagName?: string | undefined;
  primitiveKind?: string | undefined;
}): boolean {
  const primitive = element.primitiveKind?.trim().toLowerCase();
  if (primitive) return VECTOR_PRIMITIVES.has(primitive);
  return VECTOR_TAGS.has((element.tagName ?? "").toLowerCase());
}

export function isImageLayer(element: {
  tagName?: string | undefined;
  primitiveKind?: string | undefined;
}): boolean {
  return (
    element.primitiveKind?.trim().toLowerCase() === "image" ||
    (element.tagName ?? "").toLowerCase() === "img"
  );
}

export function quickActionKind(
  selection: QuickActionSelection,
): QuickActionKind {
  if (!selection.count) return "none";
  if (selection.layerCount > 1) return "multiple";
  if (!selection.hasElement)
    return selection.layerCount > 0 ? "shape" : "frame";
  if (selection.isInstance) return "instance";
  if (selection.isGroup) return "group";
  if (selection.isText) return "text";
  if (selection.isImage) return "image";
  if (selection.isVector) return "vector";
  return selection.isContainer ? "frame" : "shape";
}

export function quickActionIds({
  kind,
  hasAutoLayout,
  locked,
  hidden,
}: QuickActionState): readonly string[] {
  const single = kind !== "none" && kind !== "multiple";
  const base = single && locked ? LOCKED_ACTION_IDS : QUICK_ACTION_IDS[kind];
  const ids = base.filter(
    (id) => id !== (hasAutoLayout ? "auto-layout" : "remove-auto-layout"),
  );
  if (single && hidden) ids.unshift("toggle-hidden");
  return ids.slice(0, QUICK_ACTION_LIMIT);
}
