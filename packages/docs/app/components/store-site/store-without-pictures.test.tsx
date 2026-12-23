import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, assert, beforeEach, expect, it } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import { reviewReport } from "../../lib/store-review.server";
import { loader } from "../../routes/apps.alternatives.$slug";
import { meta } from "../../routes/apps.reviews.$slug";
import { DEFAULT_SOCIAL_IMAGE, SITE_URL } from "../../seo";
import { alternativesGuide, originalGuide, reviewFor, reviews } from "./guides";
import type { AppGuide } from "./guides/types";
import { StoreAlternatives } from "./store-alternatives";
import { StoreReview } from "./store-review";

const published = [...reviews];
const words = alternativesGuide("typora");
const original = originalGuide("typora");
assert(words && original);
const sections = [words.original, ...Object.values(words.apps)];
const slides = [original, ...sections].map(
  (item) => [item, item.slides] as const,
);

/** Any review, without its pictures. */
function bare(id: string): AppGuide {
  const review = reviewFor(id);
  assert.isDefined(review);
  const { window: _window, pairs: _pairs, ...rest } = review;
  return { ...rest, slides: [], studies: {}, stories: [] };
}

// Take every picture off the Typora guide and its reviews.
beforeEach(() => {
  reviews.splice(
    0,
    reviews.length,
    ...published.map((review) =>
      review.original === "typora" ? bare(review.id) : review,
    ),
  );
  for (const [item] of slides) item.slides = [];
});
afterEach(() => {
  reviews.splice(0, reviews.length, ...published);
  for (const [item, before] of slides) {
    if (before) item.slides = before;
    else delete item.slides;
  }
});

const render = (page: ReactNode) =>
  renderToStaticMarkup(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <MemoryRouter>{page}</MemoryRouter>
    </AgentNativeI18nProvider>,
  );
async function guide(slug: string) {
  const page = await loader({
    params: { slug, locale: undefined },
    request: new Request(SITE_URL + "/apps/alternatives/" + slug + "/"),
  });
  assert("items" in page);
  return { page, html: render(<StoreAlternatives page={page} />) };
}
const part = (html: string, id: string) =>
  html.split('id="' + id + '"')[1]?.split("</section>")[0];
/** Everything above the grades. */
const heading = (html: string) => html.split("<table")[0];

function head(review: AppGuide) {
  const tags = meta({
    loaderData: reviewReport(review) as Parameters<
      typeof meta
    >[0]["loaderData"],
    matches: [],
    params: { slug: review.id },
    location: {
      pathname: review.path,
      search: "",
      hash: "",
      state: null,
      key: "share",
    },
  });
  assert.isDefined(tags);
  const content = (property: string) =>
    tags.flatMap((tag) =>
      "property" in tag && tag.property === property && "content" in tag
        ? [tag.content]
        : [],
    );
  return { content, data: JSON.stringify(tags) };
}

it("gives a review without pictures one column, no frame and no gallery", () => {
  const html = render(<StoreReview {...reviewReport(bare("zettlr"))} />);
  expect(heading(html)).toContain("<h1");
  expect(heading(html)).not.toContain("md:grid-cols-2");
  expect(heading(html)).not.toContain("aspect-[8/5]");
  expect(heading(html)).not.toContain("aria-pressed");
  expect(part(html, "interface")).not.toMatch(/<figure|<h3|aria-pressed/);
});

it("gives a guide without pictures one column, no frame and no gallery", async () => {
  const { html } = await guide("typora");
  expect(heading(html)).toContain("<h1");
  expect(heading(html)).not.toContain("md:grid-cols-2");
  expect(heading(html)).not.toContain("aspect-[8/5]");
  expect(heading(html)).not.toContain("aria-pressed");
  expect(part(html, "option-zettlr")).not.toContain("<figure");
});

it("shows the only picture left on its own", async () => {
  const shot = {
    src: "/made-up.webp",
    width: 1600,
    height: 1000,
    alt: "A made-up window",
  };
  reviews.splice(
    reviews.findIndex(({ id }) => id === "zettlr"),
    1,
    { ...bare("zettlr"), window: shot },
  );
  const review = reviewFor("zettlr");
  assert.isDefined(review);
  for (const html of [
    render(<StoreReview {...reviewReport(review)} />),
    (await guide("typora")).html,
  ]) {
    expect(heading(html)).toContain("md:grid-cols-2");
    expect(heading(html)?.match(/aspect-\[8\/5\]/g)).toHaveLength(1);
    expect(heading(html)).toContain(shot.src);
    // Nothing to switch between.
    expect(heading(html)).not.toContain("aria-pressed");
  }
});

it("never borrows a picture for an app whose review has none", async () => {
  const id = "effectcraft";
  const before = (await guide("after-effects")).page.items;
  const text = alternativesGuide("after-effects")?.apps[id];
  assert.isDefined(text?.slides?.[0]);
  const image = before.find(({ path }) => path.includes(id))?.image;
  expect(image).not.toContain("/icons/");
  reviews.splice(
    reviews.findIndex((review) => review.id === id),
    1,
    bare(id),
  );
  const { page, html } = await guide("after-effects");
  expect(heading(html)).not.toContain(text.slides[0].src);
  expect(page.items.find(({ path }) => path.includes(id))?.image).toContain(
    "/icons/",
  );
});

it("shares a review without a window with the site’s default card", () => {
  const none = head(bare("zettlr"));
  expect(none.content("og:image")).toEqual([DEFAULT_SOCIAL_IMAGE]);
  expect(none.content("og:image:alt")).toHaveLength(1);
  expect(none.data).not.toContain('"image":');
  const review = published.find(({ id }) => id === "zettlr");
  assert(review?.window);
  const own = head(review);
  expect(own.content("og:image")).toEqual([SITE_URL + review.window.src]);
  expect(own.content("og:image:alt")).toEqual([review.window.alt]);
  expect(own.data).toContain('"image":"' + SITE_URL + review.window.src);
});
