import { enumProp } from "../props.js";

export const popoverPopupProps = {
  padding: enumProp(
    ["none", "1", "2", "3", "4"],
    "The panel's inner padding, a step of the spacing scale. `none` is for content that draws to the edge.",
    "4",
  ),
} as const;
