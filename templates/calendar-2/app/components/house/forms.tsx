import {
  Button as DesignButton,
  IconButton,
} from "@/components/ui/base-ui/button";
import { Input as DesignInput } from "@/components/ui/base-ui/input";
import { Switch as DesignSwitch } from "@/components/ui/base-ui/switch";
import { TextArea } from "@/components/ui/base-ui/text-area";
import { forwardRef, type ComponentPropsWithoutRef } from "react";

import { Button as OriginalButton } from "@/components/ui/button";
import { Input as OriginalInput } from "@/components/ui/input";
import { Switch as OriginalSwitch } from "@/components/ui/switch";
import { Textarea as OriginalTextarea } from "@/components/ui/textarea";

import { useIsHouseSkin } from "./kit";

type ActionProps = Omit<ComponentPropsWithoutRef<"button">, "color"> & {
  size?: "icon" | "icon-sm" | "icon-xs" | "sm" | "xs" | "default";
  variant?:
    | "default"
    | "outline"
    | "ghost"
    | "destructive"
    | "secondary"
    | "link"
    | "outline-destructive";
};

export const Button = forwardRef<HTMLButtonElement, ActionProps>(
  function CalendarAction({ size, variant, ...props }, ref) {
    const house = useIsHouseSkin();
    if (!house)
      return (
        <OriginalButton ref={ref} size={size} variant={variant} {...props} />
      );
    const Control = size?.startsWith("icon") ? IconButton : DesignButton;
    const solid =
      !variant || variant === "default" || variant === "destructive";
    const danger =
      variant === "destructive" || variant === "outline-destructive";
    return (
      <Control
        ref={ref}
        {...props}
        size={size === "icon-xs" || size === "xs" ? "md" : "lg"}
        color={danger ? "danger" : solid ? "accent" : "gray"}
        variant={
          solid
            ? "solid"
            : variant === "ghost" || variant === "link"
              ? "ghost"
              : "surface"
        }
      />
    );
  },
);

type TextProps = Omit<
  ComponentPropsWithoutRef<"input">,
  "size" | "color" | "defaultValue" | "value"
> & {
  value?: string | number;
  defaultValue?: string | number;
  size?: "sm" | "default";
};

// Keep the ref, field selectors and all input handlers on the actual input.
export const Input = forwardRef<HTMLInputElement, TextProps>(
  function CalendarInput({ size, className, ...props }, ref) {
    const house = useIsHouseSkin();
    if (!house)
      return (
        <OriginalInput
          ref={ref}
          className={className}
          {...(size ? { size } : {})}
          {...props}
        />
      );
    return (
      <DesignInput
        ref={ref}
        size="lg"
        className="calendar-field-frame"
        render={<input className={className} />}
        {...props}
      />
    );
  },
);

type ToggleProps = Pick<
  ComponentPropsWithoutRef<"button">,
  | "className"
  | "id"
  | "disabled"
  | "aria-label"
  | "aria-labelledby"
  | "aria-describedby"
> & {
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  size?: "sm" | "default";
};
export const Switch = forwardRef<HTMLButtonElement, ToggleProps>(
  function CalendarSwitch({ size, ...props }, ref) {
    const house = useIsHouseSkin();
    if (!house)
      return (
        <OriginalSwitch ref={ref} {...(size ? { size } : {})} {...props} />
      );
    return (
      <DesignSwitch
        ref={ref}
        nativeButton
        render={<button type="button" />}
        {...props}
      />
    );
  },
);

type AreaProps = Omit<
  ComponentPropsWithoutRef<"textarea">,
  "value" | "defaultValue" | "color"
> & { value?: string; defaultValue?: string };
export const Textarea = forwardRef<HTMLTextAreaElement, AreaProps>(
  function CalendarTextarea(props, ref) {
    const house = useIsHouseSkin();
    return house ? (
      <TextArea ref={ref} {...props} />
    ) : (
      <OriginalTextarea ref={ref} {...props} />
    );
  },
);
