import { preloadableLazy } from "@/components/calendars/preloadable-lazy";

export const {
  Component: LazyCalendarProfileSettingsEntry,
  preload: preloadCalendarProfileSettingsEntry,
} = preloadableLazy(() =>
  import("@/components/settings/CalendarProfileSettingsEntry").then(
    (module) => module.CalendarProfileSettingsEntry,
  ),
);
