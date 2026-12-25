import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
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
import { listingGuides } from "./store-pages";

const path = "/apps/alternatives/typora/";

async function typoraPage(locale?: string) {
  const page = await loader({
    params: { slug: "typora", locale },
    request: new Request("https://www.agent-native.com" + path),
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

afterEach(() => {
  vi.doUnmock("./guides");
  vi.resetModules();
});

it("shows a guide whose alternatives are all outside the Store without Store parts", async () => {
  const { page, html } = await typoraPage();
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

it("keeps the listed app on other languages", async () => {
  const { html } = await typoraPage("fr-fr");
  expect(html).toContain("StackEdit");
  const names = (locale: string) =>
    alternativesForApp("stackedit", locale).map(({ name }) => name);
  expect(names("en-US")).toEqual([]);
  expect(names("fr-FR")).toContain("Typora");
  expect(listingGuides("stackedit", "en-US").readingPath).toBe(
    "/apps/reviews/stackedit/",
  );
  const guide = alternatives.find(({ slug }) => slug === "typora");
  assert.isDefined(guide);
  expect(guideAppNames(guide, "en-US", {})).toBe("MarkText, Zettlr");
  expect(guideAppNames(guide, "fr-FR", {})).toBe("StackEdit");
});

it("names every app a guide covers, in page order", () => {
  const guide = alternatives.find(({ slug }) => slug === "lightroom");
  assert.isDefined(guide);
  expect(guideAppNames(guide, "en-US", {})).toBe("darktable, LightCraft");
  expect(guideAppNames(guide, "fr-FR", {})).toBe("LightCraft");
  // The scores can change the order.
  const orders = { lightroom: ["lightcraft", "darktable"] };
  expect(guideAppNames(guide, "en-US", orders)).toBe("LightCraft, darktable");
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
      intro ?? "",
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
