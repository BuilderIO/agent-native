import {
  booleanProp,
  colorProp,
  enumProp,
  radiusProp,
  BAR_SIZES,
  sizeProp,
  variantProp,
} from "../props.js";

export const inputProps = {
  size: sizeProp(BAR_SIZES, "md"),
  variant: variantProp(["surface", "soft", "ghost"], "surface"),
  color: colorProp,
  radius: radiusProp,
} as const;

/** A slot in the input's frame, for an icon, a button or text. */
export const inputSlotProps = {
  side: enumProp(
    ["left", "right"],
    "The side it sits on; unset, the first slot goes left and the next right.",
  ),
  unit: booleanProp(
    "A unit that belongs to the number before it, such as %: it sits against the text with no gap.",
  ),
} as const;
