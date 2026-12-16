import { PopoverContent as ToolkitPopoverContent } from "@agent-native/toolkit/ui/popover";
import {
  forwardRef,
  type ComponentPropsWithoutRef,
  type ElementRef,
} from "react";

import { useMailHouseSurface } from "../../house/mail-house";

export * from "@agent-native/toolkit/ui/popover";

export const PopoverContent = forwardRef<
  ElementRef<typeof ToolkitPopoverContent>,
  ComponentPropsWithoutRef<typeof ToolkitPopoverContent>
>((props, ref) => (
  <ToolkitPopoverContent
    {...props}
    {...useMailHouseSurface("popover")}
    ref={ref}
  />
));
PopoverContent.displayName = "PopoverContent";
