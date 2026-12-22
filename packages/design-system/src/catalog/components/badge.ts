import {
  BADGE_SIZES,
  booleanProp,
  colorProp,
  highContrastProp,
  radiusProp,
  sizeProp,
  variantProp,
} from "../props.js";

export const badgeProps = {
  size: sizeProp(BADGE_SIZES, "sm", "Badge height"),
  variant: variantProp(["solid", "soft", "surface", "outline"], "soft"),
  color: colorProp,
  highContrast: highContrastProp,
  radius: radiusProp,
  dot: booleanProp(
    "Shows only a dot in the badge's color; the label stays for assistive technology.",
  ),
} as const;
