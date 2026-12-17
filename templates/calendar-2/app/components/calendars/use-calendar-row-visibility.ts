import type { CalendarSource } from "@shared/types";
import { useState } from "react";

import { isFailureReported } from "@/lib/reported-failure";

import { sameCalendarVisibilityGroup } from "./calendar-visibility-group";

export function useCalendarRowVisibility(
  allCalendars: CalendarSource[],
  onCalendarVisibilityChange: (
    calendar: CalendarSource,
    options: { exclusive: boolean; showAll?: boolean },
  ) => void | Promise<void>,
  reportError: (error: unknown) => void,
) {
  const onError = (error: unknown) => {
    if (!isFailureReported(error)) reportError(error);
  };
  const [exclusiveVisibility, setExclusiveVisibility] = useState<{
    calendarId: string;
    visibilityByCalendarId: ReadonlyMap<string, boolean>;
    showAll: boolean;
  } | null>(null);
  const [restoringVisibilityCalendarId, setRestoringVisibilityCalendarId] =
    useState<string | null>(null);
  const forCalendar = (calendar: CalendarSource) => {
    const visibilityGroupCalendars = allCalendars.filter((item) =>
      sameCalendarVisibilityGroup(item, calendar),
    );
    const visibleCalendars = allCalendars.filter((item) => item.visible);
    const canShowOnlyCalendar =
      allCalendars.length > 1 &&
      (visibleCalendars.length > 1 || visibleCalendars[0]?.id !== calendar.id);
    const restoresPreviousVisibility =
      exclusiveVisibility?.calendarId === calendar.id;
    const exclusiveActionLabel:
      | "restoreVisibility"
      | "showOnlyCalendar"
      | "showEveryCalendar" = restoresPreviousVisibility
      ? "restoreVisibility"
      : canShowOnlyCalendar
        ? "showOnlyCalendar"
        : "showEveryCalendar";
    const toggleExclusiveVisibility = async () => {
      if (restoringVisibilityCalendarId !== null) return;

      if (restoresPreviousVisibility) {
        const previousVisibility = exclusiveVisibility.visibilityByCalendarId;
        setRestoringVisibilityCalendarId(calendar.id);
        try {
          const results = await Promise.allSettled(
            visibilityGroupCalendars.map(async (item) => {
              const wasVisible = previousVisibility.get(item.id);
              const matchesExclusiveState =
                item.visible ===
                (exclusiveVisibility.showAll ||
                  item.id === exclusiveVisibility.calendarId);
              if (
                wasVisible !== undefined &&
                item.visible !== wasVisible &&
                matchesExclusiveState
              ) {
                await onCalendarVisibilityChange(item, {
                  exclusive: false,
                });
              }
            }),
          );
          const failure = results.find(
            (result) => result.status === "rejected",
          );
          if (failure?.status === "rejected") onError(failure.reason);
          else setExclusiveVisibility(null);
        } finally {
          setRestoringVisibilityCalendarId(null);
        }
        return;
      }

      if (canShowOnlyCalendar) {
        setExclusiveVisibility({
          calendarId: calendar.id,
          visibilityByCalendarId: new Map(
            visibilityGroupCalendars.map((item) => [item.id, item.visible]),
          ),
          showAll: false,
        });
        try {
          await onCalendarVisibilityChange(calendar, {
            exclusive: true,
          });
        } catch (error) {
          setExclusiveVisibility(null);
          onError(error);
        }
        return;
      }

      setExclusiveVisibility({
        calendarId: calendar.id,
        visibilityByCalendarId: new Map(
          visibilityGroupCalendars.map((item) => [item.id, item.visible]),
        ),
        showAll: true,
      });
      setRestoringVisibilityCalendarId(calendar.id);
      try {
        const results = await Promise.allSettled(
          visibilityGroupCalendars
            .filter((item) => !item.visible)
            .map(async (item) =>
              onCalendarVisibilityChange(item, {
                exclusive: false,
                showAll: true,
              }),
            ),
        );
        const failure = results.find((result) => result.status === "rejected");
        if (failure?.status === "rejected") onError(failure.reason);
      } finally {
        setRestoringVisibilityCalendarId(null);
      }
    };
    return { exclusiveActionLabel, toggleExclusiveVisibility };
  };
  return {
    forCalendar,
    restoringVisibilityCalendarId,
    clear: () => setExclusiveVisibility(null),
  };
}
export type CalendarRowVisibility = ReturnType<typeof useCalendarRowVisibility>;
