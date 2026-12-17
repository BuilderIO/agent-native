import { PopoverContent as ToolkitPopoverContent } from "@agent-native/toolkit/ui/popover";
import * as React from "react";

import { useCalendarHouseSurface } from "../house/kit";
import { useHouseScope } from "../house/surface";

export {
  Popover,
  PopoverAnchor,
  PopoverTrigger,
} from "@agent-native/toolkit/ui/popover";

export const PopoverContent = React.forwardRef<
  React.ElementRef<typeof ToolkitPopoverContent>,
  React.ComponentPropsWithoutRef<typeof ToolkitPopoverContent>
>((props, ref) => (
  <ToolkitPopoverContent
    ref={ref}
    {...useHouseScope("dialogs")}
    {...useCalendarHouseSurface("popover", "popover.surface")}
    {...props}
  />
));
PopoverContent.displayName = "PopoverContent";
