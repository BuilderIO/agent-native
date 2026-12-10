import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";

export type EmptyProps = useRender.ComponentProps<"div">;

/**
 * What a panel shows when it has nothing yet, centered in the space it fills:
 * an `EmptyIcon` tile, an `EmptyTitle`, an `EmptyDescription` and
 * `EmptyActions` that start the work.
 *
 * @import import { Empty, EmptyIcon, EmptyTitle, EmptyDescription, EmptyActions } from "@agent-native/toolkit/ui/base-ui/empty";
 */
function Empty({ render, ...props }: EmptyProps) {
  return useRender({
    defaultTagName: "div",
    render,
    props: mergeProps<"div">({ className: "empty" }, props),
  });
}

export type EmptyIconProps = useRender.ComponentProps<"div">;

/**
 * The tile that holds the glyph. The glyph is decorative.
 *
 * @import import { EmptyIcon } from "@agent-native/toolkit/ui/base-ui/empty";
 */
function EmptyIcon({ render, ...props }: EmptyIconProps) {
  return useRender({
    defaultTagName: "div",
    render,
    props: mergeProps<"div">(
      { className: "empty-icon", "aria-hidden": true },
      props,
    ),
  });
}

export type EmptyTitleProps = useRender.ComponentProps<"h3">;

/**
 * The name of what is empty, an `h3` by default.
 *
 * @import import { EmptyTitle } from "@agent-native/toolkit/ui/base-ui/empty";
 */
function EmptyTitle({ render, ...props }: EmptyTitleProps) {
  return useRender({
    defaultTagName: "h3",
    render,
    props: mergeProps<"h3">({ className: "empty-title" }, props),
  });
}

export type EmptyDescriptionProps = useRender.ComponentProps<"p">;

/**
 * One or two muted lines on how to begin.
 *
 * @import import { EmptyDescription } from "@agent-native/toolkit/ui/base-ui/empty";
 */
function EmptyDescription({ render, ...props }: EmptyDescriptionProps) {
  return useRender({
    defaultTagName: "p",
    render,
    props: mergeProps<"p">({ className: "empty-description" }, props),
  });
}

export type EmptyActionsProps = useRender.ComponentProps<"div">;

/**
 * The buttons that start the work, stacked with the primary action first.
 *
 * @import import { EmptyActions } from "@agent-native/toolkit/ui/base-ui/empty";
 */
function EmptyActions({ render, ...props }: EmptyActionsProps) {
  return useRender({
    defaultTagName: "div",
    render,
    props: mergeProps<"div">({ className: "empty-actions" }, props),
  });
}

export { Empty, EmptyIcon, EmptyTitle, EmptyDescription, EmptyActions };
