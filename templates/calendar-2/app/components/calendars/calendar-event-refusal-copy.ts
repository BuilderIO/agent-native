import type { useT } from "@agent-native/core/client/i18n";

type Translate = ReturnType<typeof useT>;

export type CalendarEventRefusalToast = {
  id: string;
  title: string;
  message: string;
};

/**
 * The warning shown when a delete is requested for a selection that carries nothing writable, so
 * the gesture is explained instead of silently doing nothing.
 */
export function calendarEventDeletionBlockedToast(
  translate: Translate,
  eventCount: number,
): CalendarEventRefusalToast {
  if (eventCount > 1) {
    return {
      id: "calendar-delete-blocked",
      title: translate("calendarStudio.eventsCannotBeDeleted"),
      message: translate("calendarStudio.noPermissionToEditEvents", {
        count: eventCount,
      }),
    };
  }
  return {
    id: "calendar-delete-blocked",
    title: translate("calendarStudio.eventCannotBeDeleted"),
    message: translate("calendarStudio.noPermissionToEditEvent"),
  };
}

/**
 * The same explanation for a response-status change: a response shortcut on a selection whose
 * status cannot be changed shows "Response status can't be changed" plus the edit-permission line,
 * and changes nothing.
 */
export function calendarEventResponseStatusBlockedToast(
  translate: Translate,
  eventCount: number,
): CalendarEventRefusalToast {
  return {
    id: "calendar-response-status-blocked",
    title: translate("calendarStudio.responseStatusCannotBeChanged"),
    message:
      eventCount > 1
        ? translate("calendarStudio.noPermissionToEditEvents", {
            count: eventCount,
          })
        : translate("calendarStudio.noPermissionToEditEvent"),
  };
}
