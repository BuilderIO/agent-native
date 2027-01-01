import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, assert, expect, it, vi } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import { buildAlternativesPages } from "../../lib/alternatives-pages.server";
import { guideScores } from "../../lib/store-report.server";
import { reviewReport } from "../../lib/store-review.server";
import { loader } from "../../routes/apps.alternatives.$slug";
import { alternativesGuide, reviewFor } from "./guides";
import { StoreAlternatives } from "./store-alternatives";
import {
  alternatives,
  alternativesForApp,
  guideAppNames,
} from "./store-alternatives-data";
import { gradePanels, PreviewGrades } from "./store-grade-preview";
import { appGrades, type GradedProduct, GradeTable } from "./store-grade-table";
import { listingGuides } from "./store-pages";

const path = "/apps/alternatives/typora/";

async function comparisonPage(slug: string, locale?: string) {
  const page = await loader({
    params: { slug, locale },
    request: new Request(
      `https://www.agent-native.com/apps/alternatives/${slug}/`,
    ),
  });
  if (!("title" in page)) throw new Error("Expected a comparison");
  const html = renderToStaticMarkup(
    <AgentNativeI18nProvider
      catalog={docsI18nCatalog}
      initialLocale={page.locale}
    >
      <MemoryRouter>
        <StoreAlternatives page={page} />
      </MemoryRouter>
    </AgentNativeI18nProvider>,
  );
  return { page, html };
}

it("uses the translated gallery description for a clip-only opening", async () => {
  const { html, page } = await comparisonPage("todoist", "de-de");
  const alt = page.stage2?.words?.apps["super-productivity"]?.slides?.[1]?.alt;
  assert(alt);
  expect(alt).toContain("Die heutige Liste");
  expect(html.split("<table")[0]).toContain(alt);
});

it("shows the Lumen cover first in the German Figma guide", async () => {
  const { html } = await comparisonPage("figma", "de-de");
  const section = html
    .split('id="option-openpencil"')[1]
    ?.split("</section>")[0];
  assert(section);
  expect(
    section.match(/\ssrc="(\/store-preview\/apps\/[^"]+)"/)?.[1],
  ).toContain("/store-preview/apps/openpencil.webp");
});

it.each([
  ["loom", "cap"],
  ["todoist", "vikunja"],
])("shows the translated %s window controls and gallery", async (slug, id) => {
  const { html, page } = await comparisonPage(slug, "de-de");
  const slides = page.stage2?.words?.apps[id]?.slides;
  const first = slides?.at(0);
  const second = slides?.at(1);
  assert(first && second);
  expect(html.split("<table")[0]).toContain('aria-pressed="false"');
  const section = html
    .split('id="option-' + id + '"')[1]
    ?.split("</section>")[0];
  assert(section);
  expect(section).toContain(second.src);
  expect(section).toContain('aria-pressed="false"');
  expect(first.alt).not.toBe(
    alternativesGuide(slug)?.apps[id]?.slides?.[0]?.alt,
  );
  expect(section).toContain(first.alt);
});

// oracle-change: Selecting a hero brings its screenshot to the front without linking to the raw file.
function expectFrontPicture(opening: string, src: string) {
  const front = opening.match(
    /<div[^>]*aria-hidden="false"[^>]*>(.*?)<\/div>/s,
  )?.[1];
  expect(front).toContain(`src="${src}"`);
  const links = opening.match(/<a\b[^>]*>/g) ?? [];
  expect(links.some((tag) => tag.includes(`href="${src}"`))).toBe(false);
}

it.each([
  ["manus", "hermes-agent"],
  ["granola", "yogurt"],
  ["claude-code", "codex-cli"],
  // oracle-change: The opening no longer repeats the gallery's first one.
  ["openai-skydive", "freefall"],
  ["chatgpt", "open-webui"],
])(
  "opens %s with a different picture and any caption it has",
  async (slug, id) => {
    const slides = alternativesGuide(slug)?.apps[id]?.slides;
    const first = slides?.[0];
    const next = slides?.[1] ?? reviewFor(id)?.window;
    assert(first && next);
    const { html } = await comparisonPage(slug);
    const opening = html.split("<table").at(0);
    assert(opening);
    expectFrontPicture(opening, next.src);
    if ("caption" in next && next.caption)
      assert(opening.includes(next.caption), next.caption);
    const section = html.split(`id="option-${id}"`)[1]?.split("</section>")[0];
    assert(section);
    const clip = alternativesGuide(slug)?.apps[id]?.review?.clip;
    // oracle-change: With video first, the original still stays in the gallery picker.
    const figure = section.match(/<figure[^>]*>(.*?)<\/figure>/s)?.[1];
    assert(figure);
    const cover = clip
      ? figure
          .split("<")
          .find((tag) => tag.startsWith("img "))
          ?.match(/\bsrc="([^"]+)"/)?.[1]
      : figure.match(/<a href="([^"]+)"/)?.[1];
    expect(cover).toBe(clip?.poster ?? first.src);
    expect(section).toContain('src="' + first.src + '"');
  },
);

