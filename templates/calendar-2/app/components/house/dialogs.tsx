import { useT } from "@agent-native/core/client/i18n";
import * as Confirm from "@/components/ui/base-ui/alert-dialog";
import * as Design from "@/components/ui/base-ui/dialog";
import { useRef, type ReactNode } from "react";

import * as OriginalAlert from "@/components/ui/alert-dialog";
import * as Original from "@/components/ui/dialog";
import { CALENDAR_MODAL_LAYER } from "@/components/ui/modal-layer";

import { useIsHouseSkin, useCalendarHouseSurface } from "./kit";

function allowDefaultFocus(handler: (event: Event) => void) {
  const event = new Event("autofocus", { cancelable: true });
  handler(event);
  return !event.defaultPrevented;
}

const layer = { zIndex: CALENDAR_MODAL_LAYER };
type PanelProps = {
  children: ReactNode;
  className?: string;
  hideClose?: boolean;
  closeLabel?: string;
  onCloseAutoFocus?: (event: Event) => void;
  onOpenAutoFocus?: (event: Event) => void;
  motion?: NonNullable<
    React.ComponentProps<typeof Design.DialogPopup>["motion"]
  >;
  finalFocus?: React.RefObject<HTMLButtonElement | null>;
  "aria-describedby"?: string | undefined;
};
function FormPopup({
  className,
  children,
  hideClose,
  closeLabel,
  onCloseAutoFocus,
  onOpenAutoFocus,
  ...props
}: PanelProps) {
  const t = useT();
  const surface = useCalendarHouseSurface("dialog", "dialog.surface");
  return (
    <Design.DialogPopup
      {...props}
      {...surface}
      data-calendar-modal=""
      data-app-theme="design"
      backdropStyle={layer}
      style={layer}
      showClose={!hideClose}
      closeLabel={closeLabel ?? t("calendarStudio.close")}
      {...(onCloseAutoFocus && {
        finalFocus: () => allowDefaultFocus(onCloseAutoFocus),
      })}
      {...(onOpenAutoFocus && {
        initialFocus: () => allowDefaultFocus(onOpenAutoFocus),
      })}
      className={className}
    >
      {children}
    </Design.DialogPopup>
  );
}

const houseDialog = { ...Design, DialogContent: FormPopup };
export function useFormDialog() {
  return useIsHouseSkin() ? houseDialog : Original;
}

function ConfirmationPopup({
  children,
  ...props
}: {
  children: ReactNode;
  "aria-describedby"?: string | undefined;
}) {
  const surface = useCalendarHouseSurface("alert", "dialog.surface");
  const popup = useRef<HTMLDivElement>(null);
  return (
    <Confirm.AlertDialogPopup
      {...surface}
      {...props}
      data-calendar-confirmation=""
      data-app-theme="design"
      backdropStyle={layer}
      style={layer}
      ref={popup}
      initialFocus={() =>
        popup.current?.querySelector<HTMLElement>(
          ".alert-dialog-footer button:not(:disabled)",
        ) ?? true
      }
    >
      {children}
    </Confirm.AlertDialogPopup>
  );
}

function Confirmation({
  open,
  onOpenChange,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}) {
  return (
    <Confirm.AlertDialog
      open={open}
      onOpenChange={(next, details) => {
        // Calendar's async actions prevent the close until the write succeeds.
        if (
          details.reason === "close-press" &&
          details.event.defaultPrevented
        ) {
          details.cancel();
          return;
        }
        onOpenChange(next);
      }}
    >
      {children}
    </Confirm.AlertDialog>
  );
}

const houseConfirmation = {
  ...Confirm,
  AlertDialogAction: ({
    variant,
    ...props
  }: Pick<
    React.ComponentProps<typeof OriginalAlert.AlertDialogAction>,
    "children" | "className" | "onClick" | "disabled" | "variant" | "aria-label"
  >) => (
    <Confirm.AlertDialogAction
      {...(variant === "destructive" ? { color: "danger" as const } : {})}
      {...props}
    />
  ),
  AlertDialog: Confirmation,
  AlertDialogContent: ConfirmationPopup,
};
export function useConfirmation() {
  return useIsHouseSkin() ? houseConfirmation : OriginalAlert;
}
