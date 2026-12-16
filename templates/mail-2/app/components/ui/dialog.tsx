import { DialogContent as ToolkitDialogContent } from "@agent-native/toolkit/ui/dialog";
import {
  forwardRef,
  type ComponentPropsWithoutRef,
  type ElementRef,
} from "react";

import { useMailHouseSurface } from "../../house/mail-house";

export * from "@agent-native/toolkit/ui/dialog";

export const DialogContent = forwardRef<
  ElementRef<typeof ToolkitDialogContent>,
  ComponentPropsWithoutRef<typeof ToolkitDialogContent>
>((props, ref) => (
  <ToolkitDialogContent
    {...props}
    {...useMailHouseSurface("dialog")}
    ref={ref}
  />
));
DialogContent.displayName = "DialogContent";
