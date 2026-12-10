import { enumProp } from "../props.js";

/** A searchable grid of shader presets, in sections. */
export const shaderCatalogProps = {
  columns: enumProp(["1", "2", "3"], "How many previews sit in a row.", "2"),
} as const;