it.each([["gmail", "thunderbird"]])(
  "keeps the opening for %s with one slide or a gallery clip",
  async (slug, id) => {
    const first = alternativesGuide(slug)?.apps[id]?.slides?.[0];
    assert(first);
    const { html } = await comparisonPage(slug);
    expectFrontPicture(html.split("<table")[0] ?? "", first.src);
  },
);

afterEach(() => {
  vi.doUnmock("./guides");
  vi.doUnmock("./guides/alternatives/vs-code");
  vi.resetModules();
});

it("shows a guide whose alternatives are all outside the Store without Store parts", async () => {
  const { page, html } = await comparisonPage("typora");
  expect(page.title).toBe("Best free Typora alternatives in 2027");
  expect(page.items).toEqual([]);
  expect(page.tasks).toEqual([]);
  for (const id of ["original", "marktext", "zettlr"])
    expect(html).toContain('id="option-' + id + '"');
  expect(html).toContain("Visit MarkText");
  expect(html).toContain("Visit Zettlr");
  expect(html).not.toContain("StackEdit");
  expect(html).not.toContain("/apps/store/");
  expect(html).not.toContain('href="#editor-mods"');
  const anchors = [...html.matchAll(/ href="#([^"]+)"/g)].map((m) => m[1]);
  expect(anchors.filter((id) => !html.includes('id="' + id + '"'))).toEqual([]);
});

// oracle-change: translated Typora guides use the same two outside editors as English.
it("keeps the Typora roster and listing links consistent in French", async () => {
  const { html } = await comparisonPage("typora", "fr-fr");
  expect(html).not.toContain("StackEdit");
  expect(html).toContain('id="option-marktext"');
  expect(html).toContain('id="option-zettlr"');
  const names = (locale: string) =>
    alternativesForApp("stackedit", locale).map(({ name }) => name);
  expect(names("en-US")).toEqual([]);
  expect(names("fr-FR")).toEqual([]);
  expect(listingGuides("stackedit", "en-US").readingPath).toBe(
    "/apps/reviews/stackedit/",
  );
  const guide = alternatives.find(({ slug }) => slug === "typora");
  assert.isDefined(guide);
  expect(guideAppNames(guide, "en-US", {})).toBe("MarkText, Zettlr");
  expect(guideAppNames(guide, "fr-FR", {})).toBe("MarkText, Zettlr");
});

it("names every app a guide covers, in page order", () => {
  const guide = alternatives.find(({ slug }) => slug === "lightroom");
  assert.isDefined(guide);
  // oracle-change: The guide now also covers RawTherapee, which comes last in the default order.
  expect(guideAppNames(guide, "en-US", {})).toBe(
    "darktable, LightCraft, RawTherapee",
  );
  expect(guideAppNames(guide, "fr-FR", {})).toBe("LightCraft");
  // The scores can change the order.
  const orders = { lightroom: ["lightcraft", "darktable"] };
  expect(guideAppNames(guide, "en-US", orders)).toBe(
    "LightCraft, darktable, RawTherapee",
  );
});

it("prints each app’s review in the Markdown edition", () => {
  const page = buildAlternativesPages(undefined).find((p) => p.path === path);
  const words = alternativesGuide("typora");
  assert.isDefined(page);
  assert.isDefined(words);
  // oracle-change: Each app keeps one opening sentence, its own intro.
  for (const { intro, review } of [
    words.original,
    ...Object.values(words.apps),
  ]) {
    assert.isDefined(review);
    for (const line of [
      intro,
      ...review.good,
      ...review.bad,
      ...(review.quotes ?? []).map(({ text }) => text),
      ...review.questions.flatMap(({ q, a }) => [q, a]),
    ])
      expect(page.markdown).toContain(line);
  }
  expect(page.markdown).not.toContain("## Interface comparison");
  expect(page.markdown).not.toContain("StackEdit");
});

