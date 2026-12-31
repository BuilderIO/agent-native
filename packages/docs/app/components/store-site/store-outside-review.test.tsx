import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, assert, beforeEach, expect, it } from "vitest";

import { docsI18nCatalog, loadDocsMessages } from "../../i18n";
import { guideScore } from "../../lib/alternatives-pages.server";
import { guideScores } from "../../lib/store-report.server";
import { buildReviewPages, reviewReport } from "../../lib/store-review.server";
import { loader } from "../../routes/apps.alternatives.$slug";
import { outsideApp, reviewFor, reviews } from "./guides";
import type { AppGuide } from "./guides/types";
import { StoreAlternatives } from "./store-alternatives";
import { alternatives } from "./store-alternatives-data";
import { StoreReview } from "./store-review";

const siteUrl = "https://www.agent-native.com";
const published = [...reviews];

// oracle-change: Both story images and clips populate the gallery, so omit both from the empty gallery fixture.
function stackeditWithoutCloseups() {
  const review = reviewFor("stackedit");
  assert.isDefined(review);
  const stories = review.stories?.map(({ clip: _, ...story }) =>
    story.kind === "story"
      ? {
          ...story,
          blocks: story.blocks.filter((block) => !("images" in block)),
        }
      : story,
  );
  return { ...review, ...(stories && { stories }) };
}

/** Adds a review of an app that isn't in the Store, for one test. */
function outsideReview(id: string, name: string, extra?: Partial<AppGuide>) {
  const { features, reports = [], ...shared } = stackeditWithoutCloseups();
  assert.isDefined(features);
  const review: AppGuide = {
    ...shared,
    id,
    name,
    path: "/apps/reviews/" + id + "/",
    slides: [],
    reports: reports.map((report) => ({ ...report, name })),
    ...extra,
  };
  reviews.push(review);
  return review;
}

function render(review: AppGuide) {
  return renderToStaticMarkup(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <MemoryRouter initialEntries={[review.path]}>
        <StoreReview {...reviewReport(review)} />
      </MemoryRouter>
    </AgentNativeI18nProvider>,
  );
}

function markdown(review: AppGuide) {
  return buildReviewPages(guideScore, siteUrl).find(
    ({ path }) => path === review.path,
  )?.markdown;
}

// These tests start before MarkText and Zettlr have reviews, then add one.
beforeEach(() => {
  const others = published.filter(
    ({ id }) => id !== "marktext" && id !== "zettlr",
  );
  reviews.splice(0, reviews.length, ...others);
});

afterEach(() => {
  reviews.splice(0, reviews.length, ...published);
});

it("keeps the app icon without a Visit action in an outside review header", () => {
  const review = outsideReview("marktext", "MarkText", {
    performance: "Made up performance text.",
  });
  const site = outsideApp("MarkText");
  assert.isDefined(site);
  const html = render(review);
  const header = html.split("</header>")[0];
  // oracle-change: outside reviews no longer advertise a Visit action in the hero.
  expect(header).not.toContain(`href="${site.href}"`);
  expect(header).not.toContain("Visit MarkText");
  expect(header).toContain("/store-preview/icons/" + site.icon);
  const look = html.split('id="interface"')[1]?.split("</section>")[0];
  assert.isDefined(look);
  // This review has no close-ups, so only Typora's side is drawn, if it has any.
  expect(look).not.toContain("MarkText</span></h3>");
  expect(look.includes("<h3")).toBe(look.includes("<figure"));
  expect(html).not.toContain("/download/");
  expect(html).not.toContain("/apps/store/marktext/");
  expect(html).not.toContain('id="mods"');
  expect(html).not.toContain('href="#mods"');
  const anchors = [...html.matchAll(/ href="#([^"]+)"/g)].map((m) => m[1]);
  expect(anchors.filter((id) => !html.includes(' id="' + id + '"'))).toEqual(
    [],
  );
  expect(markdown(review)).toContain(`[Visit MarkText](${site.href})`);
  expect(markdown(review)).not.toContain("/apps/store/marktext/");
});

it("gives the only app with pictures the full width", () => {
  // oracle-change: The first picture is the review's opening, so the gallery shows the second. The original's gallery needs one beside it.
  const app = {
    ...stackeditWithoutCloseups(),
    slides: ["opening", "gallery"].map((name) => ({
      src: `/made-up-${name}.webp`,
      alt: `A made-up ${name} window`,
    })),
  };
  const section = (review: AppGuide) =>
    render(review).split('id="interface"').at(1)?.split("</section>").at(0);
  const alone = section({ ...app, hideOriginalGallery: true });
  expect(alone?.match(/<figure/g)).toHaveLength(1);
  expect(alone).not.toContain("md:grid-cols-2");
  const both = section({ ...app, hideOriginalGallery: false });
  expect(both?.match(/<figure/g)).toHaveLength(2);
  expect(both).toContain("md:grid-cols-2");
});

