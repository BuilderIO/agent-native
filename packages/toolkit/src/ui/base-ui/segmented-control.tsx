import {
  type SegmentedControlOwnProps,
  segmentedControlProps,
} from "@agent-native/design-system";
import { Toggle as BaseToggle } from "@base-ui/react/toggle";
import { ToggleGroup as BaseToggleGroup } from "@base-ui/react/toggle-group";
import * as React from "react";

import { partClassName } from "./part-class.js";
import { splitProps } from "./props.js";

export interface SegmentedControlProps
  extends
    Omit<
      BaseToggleGroup.Props<string>,
      "value" | "defaultValue" | "onValueChange" | "multiple"
    >,
    SegmentedControlOwnProps {
  /** The selected item; `null` selects none. */
  value?: string | null;
  defaultValue?: string;
  /** Fires on re-selecting the active item too when `allowReselect` is set. */
  onValueChange?: (
    value: string,
    eventDetails: BaseToggleGroup.ChangeEventDetails,
  ) => void;
  /** Pressing the active item selects it again: `onValueChange` fires with its value. */
  allowReselect?: boolean;
  /** Pressing the active item clears the selection and fires `onValueClear`. */
  clearable?: boolean;
  onValueClear?: (eventDetails: BaseToggleGroup.ChangeEventDetails) => void;
}

const SELECTED_ITEM = ':scope > :is([data-pressed], [aria-selected="true"])';

function useSelectedThumb(track: React.RefObject<HTMLElement | null>) {
  React.useLayoutEffect(() => {
    const root = track.current;
    if (!root || typeof ResizeObserver === "undefined") return;
    let frame = 0;
    const measure = () => {
      const item = root.querySelector<HTMLElement>(SELECTED_ITEM);
      if (
        !item ||
        item.offsetWidth === 0 ||
        root.dataset.orientation === "vertical"
      ) {
        delete root.dataset.thumb;
        delete root.dataset.motion;
        cancelAnimationFrame(frame);
        return;
      }
      root.style.setProperty("--thumb-x", `${item.offsetLeft}px`);
      root.style.setProperty("--thumb-width", `${item.offsetWidth}px`);
      if (root.dataset.thumb === undefined) {
        root.dataset.thumb = "";
        frame = requestAnimationFrame(() => {
          frame = requestAnimationFrame(() => {
            root.dataset.motion = "";
          });
        });
      }
    };
    measure();
    const resize = new ResizeObserver(measure);
    const observeItems = () => {
      resize.disconnect();
      resize.observe(root);
      for (const child of root.children) resize.observe(child);
    };
    observeItems();
    const mutation = new MutationObserver((records) => {
      if (records.some((record) => record.type === "childList")) {
        observeItems();
      }
      measure();
    });
    mutation.observe(root, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["data-pressed", "aria-pressed", "data-orientation"],
    });
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      mutation.disconnect();
    };
  }, [track]);
}

/**
 * One choice among a few options in a single track, as Radix Themes'
 * SegmentedControl, built on Base UI's single-select Toggle Group. A choice
 * can't be cleared unless `clearable` is set; to switch between panels of
 * content, use Tabs.
 *
 * @import import { SegmentedControl, SegmentedControlItem } from "@agent-native/toolkit/ui/base-ui/segmented-control";
 */
const SegmentedControl = React.forwardRef<
  HTMLDivElement,
  SegmentedControlProps
>((props, ref) => {
  const [
    attributes,
    {
      className,
      value,
      defaultValue,
      onValueChange,
      allowReselect = false,
      clearable = false,
      onValueClear,
      ...rest
    },
  ] = splitProps(segmentedControlProps, props);
  const track = React.useRef<HTMLDivElement | null>(null);
  useSelectedThumb(track);
  const selected = React.useRef<string | undefined>(value ?? defaultValue);
  if (value !== undefined) selected.current = value ?? undefined;
  return (
    <BaseToggleGroup
      ref={(node) => {
        track.current = node;
        if (typeof ref === "function") ref(node);
        else if (ref) ref.current = node;
      }}
      {...rest}
      {...attributes}
      {...(value === undefined ? {} : { value: value === null ? [] : [value] })}
      {...(defaultValue === undefined ? {} : { defaultValue: [defaultValue] })}
      onValueChange={(next, eventDetails) => {
        const chosen = next.at(0);
        if (chosen === undefined) {
          if (clearable) {
            selected.current = undefined;
            onValueClear?.(eventDetails);
            return;
          }
          eventDetails.cancel();
          if (allowReselect && selected.current !== undefined) {
            onValueChange?.(selected.current, eventDetails);
          }
          return;
        }
        selected.current = chosen;
        onValueChange?.(chosen, eventDetails);
      }}
      className={partClassName("segmented-control", className)}
    />
  );
});
SegmentedControl.displayName = "SegmentedControl";

export interface SegmentedControlItemProps extends Omit<
  BaseToggle.Props<string>,
  "value" | "pressed" | "defaultPressed" | "onPressedChange"
> {
  value: string;
}

/**
 * One option in the track, a Base UI Toggle that is pressed while selected.
 *
 * @import import { SegmentedControlItem } from "@agent-native/toolkit/ui/base-ui/segmented-control";
 */
const SegmentedControlItem = React.forwardRef<
  HTMLButtonElement,
  SegmentedControlItemProps
>(({ className, ...props }, ref) => (
  <BaseToggle
    ref={ref}
    className={partClassName("segmented-control-item", className)}
    {...props}
  />
));
SegmentedControlItem.displayName = "SegmentedControlItem";

export { SegmentedControl, SegmentedControlItem };
