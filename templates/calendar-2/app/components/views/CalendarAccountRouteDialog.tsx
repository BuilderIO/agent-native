import { useEffect, useRef } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";

import { calendarSettingsPathForSection } from "@/components/settings/calendar-settings-paths";
import { CALENDAR_ACCOUNT_CONNECTION_COMPLETE_EVENT } from "@/lib/calendar-account-connection-complete";
import { isAddAccountPath } from "@/lib/calendar-add-account-return";
import type { GoogleConnectUnavailable } from "@/lib/calendar-google-connect";
import { readCalendarLocation } from "@/lib/calendar-location-state";

import { CalendarAccountDialog } from "./CalendarStudioViews";

export function CalendarAccountRouteDialog({
  open,
  suppressed = false,
  inPlace = false,
  onOpenChange,
  onAddGoogle,
  connectFailure = null,
}: {
  open: boolean;
  suppressed?: boolean;
  inPlace?: boolean;
  onOpenChange: (open: boolean) => void;
  onAddGoogle: () => void;
  connectFailure?: GoogleConnectUnavailable | null;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const routeOpen = isAddAccountPath(location.pathname);
  const routeSearch = location.search;
  const returnTo = (location.state as { returnTo?: string } | null)?.returnTo;
  const settingsReturnTo =
    returnTo === "/settings" || returnTo?.startsWith("/settings/")
      ? returnTo
      : calendarSettingsPathForSection("general");

  // Opening the dialog moves the URL to its own route, so the dialog can be linked and Back closes it.
  const openHandled = useRef(false);
  useEffect(() => {
    if (!open) {
      openHandled.current = false;
      return;
    }
    if (inPlace || suppressed || routeOpen || openHandled.current) return;
    openHandled.current = true;
    const fromSettings =
      location.pathname === "/settings" ||
      location.pathname.startsWith("/settings/");
    const viewed = readCalendarLocation(location.pathname, location.search);
    const params = new URLSearchParams();
    if (fromSettings) params.set("from", "settings");
    if (viewed.date) params.set("date", viewed.date);
    if (viewed.view) params.set("view", viewed.view);
    const query = params.toString();
    navigate(`/add-calendar-account${query ? `?${query}` : ""}`, {
      replace: fromSettings,
      state: { returnTo: `${location.pathname}${location.search}` },
    });
  }, [
    location.pathname,
    location.search,
    navigate,
    inPlace,
    open,
    routeOpen,
    suppressed,
  ]);

  useEffect(() => {
    if (routeOpen && open) onOpenChange(false);
  }, [onOpenChange, open, routeOpen]);

  useEffect(() => {
    // The popup's completion message closes the dialog through the routed close
    // below, so the account route navigates away instead of staying mounted
    // while only the parent's local open flag flips false.
    const handle = () => {
      onOpenChange(false);
      if (!isAddAccountPath(location.pathname)) return;
      const params = new URLSearchParams(routeSearch);
      const from = params.get("from");
      const accountId = params.get("accountId");
      const destination =
        from === "settings"
          ? settingsReturnTo
          : from === "calendarAccountSettings" && accountId
            ? `/settings/calendar-account/${encodeURIComponent(accountId)}`
            : (returnTo ?? "/home");
      navigate(destination, { replace: true });
    };
    window.addEventListener(CALENDAR_ACCOUNT_CONNECTION_COMPLETE_EVENT, handle);
    return () =>
      window.removeEventListener(
        CALENDAR_ACCOUNT_CONNECTION_COMPLETE_EVENT,
        handle,
      );
  }, [
    location.pathname,
    navigate,
    onOpenChange,
    returnTo,
    routeSearch,
    settingsReturnTo,
  ]);

  return (
    <CalendarAccountDialog
      open={!suppressed && (open || routeOpen)}
      onOpenChange={(nextOpen) => {
        onOpenChange(nextOpen);
        if (nextOpen || !routeOpen) return;
        const from = searchParams.get("from");
        const accountId = searchParams.get("accountId");
        const destination =
          from === "settings"
            ? settingsReturnTo
            : from === "calendarAccountSettings" && accountId
              ? `/settings/calendar-account/${encodeURIComponent(accountId)}`
              : (returnTo ?? "/home");
        navigate(destination, {
          replace:
            from === "settings" ||
            (from === "calendarAccountSettings" && Boolean(accountId)),
        });
      }}
      onAddGoogle={onAddGoogle}
      connectFailure={connectFailure}
    />
  );
}