it("adds StackEdit to the Typora guide’s rows and scores Typora the same on both pages", () => {
  const review = reviewFor("stackedit");
  const guide = alternatives.find(({ slug }) => slug === "typora");
  assert.isDefined(review);
  assert.isDefined(guide);
  const { score, grid, originalScores } = reviewReport(review);
  const shared = guideScores(guide);
  expect(grid.apps).toEqual(["StackEdit", "Typora"]);
  expect(grid.rows.map(({ id }) => id)).toEqual(
    shared.grid.rows.map(({ id }) => id),
  );
  expect(Object.keys(review.features ?? {}).sort()).toEqual(
    grid.rows.map(({ id }) => id).sort(),
  );
  expect(score.app).toBe("StackEdit");
  expect(score.features).toBeCloseTo(47.5);
  // oracle-change: The same grades can have page-specific explanations.
  expect({ ...originalScores, reasons: undefined }).toEqual({
    ...shared.originalScores,
    reasons: undefined,
  });
  // oracle-change: Zettlr has a score now, and it’s higher than MarkText’s.
  expect(shared.rows.map(({ app }) => app)).toEqual(["Zettlr", "MarkText"]);
});

it("still rejects a guide with no alternatives at all", async () => {
  vi.resetModules();
  vi.doMock("./guides", async (original) => {
    const guides = await original<typeof import("./guides")>();
    return {
      ...guides,
      alternativesGuide: (slug: string | undefined) => {
        const page = guides.alternativesGuide(slug);
        return page && slug === "typora"
          ? { ...page, apps: {}, outside: [] }
          : page;
      },
    };
  });
  await expect(import("./store-alternatives-data")).rejects.toThrow(
    "No alternatives on the typora page",
  );
});

it("puts an app we don’t grade last and leaves every score and rank as it was", async () => {
  const load = async () => {
    const { alternativesGuide, inPageOrder } = await import("./guides");
    const { alternatives } = await import("./store-alternatives-data");
    const { appGrades } = await import("./store-grade-table");
    const { guideScore } = await import("./store-file-results");
    const { rankApps } = await import("./store-scoring");
    const report = await import("../../lib/store-report.server");
    const pages = await import("../../lib/alternatives-pages.server");
    const { ranked } = rankApps(report.benchmarkRows().map(guideScore));
    return {
      outside: alternativesGuide("vs-code")?.outside ?? [],
      sort: (apps: { id: string }[]) =>
        inPageOrder("vs-code", apps, report.pageOrders()).map(({ id }) => id),
      appGrades,
      ranks: ranked.map(({ app, rank, score }) => [app, rank, score]),
      scores: alternatives.map((guide) => {
        const { rows, originalScores } = report.guideScores(guide);
        return [guide.slug, rows, originalScores];
      }),
      pages: () => pages.buildAlternativesPages(undefined),
    };
  };
  const before = await load();
  vi.resetModules();
  // Figma has a guide, a release history and its own file format, and none of them may count here.
  // oracle-change: this guide now lists an app we don’t grade, so Figma goes beside it, not in its place.
  vi.doMock("./guides/alternatives/vs-code", async (original) => {
    const { vsCodeAlternatives: guide } =
      await original<typeof import("./guides/alternatives/vs-code")>();
    return {
      vsCodeAlternatives: {
        ...guide,
        apps: { figma: { intro: "A design app." }, ...guide.apps },
        outside: [
          {
            id: "figma",
            name: "Figma",
            icon: "figma.png",
            href: "https://www.figma.com/",
            action: "Visit Figma",
            ungraded: true,
          },
          ...(guide.outside ?? []),
        ],
      },
    };
  });
  const after = await load();
  expect(after.ranks).toEqual(before.ranks);
  expect(after.scores).toEqual(before.scores);
  const [figma] = after.outside;
  assert.isDefined(figma);
  expect(after.sort([figma, { id: "zed" }, { id: "code-server" }])).toEqual([
    ...before.sort([{ id: "zed" }, { id: "code-server" }]),
    "figma",
  ]);
  const { overall, overallReason, cells } = after.appGrades(
    figma,
    "Figma",
    undefined,
    undefined,
    "reports",
  );
  expect(overall).toBeNull();
  expect(overallReason?.status).toBe("Not graded");
  for (const { value, reason } of cells)
    expect([value, reason?.status]).toEqual([null, "Not graded"]);
  const markdown =
    after.pages().find((entry) => entry.path === "/apps/alternatives/vs-code/")
      ?.markdown ?? "";
  const heading = "### [Figma](https://www.figma.com/)";
  expect(markdown).toContain(heading + "\n\n- Overall · Not graded");
  expect(markdown.lastIndexOf(heading)).toBeGreaterThan(
    markdown.lastIndexOf("### [Zed]"),
  );
});

