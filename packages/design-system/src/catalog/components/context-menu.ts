import {
  colorProp,
  popupColorProp,
  highContrastProp,
  variantProp,
} from "../props.js";
import { menuSizeProp } from "./menu.js";

/** The popup: its rows' size and how the highlighted row is filled. */
export const contextMenuPopupProps = {
  size: menuSizeProp,
  variant: variantProp(["solid", "soft"], "solid"),
  color: popupColorProp,
  highContrast: highContrastProp,
} as const;

/** A row: `color` marks a destructive or status item, as in Radix Themes. */
export const contextMenuItemProps = {
  color: colorProp,
} as const;
