/**
 * Lightweight agent-panel contract shared by the shell and the lazily loaded
 * panel itself. Keeping these constant values out of `CalendarAgentPanel.tsx`
 * lets the shell read the thread param without pulling the chat panel (and its
 * heavy chat runtime) into the first route chunk.
 */

/** URL search param that carries the open agent thread id. */
export const CALENDAR_AGENT_THREAD_PARAM = "calendarAgentThread";

/** Storage key for the calendar agent chat panel. */
export const CALENDAR_AGENT_STORAGE_KEY = "calendar-2-agent";

const OPEN_TABS_KEY_PREFIX = "agent-chat-open-tabs";

export function calendarAgentOpenTabsKey(browserTabId: string): string {
  return `${OPEN_TABS_KEY_PREFIX}:${CALENDAR_AGENT_STORAGE_KEY}:tab:${browserTabId}`;
}

export function clearCalendarAgentOpenTabs(browserTabId: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(calendarAgentOpenTabsKey(browserTabId));
  } catch {
    // coercion-ok: browser storage is optional and may be unavailable.
  }
}
