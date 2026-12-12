import {
  type ColorSliderOwnProps,
  colorSliderProps,
} from "@agent-native/design-system";
import { Slider as BaseSlider } from "@base-ui/react/slider";
import * as React from "react";

import { cn } from "../../utils.js";
import type { ColorPhase } from "./color-area.js";
import { hueColor } from "./color-model.js";
import { splitProps } from "./props.js";

export type ColorSliderChannel = "hue" | "alpha";

export interface ColorSliderProps
  extends
    Omit<
      BaseSlider.Root.Props<number>,
      "color" | "value" | "defaultValue" | "onValueChange" | "onValueCommitted"
    >,
    ColorSliderOwnProps {
  /** Hue runs 0-360 over the spectrum; alpha runs 0-100 from clear to `color`. */
  channel: ColorSliderChannel;
  value?: number;
  defaultValue?: number;
  /**
   * Called with `preview` while dragging and `commit` when a drag ends or a
   * key is pressed.
   */
  onValueChange?: (value: number, details: { phase: ColorPhase }) => void;
  /** The opaque CSS color an alpha track ramps to, and the color inside the thumb. A hue track defaults to the hue at its value. */
  color?: string;
  /** A CSS gradient to draw instead of the channel's own, such as a hue spectrum in Display P3. */
  gradient?: string | undefined;
  /** Called when Escape ends a drag; nothing is committed and `value` should return to where the drag began. */
  onCancel?: (() => void) | undefined;
  /** Names the thumb. */
  label: string;
}

const hueStops = [0, 60, 120, 180, 240, 300, 360].map(hueColor).join(", ");

/**
 * A track for choosing a hue or an opacity, on Base UI's Slider. Arrow keys
 * move by 1, Shift or Page keys by 10.
 *
 * @import import { ColorSlider } from "@agent-native/toolkit/ui/base-ui/color-slider";
 */
function ColorSlider({
  ref,
  ...props
}: ColorSliderProps & { ref?: React.Ref<HTMLDivElement> }) {
  const [
    attributes,
    {
      channel,
      value,
      defaultValue,
      onValueChange,
      color,
      gradient,
      onCancel,
      label,
      className,
      style,
      ...rest
    },
  ] = splitProps(colorSliderProps, props);
  const hue = channel === "hue";
  const max = hue ? 360 : 100;
  const current = value ?? defaultValue;
  const controlled = value !== undefined;
  const gesture = React.useRef<"idle" | "dragging" | "cancelled">("idle");
  return (
    <BaseSlider.Root<number>
      ref={ref}
      thumbAlignment="edge"
      min={0}
      max={max}
      step={1}
      largeStep={10}
      {...rest}
      {...attributes}
      {...(controlled ? { value } : { defaultValue })}
      data-channel={channel}
      className={cn("color-slider", className)}
      style={
        {
          ...style,
          "--color-slider-gradient":
            gradient ??
            (hue
              ? `linear-gradient(to right, ${hueStops})`
              : `linear-gradient(to right, transparent, ${color ?? "transparent"})`),
          "--color-slider-thumb": hue
            ? (color ?? hueColor(current ?? 0))
            : (color ?? "transparent"),
        } as React.CSSProperties
      }
      onPointerDownCapture={(event) => {
        rest.onPointerDownCapture?.(event);
        if (event.button === 0) gesture.current = "dragging";
      }}
      onKeyDown={(event) => {
        rest.onKeyDown?.(event);
        const historyChord =
          (event.metaKey || event.ctrlKey) &&
          !event.altKey &&
          (event.key.toLowerCase() === "z" || event.key.toLowerCase() === "y");
        if (
          (event.key === "Escape" || historyChord) &&
          gesture.current === "dragging"
        ) {
          event.preventDefault();
          event.stopPropagation();
          gesture.current = "cancelled";
          onCancel?.();
        }
      }}
      onValueChange={(next) => {
        if (gesture.current !== "cancelled")
          onValueChange?.(next, { phase: "preview" });
      }}
      onValueCommitted={(next) => {
        const cancelled = gesture.current === "cancelled";
        gesture.current = "idle";
        if (!cancelled) onValueChange?.(next, { phase: "commit" });
      }}
    >
      <BaseSlider.Control className="color-slider-control">
        <BaseSlider.Track className="color-slider-track">
          <BaseSlider.Thumb
            className="color-slider-thumb"
            aria-label={label}
            getAriaValueText={(text, thumbValue) =>
              hue ? `${thumbValue}°` : `${thumbValue}%`
            }
          />
        </BaseSlider.Track>
      </BaseSlider.Control>
    </BaseSlider.Root>
  );
}

export { ColorSlider };
