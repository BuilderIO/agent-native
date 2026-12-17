import { beforeEach } from "vitest";

import { setOwnerEventWriteStampBackendForTests } from "./calendar-event-write-stamp.js";

beforeEach(() => {
  const stamps = new Map<string, Map<string, number>>();
  setOwnerEventWriteStampBackendForTests({
    read: async (owner) => stamps.get(owner) ?? new Map(),
    write: async (owner, calendarId, at) => {
      const byCalendar = stamps.get(owner) ?? new Map<string, number>();
      byCalendar.set(calendarId, at);
      stamps.set(owner, byCalendar);
    },
  });
});
