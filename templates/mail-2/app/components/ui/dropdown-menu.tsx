import {
  DropdownMenuContent as ToolkitDropdownMenuContent,
  DropdownMenuSubContent as ToolkitDropdownMenuSubContent,
} from "@agent-native/toolkit/ui/dropdown-menu";
import {
  forwardRef,
  type ComponentPropsWithoutRef,
  type ElementRef,
} from "react";

import { useMailHouseSurface } from "../../house/mail-house";

export * from "@agent-native/toolkit/ui/dropdown-menu";

export const DropdownMenuContent = forwardRef<
  ElementRef<typeof ToolkitDropdownMenuContent>,
  ComponentPropsWithoutRef<typeof ToolkitDropdownMenuContent>
>((props, ref) => (
  <ToolkitDropdownMenuContent
    {...props}
    {...useMailHouseSurface("menu")}
    ref={ref}
  />
));
DropdownMenuContent.displayName = "DropdownMenuContent";

export const DropdownMenuSubContent = forwardRef<
  ElementRef<typeof ToolkitDropdownMenuSubContent>,
  ComponentPropsWithoutRef<typeof ToolkitDropdownMenuSubContent>
>((props, ref) => (
  <ToolkitDropdownMenuSubContent
    {...props}
    {...useMailHouseSurface("menu")}
    ref={ref}
  />
));
DropdownMenuSubContent.displayName = "DropdownMenuSubContent";
