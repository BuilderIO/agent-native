import {
  selectionHandleProps,
  selectionLabelProps,
  selectionOutlineProps,
  selectionSurfaceProps,
  type SelectionHandleOwnProps,
  type SelectionLabelOwnProps,
  type SelectionOutlineOwnProps,
  type SelectionSurfaceOwnProps,
} from "@agent-native/design-system";
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";

import { cn } from "../../utils.js";
import { splitProps } from "./props.js";

export type { CanvasSelectionTone } from "@agent-native/design-system";

export type SelectionSurfaceProps = SelectionSurfaceOwnProps &
  (
    | (useRender.ComponentProps<"div"> & { nativeButton?: false })
    | (useRender.ComponentProps<"button"> & { nativeButton: true })
  );

/**
 * Canvas selection or draft surface. The host provides geometry and selection events.
 * `nativeButton` gives a pressable surface the browser's button behavior.
 *
 * @import import { SelectionSurface } from "@agent-native/toolkit/ui/base-ui/canvas-selection";
 */
export function SelectionSurface(props: SelectionSurfaceProps) {
  const [attributes, { nativeButton, render, className, ...rest }] = splitProps(
    selectionSurfaceProps,
    props,
  );
  return useRender({
    defaultTagName: nativeButton ? "button" : "div",
    render,
    props: {
      ...(props.nativeButton ? { type: props.type ?? "button" } : {}),
      ...rest,
      ...attributes,
      className: cn("canvas-selection", className),
    },
  });
}

export interface SelectionOutlineProps
  extends useRender.ComponentProps<"div">, SelectionOutlineOwnProps {}

/**
 * A passive stroke around the selection. Compose separate gesture targets as needed.
 *
 * @import import { SelectionOutline } from "@agent-native/toolkit/ui/base-ui/canvas-selection";
 */
export function SelectionOutline(props: SelectionOutlineProps) {
  const [attributes, { render, ...rest }] = splitProps(
    selectionOutlineProps,
    props,
  );
  return useRender({
    defaultTagName: "div",
    render,
    props: mergeProps<"div">(
      { className: "canvas-selection-outline", ...attributes },
      rest,
    ),
  });
}

export interface SelectionHandleProps
  extends useRender.ComponentProps<"div">, SelectionHandleOwnProps {}

/**
 * The visible marker for a resize, rotate, or radius handle. The host owns each gesture.
 *
 * @import import { SelectionHandle } from "@agent-native/toolkit/ui/base-ui/canvas-selection";
 */
export function SelectionHandle(props: SelectionHandleProps) {
  const [attributes, { render, ...rest }] = splitProps(
    selectionHandleProps,
    props,
  );
  return useRender({
    defaultTagName: "div",
    render,
    props: mergeProps<"div">(
      { className: "canvas-selection-handle", ...attributes },
      rest,
    ),
  });
}

export interface SelectionLabelProps
  extends useRender.ComponentProps<"span">, SelectionLabelOwnProps {}

/**
 * A canvas object's name or its selection badge.
 *
 * @import import { SelectionLabel } from "@agent-native/toolkit/ui/base-ui/canvas-selection";
 */
export function SelectionLabel(props: SelectionLabelProps) {
  const [attributes, { render, ...rest }] = splitProps(
    selectionLabelProps,
    props,
  );
  return useRender({
    defaultTagName: "span",
    render,
    props: mergeProps<"span">(
      { className: "canvas-selection-label", ...attributes },
      rest,
    ),
  });
}
