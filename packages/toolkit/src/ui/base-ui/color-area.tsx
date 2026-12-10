import {
  type ColorAreaOwnProps,
  colorAreaProps,
} from "@agent-native/design-system";
import * as React from "react";

import { cn } from "../../utils.js";
import { formatHex, hsvaToRgba, hueColor, clamp } from "./color-model.js";
import { splitProps } from "./props.js";

export interface ColorAreaValue {
  /** 0-100, left to right. */
  saturation: number;
  /** 0-100, bottom to top. */
  brightness: number;
}

export type ColorPhase = "preview" | "commit";

const english = {
  area: "Color area",
  saturation: "Saturation",
  brightness: "Brightness",
};
export type ColorAreaLabels = typeof english;

export interface ColorAreaProps
  extends
    Omit<
      React.ComponentPropsWithRef<"div">,
      "onChange" | "defaultValue" | "color"
    >,
    ColorAreaOwnProps {
  /** The field's hue, 0-360. It colors the field and takes no part in the value. */
  hue: number;
  value?: ColorAreaValue;
  defaultValue?: ColorAreaValue;
  /**
   * Called with `preview` while a drag or a frame of it is under way and with
   * `commit` when the pointer lifts or a key is pressed.
   */
  onValueChange?: (
    value: ColorAreaValue,
    details: { phase: ColorPhase },
  ) => void;
  /** The pure hue the field fades from, when it is not an sRGB color, such as one in Display P3. */
  hueColor?: string | undefined;
  /** Drawn over the field under the thumb; it never takes the pointer. */
  children?: React.ReactNode;
  /** Called when Escape ends a drag. `value` is the position the drag began at; nothing is committed. */
  onCancel?: (() => void) | undefined;
  /** The color inside the thumb. Defaults to the color the value and hue describe. */
  color?: string;
  disabled?: boolean;
  labels?: Partial<ColorAreaLabels>;
}

const origin: ColorAreaValue = { saturation: 0, brightness: 0 };

/**
 * A square field for choosing saturation and brightness at a hue. It is one
 * slider: arrow keys move saturation and brightness by 1, with Shift by 10;
 * Page Up and Page Down move brightness by 10, and Home and End set
 * saturation to its ends. Pointer moves are batched to one preview per frame.
 *
 * @import import { ColorArea } from "@agent-native/toolkit/ui/base-ui/color-area";
 */
