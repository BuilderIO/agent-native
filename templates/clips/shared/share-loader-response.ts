import {
  SSR_MAX_AGE_HEADER,
  SSR_QUERY_CACHE_KEY_HEADER,
} from "@agent-native/core/shared";
import { data } from "react-router";

export const PRIVATE_SHARE_RESPONSE_HEADERS = {
  "Cache-Control": "private, max-age=0, no-store",
  "Referrer-Policy": "no-referrer",
};

/**
 * A clip can be trashed, deleted or made private at any moment and nothing
 * purges the CDN, so its share and embed pages (title, thumbnail) may only be
 * cached briefly: this many seconds fresh, then served once more while it
 * refreshes.
 */
export const PUBLIC_SHARE_CACHE_SECONDS = 60;

const PUBLIC_SHARE_RESPONSE_HEADERS = {
  [SSR_MAX_AGE_HEADER]: String(PUBLIC_SHARE_CACHE_SECONDS),
};

export function publicShareLoaderData<T>(payload: T) {
  return data(payload, { headers: PUBLIC_SHARE_RESPONSE_HEADERS });
}

export function privateShareLoaderData<T>(
  payload: T,
  status = 200,
  varyByQuery = false,
) {
  return data(payload, {
    status,
    headers: {
      ...PRIVATE_SHARE_RESPONSE_HEADERS,
      // The SSR handler replaces Cache-Control on a 200, so the window is what
      // bounds how long this copy survives the clip being taken down.
      ...(status === 200 ? PUBLIC_SHARE_RESPONSE_HEADERS : {}),
      ...(varyByQuery ? { [SSR_QUERY_CACHE_KEY_HEADER]: "query" } : {}),
    },
  });
}
