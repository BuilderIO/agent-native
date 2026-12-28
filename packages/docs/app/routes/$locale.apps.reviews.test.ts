import { RouterContextProvider } from "react-router";
import { describe, expect, it, vi } from "vitest";

import { DOCS_LOCALES, sitePathForLocale } from "../components/docs-locale";
import { reviewFor } from "../components/store-site/guides";
import * as localized from "../lib/localized-review.server";
import { loader, meta } from "./$locale.apps.reviews.$slug";

async function loadReview(locale: string, slug: string, search = "") {
  const url = new URL(
    "/" + locale + "/apps/reviews/" + slug + "/" + search,
    "https://docs.test",
  );
  try {
    return (await loader({
      params: { locale, slug },
      url,
      request: new Request(url),
      pattern: "/:locale/apps/reviews/:slug",
      context: new RouterContextProvider(),
    })) as unknown as Response;
  } catch (response) {
    if (!(response instanceof Response)) throw response;
    return response;
  }
}

describe("localized review redirect", () => {
  it("temporarily redirects a known review to its English page", async () => {
    const review = reviewFor("figcraft");
    expect(review).toBeDefined();
    vi.spyOn(localized, "loadLocalizedReview").mockResolvedValueOnce(null);
    const response = await loadReview("de-de", "figcraft");
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(review?.path);
  });

  it("preserves the query string on the temporary redirect", async () => {
    const review = reviewFor("figcraft");
    vi.spyOn(localized, "loadLocalizedReview").mockResolvedValueOnce(null);
    const response = await loadReview("ja-jp", "figcraft", "?ref=store");
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(review?.path + "?ref=store");
  });

  it("redirects the en-us address to the unprefixed English review", async () => {
    const review = reviewFor("figcraft");
    const response = await loadReview("en-us", "figcraft");
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(review?.path);
  });

  it("answers 404 for an unknown review", async () => {
    // The English loader answers data(null, { status: 404 }); the framework
    // turns that into the HTTP 404 the unlocalized route already returns.
    const response = (await loadReview(
      "de-de",
      "no-such-review-xyz",
    )) as unknown as {
      data: unknown;
      status?: number;
      headers?: Headers;
    };
    expect(response.data).toBeNull();
    expect(response.headers?.get("location")).toBeUndefined();
  });

  it("answers 404 for an unknown locale", async () => {
    const response = await loadReview("xx-xx", "figcraft");
    expect(response.status).toBe(404);
  });
});

it.each(["de-de", "ar-sa"])(
  "uses the translated review title for %s search and sharing",
  async (locale) => {
    const loaderData = await localized.loadLocalizedReview(locale, "appflowy");
    if (!loaderData) throw new Error("Missing AppFlowy review");
    const tags = meta({ loaderData } as unknown as Parameters<typeof meta>[0]);
    const { title } = loaderData.review;
    expect(title).not.toBe(reviewFor("appflowy")?.title);
    const path = loaderData.review.path;
    const site = "https://www.agent-native.com";
    for (const language of [...DOCS_LOCALES, "x-default"]) {
      expect(tags).toContainEqual({
        tagName: "link",
        rel: "alternate",
        hrefLang: language,
        href:
          site +
          sitePathForLocale(
            path,
            language === "x-default" ? undefined : language,
          ),
      });
    }
    expect(tags).toContainEqual({
      tagName: "link",
      rel: "alternate",
      type: "text/markdown",
      href: site + path.slice(0, -1) + ".md",
    });
    expect(tags).toContainEqual({ title });
    expect(tags).toContainEqual({ property: "og:title", content: title });
    expect(tags).toContainEqual({
      "script:ld+json": expect.objectContaining({
        url: expect.stringContaining("/" + locale + "/apps/reviews/appflowy/"),
      }),
    });
  },
);
