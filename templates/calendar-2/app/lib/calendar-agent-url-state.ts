import { writeClientAppState } from "@agent-native/core/client/application-state";
import { scrubLocationState } from "@agent-native/core/client/url-scrub";

const AGENT_URL_QUERY_KEYS = ["eventId", "date", "view"] as const;

/**
 * Publish the address an in-app selection is moving to before the router
 * commits it. URLSync writes `__url__` on the location change, but opening an
 * event page can wait on lazy work, and an agent read in that window would
 * report the previous grid selection.
 */
export function publishCalendarAgentUrl(href: string): void {
  if (typeof window === "undefined") return;
  let url: URL;
  try {
    url = new URL(href, window.location.origin);
  } catch {
    return;
  }
  if (url.origin !== window.location.origin) return;
  const body = scrubLocationState(
    { pathname: url.pathname, search: url.search, hash: url.hash },
    AGENT_URL_QUERY_KEYS,
  );
  try {
    void writeClientAppState("__url__", body, { keepalive: true }).catch(
      () => undefined,
    );
  } catch {
    // coercion-ok: publishing the agent address is best-effort; the router
    // navigation below it still runs on a page without the agent-native API.
  }
}
