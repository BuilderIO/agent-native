import {
  type GradientStopOwnProps,
  gradientStopProps,
  type GradientTrackOwnProps,
  gradientTrackProps,
} from "@agent-native/design-system";
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import type { CSSProperties, KeyboardEvent } from "react";

import { isComposingKey } from "../is-composing-key.js";
import { splitProps } from "./props.js";

type ElementProps = useRender.ComponentProps<"div">;
type GradientPoint = { x: number; y: number };

export type GradientTrackProps = ElementProps &
  GradientTrackOwnProps &
  (
    | {
        layout?: "ramp";
        gradient: string;
        readOnly?: boolean;
        start?: never;
        end?: never;
        scale?: never;
      }
    | {
        layout: "canvas";
        start: GradientPoint;
        end: GradientPoint;
        /** The reciprocal of the canvas zoom. Child handles inherit it. */
        scale?: number;
        gradient?: never;
        readOnly?: never;
      }
  );

/**
 * A color ramp or a line between two points in the canvas's local coordinates.
 * Compose the ramp with SliderTrack and canvas controls with free-position handles.
 *
 * @import import { GradientTrack } from "@agent-native/toolkit/ui/base-ui/paint-editor";
 */
export function GradientTrack(props: GradientTrackProps) {
  const [
    attributes,
    { render, ref, gradient, readOnly, start, end, scale, children, ...rest },
  ] = splitProps(gradientTrackProps, props);
  const style = {
    "--paint-editor-gradient": gradient,
    "--paint-editor-gradient-scale": scale,
  } as CSSProperties;
  const stateAttributes = {
    ...attributes,
    "data-readonly": readOnly || undefined,
  };
  return useRender({
    defaultTagName: "div",
    render,
    ref,
    props: mergeProps<"div">(
      { className: "paint-editor-gradient", style, ...stateAttributes },
      rest,
      {
        children:
          start && end ? (
            <>
              <svg aria-hidden className="paint-editor-gradient-axis">
                <line
                  className="paint-editor-gradient-outline"
                  x1={start.x}
                  y1={start.y}
                  x2={end.x}
                  y2={end.y}
                />
                <line
                  className="paint-editor-gradient-line"
                  x1={start.x}
                  y1={start.y}
                  x2={end.x}
                  y2={end.y}
                />
              </svg>
              {children}
            </>
          ) : (
            children
          ),
      },
    ),
  });
}

type CanvasHandleProps = {
  point: GradientPoint;
  value: number;
  onValueChange: (value: number) => void;
  disabled?: boolean;
};

type RampStopProps = {
  layout?: "ramp";
  point?: never;
  value?: never;
  onValueChange?: never;
  disabled?: never;
};

export type GradientStopProps = ElementProps &
  GradientStopOwnProps & { color: string } & (
    | RampStopProps
    | (CanvasHandleProps & { layout: "canvas" })
  );

/**
 * A swatch handle for a gradient stop. Compose the ramp handle with SliderThumb.
 * The canvas handle reports its next controlled percentage for each editing key.
 *
 * @import import { GradientStop } from "@agent-native/toolkit/ui/base-ui/paint-editor";
 */
export function GradientStop(props: GradientStopProps) {
  const [
    attributes,
    {
      render,
      ref,
      color,
      point,
      value,
      onValueChange,
      disabled,
      children,
      ...rest
    },
  ] = splitProps(gradientStopProps, props);
  const style = { "--paint-editor-stop-color": color } as CSSProperties;
  const canvas =
    point && value !== undefined && onValueChange
      ? canvasHandleProps(point, value, 100, onValueChange, disabled)
      : undefined;
  return useRender({
    defaultTagName: "div",
    render,
    ref,
    props: mergeProps<"div">(
      { className: "paint-editor-stop", style, ...attributes },
      canvas,
      rest,
      {
        children: canvas ? (
          children
        ) : (
          <>
            <span className="paint-editor-stop-color" aria-hidden />
            {children}
          </>
        ),
      },
    ),
  });
}

export type GradientEndpointProps = ElementProps & CanvasHandleProps;

/**
 * A canvas handle for the angle of a linear gradient. The editor owns the
 * point, pointer capture, and the commit triggered by a keyboard change.
 *
 * @import import { GradientEndpoint } from "@agent-native/toolkit/ui/base-ui/paint-editor";
 */
export function GradientEndpoint({
  render,
  ref,
  point,
  value,
  onValueChange,
  disabled,
  ...rest
}: GradientEndpointProps) {
  return useRender({
    defaultTagName: "div",
    render,
    ref,
    props: mergeProps<"div">(
      { className: "paint-editor-gradient-endpoint" },
      canvasHandleProps(point, value, 360, onValueChange, disabled),
      rest,
    ),
  });
}

function canvasHandleProps(
  point: GradientPoint,
  value: number,
  max: number,
  onValueChange: CanvasHandleProps["onValueChange"],
  disabled = false,
) {
  const style = {
    "--paint-editor-gradient-x": `${point.x}px`,
    "--paint-editor-gradient-y": `${point.y}px`,
  } as CSSProperties;
  return {
    style,
    role: "slider",
    tabIndex: disabled ? -1 : 0,
    "aria-disabled": disabled || undefined,
    "aria-valuemin": 0,
    "aria-valuemax": max,
    "aria-valuenow": value,
    onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
      if (
        event.defaultPrevented ||
        isComposingKey(event) ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey
      )
        return;
      const step = event.shiftKey ? 10 : 1;
      let next: number;
      switch (event.key) {
        case "ArrowRight":
        case "ArrowUp":
          next = value + step;
          break;
        case "ArrowLeft":
        case "ArrowDown":
          next = value - step;
          break;
        case "PageUp":
          next = value + 10;
          break;
        case "PageDown":
          next = value - 10;
          break;
        case "Home":
          next = 0;
          break;
        case "End":
          next = max;
          break;
        default:
          return;
      }
      event.preventDefault();
      event.stopPropagation();
      next = Math.max(0, Math.min(max, next));
      if (!disabled && next !== value) onValueChange(next);
    },
  };
}
