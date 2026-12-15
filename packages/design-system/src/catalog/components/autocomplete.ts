import {
  colorProp,
  enumProp,
  highContrastProp,
  popupColorProp,
  radiusProp,
  BAR_SIZES,
  sizeProp,
  variantProp,
} from "../props.js";

/** The input takes Input's props; the popup takes Menu's. */
export const autocompleteProps = {
  size: sizeProp(BAR_SIZES, "md"),
  variant: variantProp(["surface", "soft"], "surface"),
  color: colorProp,
  radius: radiusProp,
} as const;

export const autocompletePopupProps = {
  variant: variantProp(["solid", "soft"], "solid"),
  color: popupColorProp,
  highContrast: highContrastProp,
  layout: enumProp(
    ["media"],
    "`media` is for rows with a leading thumbnail, title and subtitle: the popup is at least 20rem wide and its rows are 48px.",
  ),
} as const;
