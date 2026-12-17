import { AlertDialogContent as ToolkitAlertDialogContent } from "@agent-native/toolkit/ui/alert-dialog";
import { cn } from "@agent-native/toolkit/utils";
import * as React from "react";

import { useCalendarHouseSurface } from "../house/kit";
import { useHouseScope } from "../house/surface";
import { CALENDAR_MODAL_LAYER } from "./modal-layer";

import "./modal-layer.css";

export * from "@agent-native/toolkit/ui/alert-dialog";

// Confirmations sit on the same reference modal host as dialogs, so they get the same flat dim.
export const AlertDialogContent = React.forwardRef<
  React.ElementRef<typeof ToolkitAlertDialogContent>,
  React.ComponentPropsWithoutRef<typeof ToolkitAlertDialogContent>
>(({ className, overlayProps, style, ...props }, ref) => (
  <ToolkitAlertDialogContent
    ref={ref}
    {...useHouseScope("dialogs")}
    {...useCalendarHouseSurface("alert", "dialog.surface")}
    data-calendar-confirmation=""
    className={cn("rounded-xl overflow-hidden", className)}
    overlayProps={{
      ...overlayProps,
      className: cn("calendar-reference-modal-dim", overlayProps?.className),
      style: { zIndex: CALENDAR_MODAL_LAYER, ...overlayProps?.style },
    }}
    style={{ zIndex: CALENDAR_MODAL_LAYER, ...style }}
    {...props}
  />
));
AlertDialogContent.displayName = "AlertDialogContent";
