import {
  DropdownMenuContent as ToolkitDropdownMenuContent,
  DropdownMenuSubContent as ToolkitDropdownMenuSubContent,
} from "@agent-native/toolkit/ui/dropdown-menu";
import * as React from "react";

import { useCalendarHouseSurface } from "../house/kit";
import { useHouseScope } from "../house/surface";

export {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@agent-native/toolkit/ui/dropdown-menu";

export const DropdownMenuContent = React.forwardRef<
  React.ElementRef<typeof ToolkitDropdownMenuContent>,
  React.ComponentPropsWithoutRef<typeof ToolkitDropdownMenuContent>
>((props, ref) => (
  <ToolkitDropdownMenuContent
    ref={ref}
    {...useHouseScope("dialogs")}
    {...useCalendarHouseSurface("menu", "menu.surface")}
    {...props}
  />
));
DropdownMenuContent.displayName = "DropdownMenuContent";

export const DropdownMenuSubContent = React.forwardRef<
  React.ElementRef<typeof ToolkitDropdownMenuSubContent>,
  React.ComponentPropsWithoutRef<typeof ToolkitDropdownMenuSubContent>
>((props, ref) => (
  <ToolkitDropdownMenuSubContent
    ref={ref}
    {...useHouseScope("dialogs")}
    {...useCalendarHouseSurface("menu", "menu.surface")}
    {...props}
  />
));
DropdownMenuSubContent.displayName = "DropdownMenuSubContent";
