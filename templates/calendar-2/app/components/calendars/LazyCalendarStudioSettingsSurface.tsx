import { useT } from "@agent-native/core/client/i18n";
import { Skeleton } from "@/components/ui/skeleton";
import { Suspense, type ComponentProps } from "react";

import type { CalendarStudioSettingsSurface as CalendarStudioSettingsSurfaceType } from "@/components/calendars/CalendarStudioSettingsSurface";
import { preloadableLazy } from "@/components/calendars/preloadable-lazy";
import { handleSettingsEscape } from "@/components/settings/CalendarSettingsDialogTitle";
import { CalendarSettingsDialogFrame } from "@/components/settings/CalendarSettingsFrame";

export type CalendarStudioSettingsSurfaceProps = ComponentProps<
  typeof CalendarStudioSettingsSurfaceType
>;

const {
  Component: CalendarStudioSettingsSurfaceBody,
  preload: preloadCalendarStudioSettingsSurface,
} = preloadableLazy(() =>
  import("@/components/calendars/CalendarStudioSettingsSurface").then(
    (module) => module.CalendarStudioSettingsSurfaceBody,
  ),
);

export { preloadCalendarStudioSettingsSurface };

function CalendarStudioSettingsSurfaceSkeletonBody() {
  const t = useT();
  return (
    <div
      className="calendar-settings-surface-skeleton"
      role="status"
      aria-live="polite"
      aria-label={t("calendarStudio.preparingSettings")}
    >
      <div
        className="calendar-settings-surface-skeleton-sidebar"
        aria-hidden="true"
      >
        <Skeleton className="calendar-settings-surface-skeleton-title" />
        <Skeleton className="calendar-settings-surface-skeleton-nav" />
        <Skeleton className="calendar-settings-surface-skeleton-nav is-short" />
        <Skeleton className="calendar-settings-surface-skeleton-nav" />
        <Skeleton className="calendar-settings-surface-skeleton-nav is-short" />
      </div>
      <div
        className="calendar-settings-surface-skeleton-main"
        aria-hidden="true"
      >
        <Skeleton className="calendar-settings-surface-skeleton-heading" />
        <Skeleton className="calendar-settings-surface-skeleton-row" />
        <Skeleton className="calendar-settings-surface-skeleton-row" />
        <Skeleton className="calendar-settings-surface-skeleton-row is-short" />
      </div>
    </div>
  );
}

export { CalendarSettingsDialogFrame };
export function CalendarStudioSettingsSurfaceSkeleton({
  settingsPageTitle,
}: {
  settingsPageTitle?: string | undefined;
} = {}) {
  return (
    <CalendarSettingsDialogFrame settingsPageTitle={settingsPageTitle}>
      <CalendarStudioSettingsSurfaceSkeletonBody />
    </CalendarSettingsDialogFrame>
  );
}

export function LazyCalendarStudioSettingsSurface(
  props: CalendarStudioSettingsSurfaceProps,
) {
  const { settingsAgentOpen, onToggleAgent, settingsPageTitle } = props;
  return (
    <CalendarSettingsDialogFrame
      settingsPageTitle={settingsPageTitle}
      onEscapeKeyDown={(event) =>
        handleSettingsEscape(event, settingsAgentOpen, onToggleAgent)
      }
    >
      <Suspense fallback={<CalendarStudioSettingsSurfaceSkeletonBody />}>
        <CalendarStudioSettingsSurfaceBody {...props} />
      </Suspense>
    </CalendarSettingsDialogFrame>
  );
}
