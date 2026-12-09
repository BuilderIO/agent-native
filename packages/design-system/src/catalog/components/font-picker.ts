import { colorProp, radiusProp, variantProp } from "../props.js";

/**
 * A field that names a font, drawn as a Select trigger, opening a popover to
 * search the font library or the design's font tokens.
 */
export const fontPickerProps = {
  variant: variantProp(["surface", "soft"], "surface"),
  color: colorProp,
  radius: radiusProp,
} as const;
