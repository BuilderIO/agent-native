import { type InputOwnProps, inputProps } from "@agent-native/design-system";
import { Input as BaseInput } from "@base-ui/react/input";
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import * as React from "react";

import { cn } from "../../utils.js";
import { splitProps } from "./props.js";
import { surfaceTarget } from "./surface-target.js";

export interface InputProps
  extends Omit<BaseInput.Props, "size" | "color">, InputOwnProps {
  /** `InputSlot`s: an icon, a shortcut, a unit or a button. */
  children?: React.ReactNode;
}

function InputControl({
  render,
  control,
  state,
}: {
  render: BaseInput.Props["render"];
  control: React.ComponentPropsWithRef<"input">;
  state: BaseInput.State;
}) {
  return useRender({
    defaultTagName: "input",
    render,
    props: { ...control },
    state: { ...state },
  });
}

const CARET_TYPES = new Set(["text", "search", "url", "tel", "password"]);

const TRAILING_SLOT =
  ".input-slot[data-side=right], .input-slot:not([data-side=right]) ~ .input-slot:not([data-side=left])";

/**
 * A single-line text field: Base UI's Input in a frame, with Radix Themes'
 * TextField props. Icons, units and buttons go inside its edge as InputSlots;
 * inside a Field it takes the field's label and validation.
 *
 * @import import { Input, InputSlot } from "@agent-native/toolkit/ui/base-ui/input";
 */
const Input = React.forwardRef<HTMLInputElement, InputProps>((props, ref) => {
  const [attributes, { className, style, children, render, ...rest }] =
    splitProps(inputProps, props);
  return (
    <BaseInput
      ref={ref}
      className="input-control"
      {...rest}
      render={(control, state) => (
        <div
          {...attributes}
          className={cn(
            "input",
            typeof className === "function" ? className(state) : className,
          )}
          style={typeof style === "function" ? style(state) : style}
          onPointerDown={(event) => {
            if (event.defaultPrevented || event.button !== 0) return;
            const target = surfaceTarget(event.currentTarget, event.target);
            if (!target) return;
            const view = target.ownerDocument.defaultView;
            if (!view) return;
            const input = event.currentTarget.querySelector("input");
            if (input === null) return;
            const caret =
              target.closest(TRAILING_SLOT) === null ? 0 : input.value.length;
            view.requestAnimationFrame(() => {
              if (event.nativeEvent.defaultPrevented || !input.isConnected)
                return;
              if (CARET_TYPES.has(input.type)) {
                input.setSelectionRange(caret, caret);
              }
              input.focus();
            });
          }}
        >
          <InputControl render={render} control={control} state={state} />
          {children}
        </div>
      )}
    />
  );
});
Input.displayName = "Input";

export interface InputSlotProps extends useRender.ComponentProps<"div"> {
  /**
   * Which end of the field the slot sits at. Unset, the first slot goes
   * before the text and a second one after it, as in Radix Themes.
   */
  side?: "left" | "right";
  /** A unit that belongs to the number before it, such as %: no gap between them. */
  unit?: boolean;
}

/**
 * Content inside an Input's edge, before or after the text: an icon, a
 * shortcut, a unit or a button.
 *
 * @import import { InputSlot } from "@agent-native/toolkit/ui/base-ui/input";
 */
function InputSlot({ render, side, unit, ...props }: InputSlotProps) {
  const attributes: Record<string, string> = {
    ...(side === undefined ? {} : { "data-side": side }),
    ...(unit ? { "data-unit": "" } : {}),
  };
  return useRender({
    defaultTagName: "div",
    render,
    props: mergeProps<"div">({ className: "input-slot", ...attributes }, props),
  });
}

export { Input, InputSlot };
