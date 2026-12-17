import { useT } from "@agent-native/core/client/i18n";
import { useOrg } from "@agent-native/core/client/org";
import { isSettingsPathname } from "@agent-native/toolkit/app/settings/shell";
import { readSettingsReturnPath } from "@agent-native/toolkit/app/settings/shell";
import { sonnerToast } from "@/components/ui/sonner";
import { calendarYearFromPath } from "@shared/calendar-year";
import { Suspense, useEffect, useRef } from "react";
import { Navigate, useLocation, useNavigate, useParams } from "react-router";

import { CalendarStudioSettingsSurfaceSkeleton } from "@/components/calendars/LazyCalendarStudioSettingsSurface";
import {
  hasCalendarStudioLoaded,
  LazyCalendarStudio,
} from "@/components/LazyCalendarStudio";
import {
  calendarSettingsEntryPath,
  calendarSettingsEntryState,
  calendarSettingsLegacyDestination,
  calendarSettingsPageTitleKey,
  calendarSettingsUnknownPath,
} from "@/components/settings/calendar-settings-paths";
import { preloadCalendarSettings } from "@/components/settings/calendar-settings-prefetch";
import { CalendarSettingsBootShell } from "@/components/settings/CalendarSettingsBootShell";
import { CalendarSettingsRoot as Dialog } from "@/components/settings/CalendarSettingsFrame";
import {
  LazyCalendarProfileSettingsEntry,
  preloadCalendarProfileSettingsEntry,
} from "@/components/settings/LazyCalendarProfileSettingsEntry";
import { CalendarInitialSkeleton } from "@/components/views/CalendarInitialSkeleton";
import { parseCalendarDateParts } from "@/lib/calendar-location-state";
import { useEventRouteDate } from "@/lib/use-event-route-date";

if (
  typeof window !== "undefined" &&
  /\/settings\/(?:calendar-profile|profile)$/.test(window.location.pathname)
) {
  void preloadCalendarProfileSettingsEntry().catch(() => undefined);
  void preloadCalendarSettings().catch(() => undefined);
}

export default function HomeRoute() {
  useEventRouteDate();
  const location = useLocation();
  const navigate = useNavigate();
  const params = useParams();
  const previousPathname = useRef(location.pathname);
  const previousSearchQuery = useRef(
    new URLSearchParams(location.search).get("q") ?? "",
  );
  useEffect(() => {
    const query = new URLSearchParams(location.search).get("q") ?? "";
    const wasPopulated = previousSearchQuery.current.length > 0;
    const leftSearch =
      previousPathname.current === "/search" && location.pathname !== "/search";
    previousPathname.current = location.pathname;
    previousSearchQuery.current = query;
    if (leftSearch) {
      document
        .querySelector<HTMLInputElement>(".calendar-right-search input")
        ?.blur();
    }
    if (location.pathname !== "/search" || !wasPopulated || query.length > 0) {
      return;
    }
    const frame = window.requestAnimationFrame(() => {
      document
        .querySelector<HTMLInputElement>(".calendar-right-search input")
        ?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [location.pathname, location.search]);
  const t = useT();
  const isDatePath = /^\/(?:week|day|month)(?:\/|$)/.test(location.pathname);
  const invalidDate = /^\/year\//.test(location.pathname)
    ? calendarYearFromPath(location.pathname) === null
    : isDatePath &&
      Boolean(
        params.year &&
        !parseCalendarDateParts(params, {
          allowRollover: /^\/day(?:\/|$)/.test(location.pathname),
        }),
      );
  // Every dated route handles an unparseable date in the path the same way, not only the week
  // route. The day, week, month and date views each reject a date they cannot parse, report
  // `openingDateFailed` with `invalidDate`, and then land on their default period. A silent
  // redirect is never an acceptable outcome.
  useEffect(() => {
    if (!invalidDate) return;
    sonnerToast.error(t("calendarStudio.openingDateFailed"), {
      id: "invalid-calendar-date",
      description: t("calendarStudio.invalidDate"),
    });
  }, [invalidDate, t]);
  const unknownSettingsPath = calendarSettingsUnknownPath(
    location.pathname,
    location.hash,
    location.search,
  );
  useEffect(() => {
    if (!unknownSettingsPath) return;
    sonnerToast.error(t("calendarStudio.routeNotFound"), {
      id: "unreadable-calendar-path",
      description: t("calendarStudio.invalidPath"),
    });
  }, [unknownSettingsPath, t]);
  // Older settings paths, plus the shared settings shortcut's own page id and
  // a bare `/settings`, resolve in the router so the modal never mounts on the
  // shell's default page for a path that names another one.
  const calendarAccount = location.pathname.match(
    /^\/settings\/calendar\/([^/]+)$/,
  );
  const destination = calendarAccount
    ? `/settings/calendar-account/${calendarAccount[1]}`
    : calendarSettingsLegacyDestination(
        location.pathname,
        location.hash,
        location.search,
      );

  const settingsRouteRequested =
    isSettingsPathname(location.pathname) ||
    location.pathname === "/change-email" ||
    Boolean(destination && isSettingsPathname(destination));
  const standaloneProfileSettings =
    location.pathname === "/settings/calendar-profile" &&
    !hasCalendarStudioLoaded();
  const settingsLoading = isSettingsPathname(location.pathname) ? (
    <CalendarSettingsBootShell pathname={location.pathname} />
  ) : undefined;
  const profileSettingsPathActive =
    location.pathname === "/settings/calendar-profile" ||
    destination === "/settings/calendar-profile";
  useOrg({ enabled: settingsRouteRequested });
  const profileSettingsPageTitle = t(
    calendarSettingsPageTitleKey(location.pathname, {
      hash: location.hash,
      search: location.search,
    }),
    { defaultValue: "Profile settings" },
  );
  if (
    typeof window !== "undefined" &&
    settingsRouteRequested &&
    !standaloneProfileSettings
  ) {
    void preloadCalendarSettings().catch(() => undefined);
    if (profileSettingsPathActive) {
      void import("@/components/settings/CalendarProfileSettingsEntry").catch(
        () => undefined,
      );
    }
  }

  if (invalidDate || unknownSettingsPath) {
    return <Navigate to="/home" replace />;
  }

  if (location.pathname === "/change-email") {
    return <Navigate to="/settings/calendar-profile" replace />;
  }

  if (destination) {
    return (
      <Navigate
        replace
        state={
          calendarSettingsEntryPath(location.pathname)
            ? calendarSettingsEntryState()
            : undefined
        }
        to={`${destination}${location.search}${location.hash}`}
      />
    );
  }

  return (
    <>
      {standaloneProfileSettings ? (
        <CalendarInitialSkeleton />
      ) : (
        <LazyCalendarStudio
          suppressSettingsSurface={false}
          loading={settingsLoading}
        />
      )}
      {standaloneProfileSettings ? (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) {
              void navigate(readSettingsReturnPath() ?? "/home", {
                replace: true,
              });
            }
          }}
        >
          <Suspense
            fallback={
              <CalendarStudioSettingsSurfaceSkeleton
                settingsPageTitle={profileSettingsPageTitle}
              />
            }
          >
            <LazyCalendarProfileSettingsEntry
              settingsPageTitle={profileSettingsPageTitle}
            />
          </Suspense>
        </Dialog>
      ) : null}
    </>
  );
}
