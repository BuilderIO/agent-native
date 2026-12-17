import type { CalendarViewSettings } from "@shared/calendar-view-settings";
import { forwardRef, useImperativeHandle, type RefObject } from "react";

import { useCalendarActionMutation } from "@/components/calendars/useCalendarActionMutation";

export class CalendarSettingsWriteCancelledError extends Error {
  constructor() {
    super("Calendar settings owner is unavailable.");
    this.name = "CalendarSettingsWriteCancelledError";
  }
}

export interface CalendarViewSettingsMutationHandle {
  ownerEmail: string | null;
  mutateAsync: (
    patch: Partial<CalendarViewSettings>,
  ) => Promise<CalendarViewSettings>;
}

export const CalendarViewSettingsMutationController = forwardRef<
  CalendarViewSettingsMutationHandle,
  {
    ownerEmail: string | null;
    owner: { email: string | null };
    ownerRef: RefObject<{ email: string | null }>;
    activeRef: RefObject<boolean>;
  }
>(function CalendarViewSettingsMutationController(
  { ownerEmail, owner, ownerRef, activeRef },
  ref,
) {
  const { mutateAsync } = useCalendarActionMutation<
    CalendarViewSettings,
    Partial<CalendarViewSettings>
  >("update-calendar-view-settings", {
    scope: { id: `calendar-view-settings:${ownerEmail}` },
    skipActionQueryInvalidation: true,
    // A preference write is not a calendar-data edit, so maintenance only
    // detects its 503; it does not refuse the write.
    blockWhenInMaintenance: false,
    headers: () => {
      if (!activeRef.current || ownerRef.current !== owner) {
        throw new CalendarSettingsWriteCancelledError();
      }
      return undefined;
    },
  });
  useImperativeHandle(ref, () => ({ ownerEmail, mutateAsync }), [
    ownerEmail,
    mutateAsync,
  ]);
  return null;
});
