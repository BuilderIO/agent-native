import type { QueryClient } from "@tanstack/react-query";

type Payload = {
  calendars: Array<{ id: string; visible: boolean }>;
  events: Array<{ calendarId: string; calendarVisible: boolean }>;
  coverage?: { complete: boolean };
  awaitingRead?: boolean;
};
type Active = {
  owner: string;
  queue: { isIdle(): boolean; current(): Map<string, boolean> };
};

export function awaitVisibilityRead<
  T extends { coverage?: { complete: boolean } },
>(data: T): T & { awaitingRead?: boolean } {
  if (data.coverage?.complete === false) return data;
  return { ...data, coverage: { complete: false }, awaitingRead: true };
}

export function endVisibilityRead(client: QueryClient, owner: string) {
  for (const { queryKey, state } of client
    .getQueryCache()
    .findAll({ queryKey: ["action", "list-events"] })) {
    const data = state.data as Payload | undefined;
    if (queryKey[3] === owner && data?.awaitingRead)
      client.setQueryData(queryKey, { ...data, awaitingRead: false });
  }
}

export function observePendingVisibility(
  client: QueryClient,
  getActive: () => Active | null,
) {
  return client.getQueryCache().subscribe((event) => {
    if (event.type !== "updated" || event.action.type !== "success") return;
    const active = getActive();
    const key = event.query.queryKey;
    if (
      !active ||
      key[0] !== "action" ||
      key[1] !== "list-events" ||
      key[3] !== active.owner
    )
      return;
    const data = event.query.state.data as Payload | undefined;
    if (!data) return;
    const visible = active.queue.current();
    const calendars = data.calendars.map((calendar) => {
      const value = visible.get(calendar.id);
      if (value === undefined || value === calendar.visible) return calendar;
      return { ...calendar, visible: value };
    });
    const events = data.events.map((item) => {
      const value = visible.get(item.calendarId);
      if (value === undefined || value === item.calendarVisible) return item;
      return { ...item, calendarVisible: value };
    });
    const changed =
      calendars.some((item, index) => item !== data.calendars[index]) ||
      events.some((item, index) => item !== data.events[index]);
    const idle = active.queue.isIdle();
    const wasComplete = data.coverage?.complete !== false;
    const markIncomplete = wasComplete && !idle;
    if (changed || markIncomplete) {
      const next = { ...data, calendars, events };
      client.setQueryData(
        key,
        markIncomplete ? awaitVisibilityRead(next) : next,
        markIncomplete
          ? { updatedAt: 0 }
          : { updatedAt: event.query.state.dataUpdatedAt },
      );
    }
  });
}
