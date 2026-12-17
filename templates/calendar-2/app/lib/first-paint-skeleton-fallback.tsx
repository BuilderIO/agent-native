import type { ReactNode } from "react";

import { GooglePermissionsPageFallback } from "@/components/GooglePermissionsPageFallback";
import { CalendarSettingsBootShell } from "@/components/settings/CalendarSettingsBootShell";
import { CalendarInitialSkeleton } from "@/components/views/CalendarInitialSkeleton";
import { isCalendarGridEntryPath } from "@/lib/calendar-location-state";

export function calendarClientOnlyFallback(
  pathname: string,
): ReactNode | undefined {
  if (pathname === "/google-permissions")
    return <GooglePermissionsPageFallback />;
  if (pathname === "/settings" || pathname.startsWith("/settings/"))
    return <CalendarSettingsBootShell pathname={pathname} />;
  if (isCalendarGridEntryPath(pathname, "")) return <CalendarInitialSkeleton />;
  return undefined;
}
