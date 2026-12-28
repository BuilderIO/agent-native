import { SSR_QUERY_CACHE_KEY_HEADER } from "@agent-native/core/shared";
import { RouterContextProvider } from "react-router";
import { describe, expect, it } from "vitest";

import { loader } from "./$locale";

function loadLocale(locale: string, path: string) {
  const url = new URL(`/${locale}${path}`, "https://docs.test");
  try {
    return loader({
      params: { locale },
      url,
      request: new Request(url),
      pattern: "/:locale",
      context: new RouterContextProvider(),
    });
  } catch (response) {
    if (!(response instanceof Response)) throw response;
    return response;
  }
}

describe("site locale redirect", () => {
  it("keeps the selected mod and varies the permanent redirect by query", () => {
    const path = "/apps/?tab=mods&mod=simple-sidebar&preview=store#details";
    const response = loadLocale("en-us", path);
    expect(response?.status).toBe(301);
    expect(response?.headers.get("location")).toBe(path);
    expect(response?.headers.get(SSR_QUERY_CACHE_KEY_HEADER)).toBe("query");
  });

  it("redirects an en-us review address to the unprefixed path", () => {
    const path = "/apps/reviews/figcraft/?q=1#frag";
    const response = loadLocale("en-us", path);
    expect(response?.status).toBe(301);
    expect(response?.headers.get("location")).toBe(path);
  });

  it("leaves a non-default locale on its localized page", () => {
    expect(
      loadLocale("fr-fr", "/apps/?tab=mods&mod=simple-sidebar"),
    ).toBeNull();
  });
});
