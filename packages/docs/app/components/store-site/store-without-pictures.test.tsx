import {
  AgentNativeI18nProvider,
  type LocaleMessages,
} from "@agent-native/core/client/i18n";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, assert, beforeEach, expect, it } from "vitest";

import { docsI18nCatalog, loadDocsMessages } from "../../i18n";
import { reviewReport } from "../../lib/store-review.server";
import { loader } from "../../routes/apps.alternatives.$slug";
import { meta } from "../../routes/apps.reviews.$slug";
import { DEFAULT_SOCIAL_IMAGE, SITE_URL } from "../../seo";
import { DEFAULT_DOCS_LOCALE, type DocsLocale } from "../docs-locale";
import { alternativesGuide, originalGuide, reviewFor, reviews } from "./guides";
import { makerWindows } from "./guides/maker-windows";
import type { AppGuide } from "./guides/types";
import { StoreAlternatives } from "./store-alternatives";
import { alternatives } from "./store-alternatives-data";
import { appScreenshots, storeApps } from "./store-content";
import { StoreReview } from "./store-review";

const published = [...reviews];
const words = alternativesGuide("typora");
const original = originalGuide("typora");
assert(words && original);
const { studies } = original;
const clips = Object.values(words.apps).flatMap(({ review }) =>
  review?.clip ? [[review, review.clip] as const] : [],
);
const sections = [words.original, ...Object.values(words.apps)];
const slides = [original, ...sections].map(
  (item) => [item, item.slides] as const,
);

const shot = {
  src: "/made-up.webp",
  width: 1600,
  height: 1000,
  alt: "A made-up window",
};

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
  // oracle-change: The no-media fixture must also remove the new Zettlr clip.
  for (const [review] of clips) delete review.clip;
  // oracle-change: A workflow’s pictures are in the app sections now.
  original.studies = [];
});
afterEach(() => {
  reviews.splice(0, reviews.length, ...published);
  original.studies = studies;
  for (const [review, clip] of clips) review.clip = clip;
  for (const [item, before] of slides) {
    if (before) item.slides = before;
    else delete item.slides;
  }
});

const render = (
  page: ReactNode,
  locale: DocsLocale = "en-US",
  messages: LocaleMessages | null = null,
) =>
  renderToStaticMarkup(
    <AgentNativeI18nProvider
      catalog={docsI18nCatalog}
      initialLocale={locale}
      initialMessages={messages}
    >
      <MemoryRouter>{page}</MemoryRouter>
    </AgentNativeI18nProvider>,
  );
async function guide(slug: string, locale?: string) {
  const page = await loader({
    params: { slug, locale },
    request: new Request(
      SITE_URL +
        (locale ? "/" + locale : "") +
        "/apps/alternatives/" +
        slug +
        "/",
    ),
  });
  assert("items" in page);
  return {
    page,
    html: render(
      <StoreAlternatives page={page} />,
      page.locale,
      await loadDocsMessages(page.locale),
    ),
  };
}
const part = (html: string, id: string) =>
  html.split('id="' + id + '"')[1]?.split("</section>")[0];
/** Everything above the grades. */
const heading = (html: string) => html.split("<table").at(0);

