import { actionErrorMessage } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { sonnerToast } from "@/components/ui/sonner";
import type {
  CalendarColor,
  CalendarPayload,
  CalendarSource,
} from "@shared/types";
import type { QueryClient } from "@tanstack/react-query";
import type { Dispatch, SetStateAction } from "react";

import { markCalendarEventWindowIncomplete } from "@/lib/calendar-event-window";

type ColorWriteQueue = {
  confirmed: CalendarColor;
  tail: Promise<void>;
  pending: number;
};

const colorQueues = new WeakMap<QueryClient, Map<string, ColorWriteQueue>>();

export function createCalendarColorController({
  queryClient,
  updateCalendar,
  setMutationError,
  t,
  reconnect,
}: {
  queryClient: QueryClient;
  updateCalendar: (input: {
    operation: "update";
    calendarId: string;
    color: CalendarColor;
  }) => Promise<unknown>;
  setMutationError: Dispatch<SetStateAction<string | null>>;
  t: ReturnType<typeof useT>;
  reconnect?: (connectionId: string) => void;
}) {
  const changeCalendarColor = async (
    calendar: CalendarSource,
    color: CalendarColor,
  ) => {
    if (calendar.color === color) return;

    setMutationError(null);
    let queues = colorQueues.get(queryClient);
    if (!queues) {
      queues = new Map();
      colorQueues.set(queryClient, queues);
    }
    let queue = queues.get(calendar.id);
    if (!queue) {
      queue = {
        confirmed: calendar.color,
        tail: Promise.resolve(),
        pending: 0,
      };
      queues.set(calendar.id, queue);
    }
    const activeQueue = queue;
    const predecessor = activeQueue.tail;
    let release!: () => void;
    activeQueue.tail = new Promise<void>((resolve) => {
      release = resolve;
    });
    activeQueue.pending += 1;
    const queryKey = ["action", "list-events"] as const;
    const previousQueries = queryClient.getQueriesData<CalendarPayload>({
      queryKey,
    });
    queryClient.setQueriesData<CalendarPayload>({ queryKey }, (current) =>
      current
        ? {
            ...current,
            calendars: current.calendars.map((item) =>
              item.id === calendar.id ? { ...item, color } : item,
            ),
            events: current.events.map((event) =>
              event.calendarId === calendar.id
                ? { ...event, calendarColor: color }
                : event,
            ),
          }
        : current,
    );

    try {
      await predecessor;
      await updateCalendar({
        operation: "update",
        calendarId: calendar.id,
        color,
      });
      activeQueue.confirmed = color;
    } catch (error) {
      for (const [key, data] of previousQueries) {
        if (data !== undefined) {
          queryClient.setQueryData<CalendarPayload>(key, (current) => {
            if (!current) return current;
            return markCalendarEventWindowIncomplete({
              ...current,
              calendars: current.calendars.map((item) =>
                activeQueue.pending === 1 &&
                item.id === calendar.id &&
                item.color === color
                  ? { ...item, color: activeQueue.confirmed }
                  : item,
              ),
              events: current.events.map((event) => {
                return activeQueue.pending === 1 &&
                  event.calendarId === calendar.id &&
                  event.calendarColor === color
                  ? { ...event, calendarColor: activeQueue.confirmed }
                  : event;
              }),
            });
          });
        }
      }
      const detail = actionErrorMessage(error);
      setMutationError(detail ?? t("calendarStudio.changeFailed"));
      const permissionMissing =
        typeof error === "object" &&
        error !== null &&
        "errorCode" in error &&
        error.errorCode === "google_calendar_color_scope_missing";
      const connectionId = calendar.connectionId;
      sonnerToast.error(
        permissionMissing
          ? t("calendarStudio.calendarColorPermissionMissing")
          : t("calendarStudio.changeFailed"),
        permissionMissing
          ? reconnect && connectionId
            ? {
                action: {
                  label: t("calendarStudio.reconnectGoogleCalendar"),
                  onClick: () => reconnect(connectionId),
                },
              }
            : {}
          : detail
            ? { description: detail }
            : {},
      );
    } finally {
      activeQueue.pending -= 1;
      if (activeQueue.pending === 0) queues.delete(calendar.id);
      release();
    }
  };

  return changeCalendarColor;
}
