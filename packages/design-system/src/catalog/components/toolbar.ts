import { BAR_SIZES, sizeProp } from "../props.js";

/** The size its buttons, toggles and inputs take. */
export const toolbarProps = {
  size: sizeProp(BAR_SIZES, "md"),
} as const;
