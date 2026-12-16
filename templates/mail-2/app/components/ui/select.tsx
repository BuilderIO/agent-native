import { SelectContent as ToolkitSelectContent } from "@agent-native/toolkit/ui/select";
import {
  forwardRef,
  type ComponentPropsWithoutRef,
  type ElementRef,
} from "react";

import { useMailHouseSurface } from "../../house/mail-house";

export * from "@agent-native/toolkit/ui/select";

export const SelectContent = forwardRef<
  ElementRef<typeof ToolkitSelectContent>,
  ComponentPropsWithoutRef<typeof ToolkitSelectContent>
>((props, ref) => (
  <ToolkitSelectContent
    {...props}
    {...useMailHouseSurface("select")}
    ref={ref}
  />
));
SelectContent.displayName = "SelectContent";
