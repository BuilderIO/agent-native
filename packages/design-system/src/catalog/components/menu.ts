import {
  CONTROL_SIZES,
  colorProp,
  enumProp,
  popupColorProp,
  highContrastProp,
  variantProp,
} from "../props.js";

/** The rows' size, shared by every menu popup and matching the select popup's. */
export const menuSizeProp = enumProp(
  CONTROL_SIZES,
  "Row height: sm is 24px, the compact list the inspector's selects use, and md is 32px.",
  "md",
);

/** The popup: its rows' size and how the highlighted row is filled. */
export const menuPopupProps = {
  size: menuSizeProp,
  variant: variantProp(["solid", "soft"], "solid"),
  color: popupColorProp,
  highContrast: highContrastProp,
} as const;

/** A row: `color` marks a destructive or status item, as in Radix Themes. */
export const menuItemProps = {
  color: colorProp,
} as const;
