import { useCallback } from "react";
import { useLocation, useNavigate } from "react-router";

import type { CalendarShortcutSectionId } from "./shortcut-catalog";

export function useShortcutHelpRoute() {
  const location = useLocation();
  const navigate = useNavigate();
  const routeOpen = /^\/shortcuts\/?$/.test(location.pathname);
  const state = location.state as {
    alignWeekDate?: string | null;
    settingsReturnPath?: string;
    initialSection?: CalendarShortcutSectionId;
  } | null;
  const alignWeekDate = state?.alignWeekDate;
  const settingsReturnPath = state?.settingsReturnPath;
  const closeRoute = useCallback(() => {
    if (settingsReturnPath) {
      void navigate(settingsReturnPath, { replace: true });
      return;
    }
    const params = new URLSearchParams(location.search);
    params.delete("eventId");
    const query = params.toString();
    if (alignWeekDate) {
      void navigate(`/${query ? `?${query}` : ""}`, {
        replace: true,
        state: { alignWeekDate },
      });
      return;
    }
    navigate(`/home${query ? `?${query}` : ""}`, { replace: true });
  }, [alignWeekDate, location.search, navigate, settingsReturnPath]);
  return { routeOpen, closeRoute, initialSection: state?.initialSection };
}