function head(review: AppGuide, card?: string) {
  const tags = meta({
    loaderData: {
      ...reviewReport(review),
      locale: DEFAULT_DOCS_LOCALE,
      card,
    } as Parameters<typeof meta>[0]["loaderData"],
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
  // Any app that still has a review picture, a guide picture and a Store screenshot.
  const listed = new Set(
    storeApps.flatMap((app) => (appScreenshots(app).length ? [app.id] : [])),
  );
  const review = reviews.find(
    ({ id, original, window }) =>
      window &&
      listed.has(id) &&
      alternativesGuide(original)?.apps[id]?.slides?.length &&
      alternatives
        .find(({ slug }) => slug === original)
        ?.apps.some((app) => app.id === id),
  );
  assert.isDefined(review);
  const { id, original } = review;
  const slide = alternativesGuide(original)?.apps[id]?.slides?.[0];
  assert.isDefined(slide);
  const image = ({ page }: Awaited<ReturnType<typeof guide>>) =>
    page.items.find(({ path }) => path === "/apps/store/" + id + "/")?.image;
  expect(image(await guide(original))).not.toContain("/icons/");
  reviews.splice(reviews.indexOf(review), 1, bare(id));
  const after = await guide(original);
  expect(image(after)).toContain("/icons/");
  expect(heading(after.html)).not.toContain(slide.src);
});

it("keeps maker windows out of sharing tags and article images", () => {
  for (const review of published) {
    if (!review.window || !makerWindows.has(review.window.src)) continue;
    const tags = head(review);
    expect(tags.content("og:image")).toEqual([DEFAULT_SOCIAL_IMAGE]);
    expect(tags.data).toContain('"image":"' + DEFAULT_SOCIAL_IMAGE + '"');
    expect(tags.data).not.toContain(review.window.src);
  }
});

// oracle-change: French now uses the review’s resize close-up above the guide’s reopened workflow.
it("describes the ComfyUI resize step and captions the reopened picture in French", async () => {
  const { html } = await guide("midjourney", "fr-fr");
  const section = part(html, "option-comfyui");
  expect(heading(html)).toContain(
    "/store-preview/apps/comfyui-butterfly-2.webp",
  );
  expect(heading(html)).toContain(
    "Étape de redimensionnement de ComfyUI à côté de la photo plus petite du papillon",
  );
  expect(section).toContain("/store-preview/apps/comfyui-reopened.webp");
  expect(section).toContain(
    "Une image enregistrée rouverte. Aucun modèle d’IA utilisé.",
  );
  expect(section).not.toContain("No AI model used.");
  expect(section).not.toContain("No model is used.");
});

it("credits the VectorCraft still when the translated Illustrator guide has no recording", async () => {
  const { html, page } = await guide("illustrator", "fr-fr");
  // oracle-change: The translated guide shows our sailboat recording. The fallback still needs its original credit.
  expect(part(html, "option-vectorcraft")).toContain(
    "/store-preview/guides/illustrator/vectorcraft-sail-clip.webp",
  );
  const { stage2: _stage2, ...fallback } = page;
  const still = render(
    <StoreAlternatives page={fallback} />,
    page.locale,
    await loadDocsMessages(page.locale),
  );
  const section = part(still, "option-vectorcraft");
  expect(section).toContain("/store-preview/apps/vectorcraft-2.webp");
  expect(section).toContain(
    'href="https://github.com/storytold/vectorcraft/blob/v0.25.3/docs/images/shot-2-ribbons.png"',
  );
  expect(section).toContain("VectorCraft contributors");
});

it("credits Neon Drive once when the review repeats its opening picture", () => {
  const review = reviewFor("vectorcraft");
  assert.isDefined(review);
  // oracle-change: The live review opens with a recording. Exercise a repeated credited still explicitly.
  const poster = review.slides.find(
    (slide) => slide.src === "/store-preview/apps/vectorcraft.webp",
  );
  assert.isDefined(poster);
  const { src, alt, width, height } = poster;
  assert.isDefined(width);
  assert.isDefined(height);
  const repeated = {
    ...review,
    window: { src, alt, width, height },
    slides: [poster],
  };
  const html = render(<StoreReview {...reviewReport(repeated)} />);
  // oracle-change: The credit names the author and the license.
  expect(html.match(/>VectorCraft contributors</g)).toHaveLength(1);
  expect(html).toContain('href="/store-preview/apps/CREDITS.txt"');
});

it("borrows no Store screenshot on a translated guide either", async () => {
  const bareIds = published.flatMap(({ id, original }) =>
    original === "typora" ? [id] : [],
  );
  const shots = storeApps
    .filter(({ id }) => bareIds.includes(id))
    .flatMap(appScreenshots);
  const used = ({ page, html }: Awaited<ReturnType<typeof guide>>) =>
    shots.filter(
      ({ src }) => html.includes(src) || JSON.stringify(page).includes(src),
    );
  expect(used(await guide("typora", "fr-fr"))).toEqual([]);
  // Once those reviews have a picture, the same guide shows them.
  reviews.splice(
    0,
    reviews.length,
    ...published.map((review) =>
      bareIds.includes(review.id) ? { ...review, window: shot } : review,
    ),
  );
  expect(used(await guide("typora", "fr-fr"))).not.toEqual([]);
});

it("gives a review its own search title or leaves its usual one", () => {
  function titles(id: string) {
    const review = published.find((entry) => entry.id === id);
    assert.isDefined(review);
    const { content, data } = head(review);
    return [data.match(/"title":"([^"]*)"/)?.[1], content("og:title")];
  }
  // oracle-change: FigCraft’s title has its year again.
  const figcraft =
    "FigCraft review 2027 - Is the free Figma alternative worth it?";
  expect(titles("figcraft")).toEqual([figcraft, [figcraft]]);
  const wordcraft = "WordCraft review 2027: A free Microsoft Word alternative";
  expect(titles("wordcraft")).toEqual([wordcraft, [wordcraft]]);
  const onlyoffice =
    "ONLYOFFICE review 2027: A free offline Microsoft Word alternative";
  expect(titles("onlyoffice")).toEqual([onlyoffice, [onlyoffice]]);
  const openpencil = "OpenPencil review 2027: Can it replace Figma?";
  expect(titles("openpencil")).toEqual([openpencil, [openpencil]]);
});

it("shares a review with its card, or the site’s default until the cards are built", () => {
  const none = head(bare("zettlr"));
  expect(none.content("og:image")).toEqual([DEFAULT_SOCIAL_IMAGE]);
  expect(none.content("og:image:alt")).toHaveLength(1);
  expect(none.data).not.toContain('"image":');
  const review = published.find(({ id }) => id === "zettlr");
  assert(review?.window);
  const card = SITE_URL + "/store-preview/social/reviews/zettlr.jpg?v=test";
  const own = head(review, card);
  // oracle-change: Reviews share their generated card. The window stays in structured data.
  expect(own.content("og:image")).toEqual([card]);
  expect(own.content("og:image:alt")).toEqual([review.title]);
  expect(own.data).toContain('"image":"' + SITE_URL + review.window.src);
});
