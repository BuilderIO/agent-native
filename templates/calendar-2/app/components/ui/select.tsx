import { SelectContent as ToolkitSelectContent } from "@agent-native/toolkit/ui/select";
import * as React from "react";

import { useCalendarHouseSurface } from "../house/kit";
import { useHouseScope } from "../house/surface";

export {
  Select,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectScrollDownButton,
  SelectScrollUpButton,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@agent-native/toolkit/ui/select";

export const SelectContent = React.forwardRef<
  React.ElementRef<typeof ToolkitSelectContent>,
  React.ComponentPropsWithoutRef<typeof ToolkitSelectContent>
>((props, ref) => (
  <ToolkitSelectContent
    ref={ref}
    {...useHouseScope("dialogs")}
    {...useCalendarHouseSurface("select", "menu.surface")}
    {...props}
  />
));
SelectContent.displayName = "SelectContent";
