import { booleanProp, enumProp, variantProp } from "../props.js";

/** Not in Radix Themes: a row in a list, its size the row's padding. */
export const itemProps = {
  size: enumProp(
    ["md", "sm", "xs"],
    "`sm` is a compact row for a list inside a popover or dialog: no inline padding, 8px of padding above and below, 40px tall. `xs` is the same row for a popover with 4px of padding: 8px of inline padding, a 12px title, and a hover fill that spans the row.",
    "md",
  ),
  variant: variantProp(["ghost", "outline", "soft"], "ghost"),
} as const;

export const itemGroupProps = {
  size: enumProp(
    ["md", "xs"],
    "`xs` sets a label inside the group as a 12px muted caption, for a list in a popover.",
    "md",
  ),
  variant: variantProp(["ghost", "outline"], "ghost"),
} as const;

export const itemMediaProps = {
  framed: booleanProp(
    "Sets an icon in a framed tile; unframed media, an Avatar, stays as it is.",
  ),
} as const;
