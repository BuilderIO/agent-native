import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import * as React from "react";

import { cn } from "../utils.js";
import { normalizeTooltipText } from "./normalize-tooltip-text.js";

const TooltipProvider = TooltipPrimitive.Provider;

const Tooltip = TooltipPrimitive.Root;

/**
 * Opens on keyboard focus, but not when a closing menu, popover or dialog
 * hands focus back to the trigger after a click: Radix opens on any focus,
 * so the tooltip would pop up after every such close.
 */
const TooltipTrigger = React.forwardRef<
  React.ElementRef<typeof TooltipPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof TooltipPrimitive.Trigger>
>(({ onFocus, ...props }, ref) => (
  <TooltipPrimitive.Trigger
    ref={ref}
    onFocus={(event) => {
      onFocus?.(event);
      // Radix skips its own open-on-focus for a default-prevented event.
      // Check the element that took focus: it can sit inside the trigger,
      // like a column header's menu button. Focus in a portaled menu also
      // bubbles here through React, but it isn't inside the trigger.
      const focused = event.target;
      if (
        !event.currentTarget.contains(focused) ||
        !focused.matches(":focus-visible")
      ) {
        event.preventDefault();
      }
    }}
    {...props}
  />
));
TooltipTrigger.displayName = TooltipPrimitive.Trigger.displayName;

const TooltipContent = React.forwardRef<
  React.ElementRef<typeof TooltipPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TooltipPrimitive.Content> & {
    container?: React.ComponentPropsWithoutRef<
      typeof TooltipPrimitive.Portal
    >["container"];
  }
>(({ className, sideOffset = 6, children, container, ...props }, ref) => {
  const normalizedChildren =
    typeof children === "string" ? normalizeTooltipText(children) : children;
  return (
    <TooltipPrimitive.Portal container={container}>
      <TooltipPrimitive.Content
        ref={ref}
        sideOffset={sideOffset}
        data-agent-native-tooltip="true"
        className={cn(
          "z-[500] overflow-hidden rounded-md border border-border bg-popover px-2 py-1 text-[11px] text-foreground shadow-md origin-[var(--radix-tooltip-content-transform-origin)] data-[state=delayed-open]:animate-in data-[state=delayed-open]:fade-in-0 data-[state=delayed-open]:zoom-in-95 data-[state=delayed-open]:duration-150 motion-reduce:data-[state=delayed-open]:zoom-in-100",
          className,
        )}
        {...props}
      >
        {normalizedChildren}
      </TooltipPrimitive.Content>
    </TooltipPrimitive.Portal>
  );
});
TooltipContent.displayName = TooltipPrimitive.Content.displayName;

export {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
  TooltipProvider,
  normalizeTooltipText,
};
