import {
  colorProp,
  highContrastProp,
  radiusProp,
  sizeProp,
  variantProp,
} from "../props.js";

export const avatarProps = {
  size: sizeProp(["md", "lg"], "md", "Box size"),
  variant: variantProp(["solid", "soft"], "soft"),
  color: colorProp,
  highContrast: highContrastProp,
  radius: radiusProp,
} as const;
