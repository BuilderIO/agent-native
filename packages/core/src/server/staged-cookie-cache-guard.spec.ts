import { H3Event, setCookie } from "h3";
import { describe, expect, it } from "vitest";

import {
  DEFAULT_SSR_CACHE_HEADERS,
  DISABLED_SSR_CACHE_HEADERS,
} from "../shared/cache-control.js";
import {
  stagedSetCookies,
  withoutSharedCacheWhenCookiesStaged,
} from "./staged-cookie-cache-guard.js";

function publicHeaders(): Headers {
  return new Headers({
    ...DEFAULT_SSR_CACHE_HEADERS,
    "netlify-vary": "query=_routes|index",
  });
}

function event(): H3Event {
  return new H3Event(new Request("http://example.test/fleet"));
}

describe("withoutSharedCacheWhenCookiesStaged", () => {
  it("leaves the shared cache policy alone when no cookie is staged", () => {
    const headers = publicHeaders();

    withoutSharedCacheWhenCookiesStaged(event(), headers);

    for (const [name, value] of Object.entries(DEFAULT_SSR_CACHE_HEADERS)) {
      expect(headers.get(name)).toBe(value);
    }
    expect(headers.get("netlify-vary")).toBe("query=_routes|index");
  });

  it("makes the response uncacheable when a session cookie is staged", () => {
    const viewer = event();
    setCookie(viewer, "an_session", "viewer-session-token");
    const headers = publicHeaders();

    withoutSharedCacheWhenCookiesStaged(viewer, headers);

    expect(stagedSetCookies(viewer)).toHaveLength(1);
    for (const [name, value] of Object.entries(DISABLED_SSR_CACHE_HEADERS)) {
      expect(headers.get(name)).toBe(value);
    }
    expect(headers.get("netlify-vary")).toBeNull();
  });
});

describe("stagedSetCookies", () => {
  it("treats an event-like object without a response as having no cookies", () => {
    expect(stagedSetCookies({})).toEqual([]);
  });
});
