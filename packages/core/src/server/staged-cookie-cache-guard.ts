import { DISABLED_SSR_CACHE_HEADERS } from "../shared/cache-control.js";

// Narrower than H3Event: dev-server and test adapters hand the SSR handler
// event-like objects that carry no staged response.
interface CookieStagingEvent {
  res?: { headers?: Headers };
}

/**
 * Cookies an earlier middleware staged on the event (a session refresh, say).
 * h3 appends them to any returned 2xx/3xx response after the handler runs, so
 * stripping `set-cookie` from the handler's own Response does not remove them.
 */
export function stagedSetCookies(event: CookieStagingEvent): string[] {
  return event.res?.headers?.getSetCookie() ?? [];
}

/**
 * A shared cache that stores a response with a viewer's session cookie hands
 * that session to every later visitor. When cookies are staged, the response
 * keeps them for its own viewer and is marked uncacheable instead.
 */
export function withoutSharedCacheWhenCookiesStaged(
  event: CookieStagingEvent,
  headers: Headers,
): void {
  if (stagedSetCookies(event).length === 0) return;
  for (const [name, value] of Object.entries(DISABLED_SSR_CACHE_HEADERS)) {
    headers.set(name, value);
  }
  headers.delete("netlify-vary");
}
