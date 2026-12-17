import { DialogContent as ToolkitDialogContent } from "@agent-native/toolkit/ui/dialog";
import { cn } from "@agent-native/toolkit/utils";
import * as React from "react";

import { useCalendarHouseSurface } from "../house/kit";
import { useHouseScope } from "../house/surface";
import { CALENDAR_MODAL_LAYER } from "./modal-layer";

import "./modal-layer.css";

export * from "@agent-native/toolkit/ui/dialog";

export const DialogContent = React.forwardRef<
  React.ElementRef<typeof ToolkitDialogContent>,
  React.ComponentPropsWithoutRef<typeof ToolkitDialogContent>
>(({ className, overlayClassName, overlayStyle, style, ...props }, ref) => (
  <ToolkitDialogContent
    ref={ref}
    {...useHouseScope("dialogs")}
    {...useCalendarHouseSurface("dialog", "dialog.surface")}
    data-calendar-modal=""
    className={cn("rounded-xl overflow-hidden", className)}
    overlayClassName={cn("calendar-reference-modal-dim", overlayClassName)}
    overlayStyle={{ zIndex: CALENDAR_MODAL_LAYER, ...overlayStyle }}
    style={{ zIndex: CALENDAR_MODAL_LAYER, ...style }}
    {...props}
  />
));
DialogContent.displayName = "DialogContent";
