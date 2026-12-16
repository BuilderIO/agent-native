import { SheetContent as ToolkitSheetContent } from "@agent-native/toolkit/ui/sheet";
import {
  forwardRef,
  type ComponentPropsWithoutRef,
  type ElementRef,
} from "react";

import { useMailHouseSurface } from "../../house/mail-house";

export * from "@agent-native/toolkit/ui/sheet";

export const SheetContent = forwardRef<
  ElementRef<typeof ToolkitSheetContent>,
  ComponentPropsWithoutRef<typeof ToolkitSheetContent>
>((props, ref) => (
  <ToolkitSheetContent {...props} {...useMailHouseSurface("sheet")} ref={ref} />
));
SheetContent.displayName = "SheetContent";