function ColorArea(props: ColorAreaProps) {
  const [
    attributes,
    {
      hue,
      hueColor: hueOverride,
      children,
      value,
      defaultValue = origin,
      onValueChange,
      onCancel,
      color,
      disabled,
      labels,
      className,
      style,
      ref,
      ...rest
    },
  ] = splitProps(colorAreaProps, props);
  const copy = { ...english, ...labels };
  const [own, setOwn] = React.useState(defaultValue);
  const current = value ?? own;
  const [dragging, setDragging] = React.useState(false);
  const capturedPointer = React.useRef<number | null>(null);
  const drag = React.useRef<{ start: ColorAreaValue } | null>(null);
  const element = React.useRef<HTMLDivElement | null>(null);
  const frame = React.useRef<number | null>(null);
  const pending = React.useRef<ColorAreaValue | null>(null);
  const latest = React.useRef(current);
  latest.current = current;

  function emit(next: ColorAreaValue, phase: ColorPhase) {
    latest.current = next;
    if (value === undefined) setOwn(next);
    onValueChange?.(next, { phase });
  }

  function flush() {
    frame.current = null;
    const next = pending.current;
    pending.current = null;
    if (next) emit(next, "preview");
  }

  React.useEffect(
    () => () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    },
    [],
  );

  function pointValue(event: React.PointerEvent): ColorAreaValue {
    const rect = (element.current as HTMLDivElement).getBoundingClientRect();
    const x = rect.width === 0 ? 0 : (event.clientX - rect.left) / rect.width;
    const y = rect.height === 0 ? 0 : (event.clientY - rect.top) / rect.height;
    return {
      saturation: clamp(x * 100, 0, 100),
      brightness: clamp((1 - y) * 100, 0, 100),
    };
  }

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    rest.onPointerDown?.(event);
    if (disabled || event.defaultPrevented || event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    capturedPointer.current = event.pointerId;
    event.currentTarget.focus({ preventScroll: true });
    drag.current = { start: latest.current };
    setDragging(true);
    emit(pointValue(event), "preview");
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    rest.onPointerMove?.(event);
    if (!drag.current) return;
    pending.current = pointValue(event);
    frame.current ??= requestAnimationFrame(flush);
  }

  function finish(event: React.PointerEvent<HTMLDivElement>) {
    if (!drag.current) return;
    drag.current = null;
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
    pending.current = null;
    setDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
    emit(
      event.type === "pointercancel" ? latest.current : pointValue(event),
      "commit",
    );
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    rest.onKeyDown?.(event);
    if (disabled || event.defaultPrevented) return;
    if (event.key === "Escape" && drag.current) {
      event.preventDefault();
      event.stopPropagation();
      const { start } = drag.current;
      drag.current = null;
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      frame.current = null;
      pending.current = null;
      setDragging(false);
      const pointerId = capturedPointer.current;
      if (pointerId !== null && element.current?.hasPointerCapture(pointerId))
        element.current.releasePointerCapture(pointerId);
      latest.current = start;
      if (value === undefined) setOwn(start);
      onCancel?.();
      return;
    }
    const step = event.shiftKey ? 10 : 1;
    const { saturation, brightness } = latest.current;
    let next: ColorAreaValue | null = null;
    switch (event.key) {
      case "ArrowLeft":
        next = { saturation: saturation - step, brightness };
        break;
      case "ArrowRight":
        next = { saturation: saturation + step, brightness };
        break;
      case "ArrowUp":
        next = { saturation, brightness: brightness + step };
        break;
      case "ArrowDown":
        next = { saturation, brightness: brightness - step };
        break;
      case "PageUp":
        next = { saturation, brightness: brightness + 10 };
        break;
      case "PageDown":
        next = { saturation, brightness: brightness - 10 };
        break;
      case "Home":
        next = { saturation: 0, brightness };
        break;
      case "End":
        next = { saturation: 100, brightness };
        break;
    }
    if (!next) return;
    event.preventDefault();
    emit(
      {
        saturation: clamp(next.saturation, 0, 100),
        brightness: clamp(next.brightness, 0, 100),
      },
      "commit",
    );
  }

  const thumbColor =
    color ??
    formatHex(
      hsvaToRgba({
        h: hue,
        s: current.saturation,
        v: current.brightness,
        a: 1,
      }),
    );
  const saturation = Math.round(current.saturation);
  const brightness = Math.round(current.brightness);

  return (
    <div
      aria-label={copy.area}
      aria-valuemax={100}
      aria-valuemin={0}
      aria-valuenow={saturation}
      aria-valuetext={`${copy.saturation} ${saturation}%, ${copy.brightness} ${brightness}%`}
      aria-disabled={disabled || undefined}
      tabIndex={disabled ? -1 : 0}
      {...rest}
      {...attributes}
      ref={(node) => {
        element.current = node;
        if (typeof ref === "function") ref(node);
        else if (ref) ref.current = node;
      }}
      role="slider"
      data-disabled={disabled ? "" : undefined}
      data-dragging={dragging ? "" : undefined}
      className={cn("color-area", className)}
      style={
        {
          ...style,
          "--color-area-hue": hueOverride ?? hueColor(hue),
          "--color-area-color": thumbColor,
          "--color-area-x": current.saturation,
          "--color-area-y": current.brightness,
        } as React.CSSProperties
      }
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={finish}
      onPointerCancel={finish}
    >
      {children}
      <span className="color-area-thumb" />
    </div>
  );
}

export { ColorArea };
