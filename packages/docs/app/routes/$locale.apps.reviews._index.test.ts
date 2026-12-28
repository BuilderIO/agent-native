import { RouterContextProvider } from "react-router";
import { describe, expect, it } from "vitest";

import { reviewsDirectory } from "../components/store-site/reviews-directory";
import { loader } from "./$locale.apps.reviews._index";

function loadDirectory(locale: string, search = "") {
  const url = new URL(
    "/" + locale + "/apps/reviews/" + search,
    "https://docs.test",
  );
  try {
    return loader({
      params: { locale },
      url,
      request: new Request(url),
      pattern: "/:locale/apps/reviews",
      context: new RouterContextProvider(),
    }) as unknown as Response;
  } catch (response) {
    if (!(response instanceof Response)) throw response;
    return response;
  }
}

describe("localized reviews directory redirect", () => {
  it("temporarily redirects a known locale to the English directory", () => {
    const response = loadDirectory("de-de");
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(reviewsDirectory.path);
  });

  it("preserves the query string on the temporary redirect", () => {
    const response = loadDirectory("ja-jp", "?ref=store");
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(
      reviewsDirectory.path + "?ref=store",
    );
  });

  it("answers 404 for an unknown locale", () => {
    const response = loadDirectory("xx-xx");
    expect(response.status).toBe(404);
    expect(response.headers.get("location")).toBeNull();
  });
});
