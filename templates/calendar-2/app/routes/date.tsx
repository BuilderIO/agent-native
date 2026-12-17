import { useT } from "@agent-native/core/client/i18n";
import { sonnerToast } from "@/components/ui/sonner";
import { useContext, useEffect, useMemo } from "react";
import { Navigate, useLocation, useParams } from "react-router";

import { calendarLinkExplanation } from "@/lib/calendar-link-explanation";
import { parseCalendarAliasDateParts } from "@/lib/calendar-location-state";
import {
  calendarBoundaryHomeUrl,
  resolveCalendarRouteBoundary,
} from "@/lib/calendar-route-boundaries";
import { InitialLocation } from "@/lib/initial-location";

export default function DateRoute() {
  const location = useLocation();
  const t = useT();
  const initialLocation = useContext(InitialLocation);
  const params = useParams();
  const boundary = resolveCalendarRouteBoundary(location.pathname);
  const date = boundary ? null : parseCalendarAliasDateParts(params);
  // A path this catch-all cannot resolve used to fall through to Home with no explanation. Every
  // unresolved path should report why the link could not finish. `calendarLinkExplanation` maps
  // each branch to its reason and returns null for shapes this route never receives, so no
  // explanation is invented for them.
  const explanation = useMemo(
    () =>
      boundary || date ? null : calendarLinkExplanation(location.pathname),
    [boundary, date, location.pathname],
  );
  const explanationTitle = explanation?.titleKey;
  const explanationMessage = explanation?.messageKey;
  const explanationId = explanation?.id;
  useEffect(() => {
    if (!explanationId || !explanationTitle || !explanationMessage) return;
    sonnerToast.error(t(explanationTitle), {
      id: explanationId,
      description: t(explanationMessage),
    });
  }, [explanationId, explanationMessage, explanationTitle, t]);
  // Navigate restarts its effect if state changes while the destination loader is pending.
  const alignedState = useMemo(
    () => ({ ...location.state, forcePeriodStartDate: true }),
    [location.state],
  );
  if (boundary) {
    return (
      <Navigate
        to={calendarBoundaryHomeUrl(boundary, location.search)}
        replace
      />
    );
  }
  const search = new URLSearchParams(location.search);
  if (date) search.set("date", date);
  if (date && !params.day) search.set("view", "month");
  const query = search.toString();
  // A full-day link opened as the first page of a visit starts its week on that exact day, and goes
  // straight to the calendar so `/home` cannot drop the alignment. Inline cards keep the old route.
  const startOnDate =
    initialLocation &&
    date !== null &&
    Boolean(params.day) &&
    search.get("inlineCard") !== "1";
  return (
    <Navigate
      to={`${startOnDate ? "/" : "/home"}${query ? `?${query}` : ""}${location.hash}`}
      replace
      state={startOnDate ? alignedState : location.state}
    />
  );
}
