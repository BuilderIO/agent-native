import { booleanProp, enumProp } from "../props.js";

const layout = enumProp(
  ["ramp", "canvas"],
  "Use a horizontal ramp in the inspector or a free-angle axis on the canvas.",
  "ramp",
);

export const gradientTrackProps = { layout } as const;

export const gradientStopProps = {
  layout,
  selected: booleanProp("Marks the stop currently being edited."),
} as const;
