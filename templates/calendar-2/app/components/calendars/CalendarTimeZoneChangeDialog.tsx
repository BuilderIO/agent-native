import { useOptionalLocale, useT } from "@agent-native/core/client/i18n";

import {
  buildZoneEntry,
  zoneFullTitle,
} from "@/components/calendar-time-zones";
import { useConfirmation } from "@/components/house/dialogs";
import { calendarPreferredLocale } from "@/lib/calendar-dates";

export function CalendarTimeZoneChangeDialog({
  prompt,
  onResolve,
}: {
  prompt: { previousTimeZoneId: string; currentTimeZoneId: string } | null;
  onResolve: (choice: "keep" | "disable" | "change") => void;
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
  const locale = useOptionalLocale()?.locale ?? calendarPreferredLocale();
  const currentTimeZoneLabel = prompt
    ? zoneFullTitle(
        buildZoneEntry(prompt.currentTimeZoneId, new Date(), locale),
      )
    : null;
  return (
    <AlertDialog
      open={prompt !== null}
      onOpenChange={(open) => {
        if (!open) onResolve("keep");
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t("calendarStudio.systemTimeZoneChangedTitle", {
              defaultValue: "Switch to the new time zone?",
            })}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {currentTimeZoneLabel
              ? t("calendarStudio.systemTimeZoneChangedDescription", {
                  defaultValue:
                    "Your system time changed to “{{currentTimeZoneId}}”.",
                  currentTimeZoneId: currentTimeZoneLabel,
                })
              : null}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel
            onClick={(event) => {
              event.preventDefault();
              onResolve("keep");
            }}
          >
            {t("calendarStudio.keepCurrentTimeZone", {
              defaultValue: "Don’t change",
            })}
          </AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={(event) => {
              event.preventDefault();
              onResolve("disable");
            }}
          >
            {t("calendarStudio.disableSystemTimeZonePrompts", {
              defaultValue: "Never",
            })}
          </AlertDialogAction>
          <AlertDialogAction
            onClick={(event) => {
              event.preventDefault();
              onResolve("change");
            }}
          >
            {t("calendarStudio.useSystemTimeZone", {
              defaultValue: "Change time zone",
            })}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
