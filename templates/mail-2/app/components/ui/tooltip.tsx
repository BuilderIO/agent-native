import { TooltipContent as ToolkitTooltipContent } from "@agent-native/toolkit/ui/tooltip";
import {
  forwardRef,
  type ComponentPropsWithoutRef,
  type ElementRef,
} from "react";

import { useMailHouseSurface } from "../../house/mail-house";

export * from "@agent-native/toolkit/ui/tooltip";

export const TooltipContent = forwardRef<
  ElementRef<typeof ToolkitTooltipContent>,
  ComponentPropsWithoutRef<typeof ToolkitTooltipContent>
>((props, ref) => (
  <ToolkitTooltipContent
    {...props}
    {...useMailHouseSurface("tooltip")}
    ref={ref}
  />
));
TooltipContent.displayName = "TooltipContent";
