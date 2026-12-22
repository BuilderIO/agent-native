import { booleanProp, CONTROL_SIZES, radiusProp, sizeProp } from "../props.js";

export const colorSwatchProps = {
  size: sizeProp(CONTROL_SIZES, "md"),
  radius: radiusProp,
  unresolved: booleanProp(
    "Draws a hatch in place of the paint, for a token that cannot be shown.",
  ),
} as const;
