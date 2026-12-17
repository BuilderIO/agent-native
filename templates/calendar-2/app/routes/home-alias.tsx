import { SSR_QUERY_CACHE_KEY_HEADER } from "@agent-native/core/shared";
import { redirect } from "react-router";

export function loader({ request }: { request?: Request } = {}) {
  // Keep the old link's route state (date, view, eventId, panel) across the redirect. Dropping it
  // stranded every caller that navigates back from the search route with a selected event.
  const search = request ? new URL(request.url).search : "";
  if (request && new URL(request.url).searchParams.get("inlineCard") === "1") {
    return redirect(`/card/day${search}`, {
      headers: { [SSR_QUERY_CACHE_KEY_HEADER]: "query" },
    });
  }
  // The CDN keys cached route data on an allow-list of query params, so without this every
  // `/home?…` redirect replayed the first visitor's date, view and event to everyone after.
  return redirect(`/${search}`, {
    status: 301,
    headers: search ? { [SSR_QUERY_CACHE_KEY_HEADER]: "query" } : {},
  });
}

// In-app exits (Escape from search, a closed composer, a closed event) still link to `/home?…`.
// Resolving those in the browser skips a server round trip and the CDN entirely on every exit.
export function clientLoader({ request }: { request: Request }) {
  if (new URL(request.url).searchParams.get("inlineCard") === "1") {
    return redirect(`/card/day${new URL(request.url).search}`);
  }
  return redirect(`/${new URL(request.url).search}`, { status: 301 });
}