it("lists an outside app among related guides once it has a review", () => {
  const stackedit = reviewFor("stackedit");
  assert.isDefined(stackedit);
  const names = () => reviewReport(stackedit).related.map(({ name }) => name);
  expect(names()).not.toContain("MarkText review");
  const review = outsideReview("marktext", "MarkText", {
    performance: "Made up performance text.",
  });
  expect(names()).toContain("MarkText review");
  expect(names()).not.toContain("Zettlr review");
  expect(reviewReport(review).related.map(({ name }) => name)).not.toContain(
    "MarkText review",
  );
});

it("links an outside app on a guide to its review", async () => {
  const section = async () => {
    const page = await loader({
      params: { slug: "typora", locale: undefined },
      request: new Request(siteUrl + "/apps/alternatives/typora/"),
    });
    if (!("title" in page)) throw new Error("Expected a comparison");
    const html = renderToStaticMarkup(
      <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
        <MemoryRouter>
          <StoreAlternatives page={page} />
        </MemoryRouter>
      </AgentNativeI18nProvider>,
    );
    return html.split('id="option-marktext"')[1]?.split("</section>")[0] ?? "";
  };
  expect(await section()).not.toContain("/apps/reviews/marktext/");
  outsideReview("marktext", "MarkText");
  const linked = await section();
  expect(linked.split("</h3>")[0]).toContain('href="/apps/reviews/marktext/"');
  // oracle-change: Every link to a review now reads “Read our … review”.
  expect(linked).toContain("Read our MarkText review");
  expect(linked).toContain("Visit MarkText");
});

it("lets a review bring its own table before its guide is out", () => {
  const guide = alternatives.find(({ slug }) => slug === "typora");
  assert.isDefined(guide);
  const before = guideScores(guide);
  const outside = {
    id: "early-editor",
    name: "Early Editor",
    icon: "marktext.png",
    href: "https://example.com/",
    action: "Visit Early Editor",
  };
  const review = outsideReview(outside.id, outside.name, {
    outside,
    reports: [],
    table: {
      apps: ["Typora", outside.name],
      rows: [
        {
          id: "own-row",
          name: "A row the guide doesn’t have",
          values: ["verified", "partial"],
          sources: ["https://example.com/a", "https://example.com/b"],
        },
      ],
    },
  });
  const { grid, score, trials, feedback } = reviewReport(review);
  expect(grid.apps).toEqual([outside.name, "Typora"]);
  expect(grid.rows.map(({ id, values }) => [id, values])).toEqual([
    ["own-row", ["partial", "verified"]],
  ]);
  expect(score).toMatchObject({ id: outside.id, supported: 0, partial: 1 });
  expect(trials).toEqual([]);
  expect(feedback).toEqual([]);
  expect(outsideApp(outside.name)).toBe(outside);
  expect(guideScores(guide)).toEqual(before);
});

it("links StackEdit’s speed grade to its own test without changing the alternatives", async () => {
  const review = reviewFor("stackedit");
  assert.isDefined(review);
  const { score, trials, separateSpeedNotice } = reviewReport(review);
  // oracle-change: Zettlr’s paste now waits for its warning icon, so StackEdit scores higher (Dec 30).
  expect(score.performance).toBeCloseTo(33.7976, 3);
  expect(score.performanceHref).toBe("/apps/reviews/stackedit/#performance");
  expect(trials.map((trial) => trial.runs.map((run) => run.app))).toEqual([
    ["StackEdit", "Zettlr"],
  ]);
  expect(separateSpeedNotice).toContain("separate tests");
  const html = render(review);
  const grade = html
    .split('href="/apps/reviews/stackedit/#performance"')[1]
    ?.split("</a>")[0];
  expect(grade).toContain("StackEdit Performance");
  expect(grade).toContain(">D<");
  expect(html).toContain("stackedit-zettlr/README.md");
  expect(html).toContain('id="performance"');
  expect(html).toContain("5,881");
  expect(html).toContain("294 tables");
  // Zettlr’s paste time includes the wait for its warning icon.
  expect(html).toContain("2.92 s");
  // The Markdown copy lists every round, so the unfinished one shows as a lower bound.
  const copy = buildReviewPages(guideScore, siteUrl).find(
    (page) => page.path === review.path,
  );
  expect(copy?.markdown).toContain("> 2911.545, 2918.482, 2917.441");
  expect(html).not.toContain("couldn’t time every job fairly");
  // A translated page says the timing was separate in the reader’s language.
  const french = renderToStaticMarkup(
    <AgentNativeI18nProvider
      catalog={docsI18nCatalog}
      initialLocale="fr-FR"
      initialMessages={await loadDocsMessages("fr-FR")}
    >
      <MemoryRouter initialEntries={[review.path]}>
        <StoreReview {...reviewReport(review)} />
      </MemoryRouter>
    </AgentNativeI18nProvider>,
  );
  expect(french).not.toContain("timed in separate tests");
  for (const slug of ["typora", "notion"]) {
    const page = await loader({
      params: { slug, locale: undefined },
      request: new Request(siteUrl + "/apps/alternatives/" + slug + "/"),
    });
    if (!("title" in page)) throw new Error("Expected a comparison");
    const comparison = renderToStaticMarkup(
      <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
        <MemoryRouter>
          <StoreAlternatives page={page} />
        </MemoryRouter>
      </AgentNativeI18nProvider>,
    );
    expect(comparison).not.toContain("StackEdit");
  }
});
