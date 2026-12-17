import { useT } from "@agent-native/core/client/i18n";

import { useConfirmation } from "@/components/house/dialogs";

export function CalendarRemoveFromListDialog({
  open,
  calendarTitle,
  localCalendar = false,
  pending = false,
  onOpenChange,
  onConfirm,
}: {
  open: boolean;
  calendarTitle: string;
  localCalendar?: boolean;
  pending?: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}) {
  const t = useT();
  const {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
  } = useConfirmation();
  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t("calendarStudio.removeCalendarDialogTitle", {
              product: t("calendarStudio.appName", {
                defaultValue: "Calendar",
              }),
            })}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {t(
              localCalendar
                ? "calendarStudio.removeLocalCalendarDialogSubtitle"
                : "calendarStudio.removeCalendarDialogSubtitle",
              {
                title: calendarTitle,
                product: t("calendarStudio.appName", {
                  defaultValue: "Calendar",
                }),
              },
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>
            {t("calendarStudio.cancel")}
          </AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            disabled={pending}
            aria-busy={pending}
            onClick={(event) => {
              event.preventDefault();
              if (pending) return;
              onConfirm();
            }}
          >
            {t("calendarStudio.removeCalendarButton")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
