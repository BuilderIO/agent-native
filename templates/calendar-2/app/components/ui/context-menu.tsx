import {
  ContextMenuContent as ToolkitContextMenuContent,
  ContextMenuSubContent as ToolkitContextMenuSubContent,
} from "@agent-native/toolkit/ui/context-menu";
import * as React from "react";

import { useCalendarHouseSurface } from "../house/kit";
import { useHouseScope } from "../house/surface";

export {
  ContextMenu,
  ContextMenuCheckboxItem,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuPortal,
  ContextMenuRadioGroup,
  ContextMenuRadioItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuSub,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from "@agent-native/toolkit/ui/context-menu";

export const ContextMenuContent = React.forwardRef<
  React.ElementRef<typeof ToolkitContextMenuContent>,
  React.ComponentPropsWithoutRef<typeof ToolkitContextMenuContent>
>((props, ref) => (
  <ToolkitContextMenuContent
    ref={ref}
    {...useHouseScope("dialogs")}
    {...useCalendarHouseSurface("menu", "menu.surface")}
    {...props}
  />
));
ContextMenuContent.displayName = "ContextMenuContent";

export const ContextMenuSubContent = React.forwardRef<
  React.ElementRef<typeof ToolkitContextMenuSubContent>,
  React.ComponentPropsWithoutRef<typeof ToolkitContextMenuSubContent>
>((props, ref) => (
  <ToolkitContextMenuSubContent
    ref={ref}
    {...useHouseScope("dialogs")}
    {...useCalendarHouseSurface("menu", "menu.surface")}
    {...props}
  />
));
ContextMenuSubContent.displayName = "ContextMenuSubContent";
