type SelectedEventLookup = {
  status: "pending" | "error" | "success";
  eventId?: string | undefined;
  outcome?: "found" | "cancelled" | "not-found" | undefined;
};

/**
 * Whether the event the URL names was on screen and has since been deleted elsewhere (the agent,
 * another surface). Only an answered single-event read counts: a read that is pending, failed or
 * paused says nothing, and an event that was never shown (outside the loaded range, a stale link)
 * is not a deletion either.
 */
export function selectedEventVanished(input: {
  selectedEventId: string | undefined;
  lastShownEventId: string | undefined;
  lookup: SelectedEventLookup;
}): boolean {
  const { selectedEventId, lastShownEventId, lookup } = input;
  if (!selectedEventId || lastShownEventId !== selectedEventId) return false;
  if (lookup.status !== "success" || lookup.eventId !== selectedEventId)
    return false;
  return lookup.outcome === "cancelled" || lookup.outcome === "not-found";
}

export type SelectedEventRailState = "error" | "loading" | "not-found" | "none";

export function isUnreadableEventId(eventId: string | undefined): boolean {
  return eventId?.includes("\0") ?? false;
}

export function selectedEventRailState(input: {
  selectedEventId: string | undefined;
  hasSelectedEvent: boolean;
  isFetching: boolean;
  isError: boolean;
  failureCount: number;
  isSuccess: boolean;
  hasEvent: boolean;
}): SelectedEventRailState {
  if (!input.selectedEventId || input.hasSelectedEvent) return "none";
  if (isUnreadableEventId(input.selectedEventId)) return "not-found";
  if (input.isError || input.failureCount > 0) return "error";
  if (input.isFetching) return "loading";
  if (input.isSuccess && !input.hasEvent) return "not-found";
  return "none";
}

export type SyncRefreshDecision = "refresh" | "defer" | "ignore";

/**
 * What an incoming sync change means for the open calendar. A change made by another surface while
 * this one is hidden is not dropped: the refresh waits for the surface to be shown again, because
 * the pane is re-shown with the rows it last painted.
 */
export function syncRefreshDecision(input: {
  affectsCalendar: boolean;
  ownRequest: boolean;
  hidden: boolean;
}): SyncRefreshDecision {
  if (!input.affectsCalendar || input.ownRequest) return "ignore";
  return input.hidden ? "defer" : "refresh";
}
