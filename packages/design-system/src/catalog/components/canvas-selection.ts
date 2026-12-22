import { booleanProp, enumProp, variantProp } from "../props.js";

export type CanvasSelectionTone =
  | "object"
  | "component"
  | "instance"
  | "variant";

const selectionState = {
  tone: enumProp(
    ["object", "component", "instance", "variant"],
    "The kind of canvas object the selection describes.",
  ),
  hovered: booleanProp("Shows the pointer's current target."),
  selected: booleanProp("Marks a selected canvas object."),
  focused: booleanProp("Marks the current keyboard focus target."),
  dragging: booleanProp("Marks the object or handle in the active gesture."),
  locked: booleanProp("Shows the object's locked treatment."),
} as const;

export const selectionSurfaceProps = {
  ...selectionState,
  tint: booleanProp(
    "Paints a translucent selection surface, such as a drawing draft.",
  ),
} as const;

export const selectionOutlineProps = {
  ...selectionState,
  soft: booleanProp(
    "Draws a lighter stroke and tint around a secondary selection.",
  ),
  inset: booleanProp(
    "Draws inside the bounds without taking space from the contents.",
  ),
  dashed: booleanProp(
    "Uses a dashed stroke, for example for an uncommitted selection.",
  ),
} as const;

export const selectionHandleProps = {
  ...selectionState,
  kind: enumProp(
    ["resize", "rotate", "radius"],
    "The operation the handle represents.",
    "resize",
  ),
} as const;

export const selectionLabelProps = {
  ...selectionState,
  variant: variantProp(["solid", "ghost"], "solid"),
  showTone: booleanProp(
    "Uses the object tone for a plain label or semantic glyph.",
  ),
} as const;