it("shows no releases or grades for an app we don’t grade, even when we have its history", () => {
  const graded = (id: string, name: string, ungraded?: true) =>
    appGrades(
      { id, name, icon: "", ...(ungraded && { ungraded }) },
      name,
      undefined,
      undefined,
      "reports",
    );
  const show = (ui: ReactNode) =>
    renderToStaticMarkup(
      <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
        <MemoryRouter>{ui}</MemoryRouter>
      </AgentNativeI18nProvider>,
    );
  const text = (html: string) => html.replace(/<[^>]*>/g, "");
  const releases = (product: GradedProduct, products: GradedProduct[]) =>
    show(
      gradePanels({ product, products }).find(
        ({ label }) => label === "Development",
      )?.panel,
    );
  const zed = graded("zed", "Zed");
  const mailcraft = graded("mailcraft", "MailCraft", true);
  const active = graded("mailcraft", "MailCraft");
  // oracle-change: Each chart has its own scale, so another app never changes it.
  expect(releases(zed, [zed, active])).toBe(releases(zed, [zed]));
  expect(releases(zed, [zed, mailcraft])).toBe(releases(zed, [zed]));
  const preview = (product: GradedProduct) =>
    text(show(<PreviewGrades product={product} products={[zed, product]} />));
  expect(preview(active)).toContain("Development");
  expect(preview(mailcraft)).toContain("OverallNot graded");
  expect(preview(mailcraft)).not.toMatch(/Development|release|six full months/);
  // oracle-change: Steve decided on December 27, 2026 that the original says Native. Beside it, this one says it in words.
  const compatibility = (native?: string) => {
    const files = (product: GradedProduct, native?: string) => ({
      ...product,
      cells: product.cells.map((cell, i) =>
        i === 1 ? { ...cell, value: native ? null : 100, native } : cell,
      ),
    });
    const products = [
      files(graded("lapce", "Lapce"), native),
      files(zed),
      mailcraft,
    ];
    const html = show(<GradeTable products={products} />);
    const row = html.split('id="score-mailcraft"')[1] ?? "";
    // Features comes first, because nothing here has an Overall.
    return text(row.split("<td")[2] ?? "").replace(/^[^>]*>/, "");
  };
  expect(compatibility()).toBe("—Not graded");
  expect(compatibility("Lapce defines this format.")).toBe("Not graded");
});

// oracle-change: Only the three local apps ran in the same session.
// oracle-change: The grades are no longer marked as under review.
it("keeps the local dictation grades and excludes the later Wispr Flow result", async () => {
  const { html } = await comparisonPage("wispr-flow", "en-us");
  expect(html).toContain("Time from stopping dictation to seeing the text");
  expect(html).toContain("overlooking theoking the water");
  expect(html).toContain("46.6");
  expect(html).toContain("24.6");
  expect(html).not.toContain("57.3");
  expect(html).toContain("Wispr Flow’s times come from a separate session");
  // oracle-change: The second check could not be made, so the dictation grades carry no note.
  expect(html).not.toContain("second check of the Handy");
  expect(html).not.toContain("We’re retiming this test");
  expect(html).not.toContain("couldn’t sign in to Wispr Flow");
  expect(html).toContain("openwhispr.com/use-cases/iphone");
  // oracle-change: Exclude the competitor’s single-speaker benchmark from our timing evidence.
  expect(html).not.toContain("Word Error Rate rose from 9.0%");
  expect(html).not.toContain("48548002");
  expect(html).toContain("OpenWhispr offers an iPhone and iPad app");
  expect(html).not.toContain("There are no phone apps");
  expect(html).not.toContain('id="score-wispr-flow"');
});

it("reports bakery task completions separately from the Linux spreadsheet test", async () => {
  const { html } = await comparisonPage("openai-skydive");
  // oracle-change: The counts moved from the verdict into How we tested.
  expect(html).toContain(
    "Skydive finished 9 of 9, Freefall 8, Opensky 6, LocalDive 3 and DeskDive 0",
  );
  expect(html).toContain("None of the four got the edit right");
  expect(html).toContain("skydive-bakery/README.md");
  expect(html).not.toContain("We haven’t run Skydive");
});
