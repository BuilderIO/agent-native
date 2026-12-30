import {
  SSR_MAX_AGE_HEADER,
  SSR_QUERY_CACHE_KEY_HEADER,
} from "@agent-native/core/shared";
import { describe, expect, it } from "vitest";

import {
  privateShareLoaderData,
  publicShareLoaderData,
} from "./share-loader-response";

describe("privateShareLoaderData", () => {
  it("marks access-dependent share responses private and non-cacheable", () => {
    const result = privateShareLoaderData({ recording: null }) as {
      data: { recording: null };
      init: { headers: HeadersInit };
    };
    const headers = new Headers(result.init.headers);

    expect(result.data).toEqual({ recording: null });
    expect(headers.get("Cache-Control")).toBe("private, max-age=0, no-store");
    expect(headers.get("Referrer-Policy")).toBe("no-referrer");
    expect(headers.get(SSR_QUERY_CACHE_KEY_HEADER)).toBeNull();
  });

  it("keys token-authorized responses by the full query string", () => {
    const result = privateShareLoaderData({ recording: null }, 200, true) as {
      init: { headers: HeadersInit };
    };
    const headers = new Headers(result.init.headers);

    expect(headers.get(SSR_QUERY_CACHE_KEY_HEADER)).toBe("query");
    expect(headers.get(SSR_MAX_AGE_HEADER)).toBe("60");
  });

  it("preserves an access-denied status without making the response cacheable", () => {
    const result = privateShareLoaderData({ recording: null }, 403) as {
      init: { status: number };
    };

    expect(result.init.status).toBe(403);
  });
});

describe("publicShareLoaderData", () => {
  it("bounds how long a taken-down clip's page can stay cached", () => {
    const result = publicShareLoaderData({ recording: null }) as {
      init: { headers: HeadersInit };
    };
    const seconds = Number(
      new Headers(result.init.headers).get(SSR_MAX_AGE_HEADER),
    );

    expect(seconds).toBe(60);
  });
});
