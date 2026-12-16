import {
  AlertDialogAction as ToolkitAlertDialogAction,
  AlertDialogCancel as ToolkitAlertDialogCancel,
  AlertDialogContent as ToolkitAlertDialogContent,
} from "@agent-native/toolkit/ui/alert-dialog";
import {
  forwardRef,
  type ComponentPropsWithoutRef,
  type ElementRef,
} from "react";

import {
  useMailHouseButton,
  useMailHouseSurface,
} from "../../house/mail-house";

export * from "@agent-native/toolkit/ui/alert-dialog";

export const AlertDialogContent = forwardRef<
  ElementRef<typeof ToolkitAlertDialogContent>,
  ComponentPropsWithoutRef<typeof ToolkitAlertDialogContent>
>((props, ref) => (
  <ToolkitAlertDialogContent
    {...props}
    {...useMailHouseSurface("alert")}
    ref={ref}
  />
));
AlertDialogContent.displayName = "AlertDialogContent";

export const AlertDialogAction = forwardRef<
  ElementRef<typeof ToolkitAlertDialogAction>,
  ComponentPropsWithoutRef<typeof ToolkitAlertDialogAction>
>((props, ref) => (
  <ToolkitAlertDialogAction
    {...useMailHouseButton(props.variant ?? "default")}
    {...props}
    ref={ref}
  />
));
AlertDialogAction.displayName = "AlertDialogAction";

export const AlertDialogCancel = forwardRef<
  ElementRef<typeof ToolkitAlertDialogCancel>,
  ComponentPropsWithoutRef<typeof ToolkitAlertDialogCancel>
>((props, ref) => (
  <ToolkitAlertDialogCancel
    {...useMailHouseButton(props.variant ?? "outline")}
    {...props}
    ref={ref}
  />
));
AlertDialogCancel.displayName = "AlertDialogCancel";
