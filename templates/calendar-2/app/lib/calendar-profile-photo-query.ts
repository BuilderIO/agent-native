import type { QueryClient } from "@tanstack/react-query";

import {
  invalidatePersistedCalendarEventWindows,
  persistCalendarEventWindowsNow,
} from "./calendar-event-persistence";

export function calendarProfilePhotoQueryKey(sessionEmail: string | null) {
  return ["action", "get-profile-photo", {}, sessionEmail];
}

export function calendarProfilePhotoQueryOptions(
  isAuthenticated: boolean,
  sessionEmail: string | null,
) {
  return {
    enabled: isAuthenticated,
    queryKeyScope: [sessionEmail],
    staleTime: 0,
    batchRefetches: false,
  };
}

export function commitCalendarProfilePhoto(
  queryClient: QueryClient,
  sessionEmail: string | null,
  url: string | null,
): void {
  queryClient.setQueryData(calendarProfilePhotoQueryKey(sessionEmail), { url });
  invalidatePersistedCalendarEventWindows();
  persistCalendarEventWindowsNow();
}
