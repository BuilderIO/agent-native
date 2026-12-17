import { IconChevronDown } from "@tabler/icons-react";
import { type ComponentPropsWithoutRef, forwardRef } from "react";

import { Button } from "@/components/house/forms";
import { useIsHouseSkin } from "@/components/house/kit";

// Mirrors the select trigger's slot and class names so the editor's field
// styling applies to menu-driven pickers too.
export const EventPickerTrigger = forwardRef<
  HTMLButtonElement,
  ComponentPropsWithoutRef<"button">
>(({ className, children, color, ...props }, ref) => {
  if (useIsHouseSkin()) {
    return (
      <Button
        ref={ref}
        type="button"
        variant="ghost"
        data-slot="select-trigger"
        className={className}
        {...props}
      >
        {children}
        <IconChevronDown size={16} aria-hidden="true" />
      </Button>
    );
  }
  return (
    <button
      ref={ref}
      type="button"
      data-slot="select-trigger"
      color={color}
      data-size="sm"
      className={[
        "flex h-8 w-full items-center justify-between gap-2 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 [&>span]:line-clamp-1",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...props}
    >
      {children}
      <IconChevronDown className="h-4 w-4 opacity-50" aria-hidden="true" />
    </button>
  );
});
EventPickerTrigger.displayName = "EventPickerTrigger";
