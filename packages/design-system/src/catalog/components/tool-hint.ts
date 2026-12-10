import { enumProp } from "../props.js";

export const toolHintProps = {
  tone: enumProp(
    ["default", "outline", "accent"],
    "The bar's edge: none, a hairline for a question put to the viewer, or the accent outline for a state the viewer is in.",
    "default",
  ),
} as const;
