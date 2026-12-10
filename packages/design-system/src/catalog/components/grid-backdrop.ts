import { enumProp } from "../props.js";

export const gridBackdropProps = {
  pattern: enumProp(
    ["dots", "grid"],
    "Faint dots at each cell corner, or square grid lines.",
    "dots",
  ),
} as const;
