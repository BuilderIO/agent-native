import {
  type FloatingPanelOwnProps,
  floatingPanelProps,
} from "@agent-native/design-system";
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";

import { splitProps } from "./props.js";

export interface FloatingPanelProps
  extends useRender.ComponentProps<"div">, FloatingPanelOwnProps {}

/**
 * A bare raised panel for content that floats over the page, such as a
 * floating toolbar or bar. It has the raised surface color, the popup corner
 * and shadow, and a step of padding; use Card for grouped content in the page.
 *
 * @import import { FloatingPanel } from "@agent-native/toolkit/ui/base-ui/floating-panel";
 */
function FloatingPanel(props: FloatingPanelProps) {
  const [attributes, { render, ...rest }] = splitProps(
    floatingPanelProps,
    props,
  );
  return useRender({
    defaultTagName: "div",
    render,
    props: mergeProps<"div">(
      { className: "floating-panel", ...attributes },
      rest,
    ),
  });
}

export { FloatingPanel };
