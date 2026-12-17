import { Kbd } from "@/components/ui/kbd";
import { sonnerToast } from "@/components/ui/sonner";
import { createElement, Fragment, type ReactNode } from "react";

type Translate = (key: string, options?: Record<string, unknown>) => string;

export type MonthViewRoadblockKind = "scheduling" | "meetWith";

/** Per-flow explanation of why month view blocks the action. */
export function monthViewRoadblockMessage(
  kind: MonthViewRoadblockKind,
  translate: Translate,
): string {
  return kind === "scheduling"
    ? translate("calendarStudio.schedulingInMonthView")
    : translate("calendarStudio.meetWithInMonthView");
}

/**
 * The "Change calendar view" message is not plain text: it joins "Display day", "week" and "month
 * with" with U+2009 thin spaces, then renders the D / W / M keys as `<kbd>` chips.
 */
export function changeCalendarViewMessageNode(translate: Translate): ReactNode {
  return createElement(
    Fragment,
    null,
    translate("calendarStudio.changeCalendarViewMessage"),
    " ",
    createElement(Kbd, null, "D"),
    " ",
    createElement(Kbd, null, "W"),
    " ",
    createElement(Kbd, null, "M"),
  );
}

/**
 * A month-view roadblock toast: an info toast explains that month view cannot
 * start the flow, and its primary "Show week view" action switches the grid to
 * Week and then teaches the D/W/M shortcuts with a second info toast.
 * `onShowWeekView` performs the switch.
 */
export function showMonthViewRoadblockToast({
  message,
  onShowWeekView,
  translate,
}: {
  message: string;
  onShowWeekView: () => void;
  translate: Translate;
}): void {
  sonnerToast(translate("calendarStudio.monthViewShowing"), {
    id: "calendar-month-view-roadblock",
    description: message,
    action: {
      label: translate("calendarStudio.showWeekView"),
      onClick: () => {
        onShowWeekView();
        sonnerToast(translate("calendarStudio.changeCalendarView"), {
          id: "calendar-change-view-hint",
          description: changeCalendarViewMessageNode(translate),
        });
      },
    },
  });
}
