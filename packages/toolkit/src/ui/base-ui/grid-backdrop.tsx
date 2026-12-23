import {
  type GridBackdropOwnProps,
  gridBackdropProps,
} from "@agent-native/design-system";
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";

import { partClassName } from "./part-class.js";
import { splitProps } from "./props.js";

export interface GridBackdropProps
  extends useRender.ComponentProps<"div">, GridBackdropOwnProps {}

/**
 * A static, decorative pattern of faint dots or grid lines that fills its
 * positioned container behind the content and fades toward the center.
 *
 * @import import { GridBackdrop } from "@agent-native/toolkit/ui/base-ui/grid-backdrop";
 */
function GridBackdrop(props: GridBackdropProps) {
  const [attributes, { render, className, ...rest }] = splitProps(
    gridBackdropProps,
    props,
  );
  return useRender({
    defaultTagName: "div",
    render,
    props: mergeProps<"div">(
      {
        className: partClassName("grid-backdrop", className) as string,
        "aria-hidden": true,
        ...attributes,
      },
      rest,
    ),
  });
}

export { GridBackdrop };
