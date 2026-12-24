import { DEFAULT_SSR_CACHE_CONTROL } from "../../core/src/shared/cache-control.js";

/**
 * A deploy clears the CDN but can't reach a copy a browser already holds, and
 * core's default lets browsers show theirs for another week. Keep that to
 * minutes here; the CDN windows stay long.
 */
export const DOCS_BROWSER_CACHE_CONTROL =
  "public, max-age=60, stale-while-revalidate=60, stale-if-error=3600";

/**
 * Only core's default is shortened. A deployment-wide `AGENT_NATIVE_SSR_CACHE`
 * and stricter values stay as set.
 */
export function docsBrowserCacheControl(cacheControl: string): string {
  return cacheControl === DEFAULT_SSR_CACHE_CONTROL
    ? DOCS_BROWSER_CACHE_CONTROL
    : cacheControl;
}

export function applyDocsBrowserCacheControl(headers: Headers): void {
  const cacheControl = headers.get("cache-control");
  if (cacheControl)
    headers.set("cache-control", docsBrowserCacheControl(cacheControl));
}
