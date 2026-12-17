import { useT } from "@agent-native/core/client/i18n";
import { useEffect, useState } from "react";

import { useConfirmation } from "@/components/house/dialogs";

import { recurringScopeOptions } from "./calendar-recurring-scope";
import { CalendarRecurringScopeChoices } from "./CalendarRecurringScopeChoices";

export function CalendarRecurringMoveDialog({
  open,
  title,
  dayChange,
  isHold,
  canMoveAll,
  canMoveFollowing,
  firstInstance = false,
  onOpenChange,
  onConfirm,
}: {
  open: boolean;
  title?: string | undefined;
  dayChange: boolean;
  isHold: boolean;
  canMoveAll: boolean;
  canMoveFollowing: boolean;
  firstInstance?: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (scope: "single" | "all" | "following") => void;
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
  const [scope, setScope] = useState<"single" | "all" | "following">("single");
  useEffect(() => {
    if (open) setScope("single");
  }, [open]);
  const options = recurringScopeOptions({
    dayChange,
    isHold,
    ownedBySelf: canMoveFollowing,
    seriesAddressable: canMoveAll,
    firstInstance,
  });
  const selectedScope =
    (scope === "all" && !options.all) ||
    (scope === "following" && !options.following)
      ? "single"
      : scope;
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {title && title.length > 0
              ? t("calendarStudio.editRepeatEventWithTitle", { title })
              : t("calendarStudio.editRepeatEvent")}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {options.all || options.following
              ? t("calendarStudio.moveSeriesScope")
              : t("calendarStudio.moveThisEventOnly")}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <CalendarRecurringScopeChoices
          value={selectedScope}
          onChange={setScope}
          all={options.all}
          following={options.following}
        />
        <AlertDialogFooter>
          <AlertDialogCancel>
            {t("calendarStudio.continueEditing")}
          </AlertDialogCancel>
          <AlertDialogAction onClick={() => onConfirm(selectedScope)}>
            {t("calendarStudio.saveMove")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
