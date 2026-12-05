import { enumProp } from "../props.js";

/** A bare raised panel that floats over content, such as a floating toolbar or bar. */
export const floatingPanelProps = {
  padding: enumProp(
    ["none", "1", "2", "3"],
    "The panel's inner padding, a step of the spacing scale.",
    "2",
  ),
} as const;
