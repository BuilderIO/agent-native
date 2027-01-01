import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { assert, beforeAll, expect, it } from "vitest";

import { docsI18nCatalog, loadDocsMessages } from "../../i18n";
import en from "../../i18n/en-US";
import { buildAlternativesPages } from "../../lib/alternatives-pages.server";
import { loadGuideI18n } from "../../lib/guides-i18n.server";
import { localizedSpeed } from "../../lib/store-report.server";
import { loader } from "../../routes/apps.alternatives.$slug";
import {
  DOCS_LOCALES,
  sitePathForLocale,
  type DocsLocale,
} from "../docs-locale";
import { alternativesGuide, originalGuide, withoutPictures } from "./guides";
import { excalidrawPlan, excalidrawStroke } from "./guides/clips";
import { guideData } from "./guides/comparisons";
import { studyPictures } from "./guides/study-pictures";
import { alternativeGuide } from "./store-alternative-guides";
import { StoreAlternatives } from "./store-alternatives";
import {
  alternativeNames,
  alternatives,
  alternativesForApp,
  guideAppNames,
  guideApps,
} from "./store-alternatives-data";
import { appClip } from "./store-app-clips";
import { feedbackMarkdown } from "./store-community-data";
import { comparisonPage } from "./store-comparison";
import {
  appScreenshots,
  isReleased,
  storeApps,
  withdrawnMods,
} from "./store-content";
import { hasGuideTimings } from "./store-fieldwork";
import { guideScore } from "./store-file-results";
import { listingCopy } from "./store-listing-copy";
import { isReleasedMod, modsForApp } from "./store-mods-data";
import { FeatureReport } from "./store-photo-report";
import type { FeatureGrid } from "./store-photo-report-data";
import { appValues, originalValues } from "./store-scoring";
import { decodeHtml } from "./store-test-pages";

const siteUrl = "https://www.agent-native.com";
let pages: ReturnType<typeof buildAlternativesPages>;
let enabledPages: typeof pages;

beforeAll(() => {
  pages = buildAlternativesPages(undefined);
  enabledPages = buildAlternativesPages("true");
});

it("does not offer a mod for clearing old tabs on the Arc comparison", () => {
  const row = guideData("arc")?.grid.rows.find(
    (item) => item.id === "old-tabs-cleared-away",
  );
  assert(row);
  expect(row.values).toEqual(["verified", "missing", "missing"]);
  expect(row.mod).toBeUndefined();
  expect(row.sources.at(1)).toBe("");
});

it.each(DOCS_LOCALES.slice(1))(
  "lists the same installable mods in %s as in English, including inactive tabs",
  async (locale) => {
    const messages = await loadDocsMessages(locale);
    assert(messages);
    for (const guide of alternatives) {
      const expected = comparisonPage("en-US", en, guide).tasks;
      const actual = comparisonPage(locale, messages, guide).tasks;
      expect(actual.map(({ mod }) => mod.id).sort()).toEqual(
        expected.map(({ mod }) => mod.id).sort(),
      );
      expect(actual.every(({ mod }) => isReleasedMod(mod))).toBe(true);
      expect(actual.filter(({ mod }) => withdrawnMods.has(mod.id))).toEqual([]);
    }
  },
);

it("includes the T3 sidebar example in the Claude Code mod section", () => {
  const guide = alternatives.find((g) => g.slug === "claude-code");
  assert(guide);
  const { tasks } = comparisonPage("en-US", en, guide);
  expect(tasks.map(({ mod }) => mod.id)).toContain("j3-code");
});

it("shows a non-indexed mod only with its translated name and summary", () => {
  const guide = alternatives.find((g) => g.slug === "google-photos");
  assert(guide);
  const id = "immich-library-shortcuts";
  function visible(name: string, summary: string) {
    const store = {
      ...en.store,
      modNames: { ...en.store.modNames, [id]: name },
      modSummaries: { ...en.store.modSummaries, [id]: summary },
    };
    const page = comparisonPage(
      "de-DE",
      { alternatives: en.alternatives, store },
      guide,
    );
    return page.tasks.some((task) => task.mod.id === id);
  }
  expect(visible("Tastenkürzel", "Fotos öffnen")).toBe(true);
  expect(visible("", "Fotos öffnen")).toBe(false);
  expect(visible("Tastenkürzel", "")).toBe(false);
});

it("keeps the same two outside editors on the English and German Typora pages", () => {
  const guide = alternatives.find(({ slug }) => slug === "typora");
  assert(guide);
  for (const locale of ["en-US", "de-DE"]) {
    expect(guideApps(guide, locale)).toEqual([]);
    expect(guideAppNames(guide, locale, {}).split(", ").sort()).toEqual([
      "MarkText",
      "Zettlr",
    ]);
  }
});

it("groups public listings by product and keeps their canonical paths", () => {
  for (const app of storeApps) {
    // oracle-change: A listing can stand on its own without a replacement claim.
    // oracle-change: The checked VS Code guide no longer compares Lapce or CodeEdit, so no guide lists them.
    const product = ["lapce", "codeedit"].includes(app.id)
      ? undefined
      : listingCopy(app.id)?.alternative;
    // oracle-change: The English Typora guide leaves out StackEdit, so this reads the names search uses.
    const products = alternativeNames(app.id);
    assert(
      product ? products.includes(product) : products.length === 0,
      app.id,
    );
  }
  // oracle-change: Granola, Skydive and Wispr Flow compare standalone editions.
  expect(alternatives).toHaveLength(59);
  expect(
    alternatives
      .filter(({ cover }) => "href" in cover)
      .map(({ slug }) => slug)
      .sort(),
  ).toEqual(["granola", "openai-skydive", "wispr-flow"]);
  expect(
    alternatives.find((g) => g.slug === "google-docs")?.apps.map((a) => a.id),
  ).toEqual(["wordcraft"]);
  // oracle-change: The complete order also checks the featured editor.
  expect(
    alternatives
      .find(({ slug }) => slug === "figma")
      ?.apps.map((app) => app.id),
  ).toEqual(["figcraft", "openpencil", "design"]);
  expect(alternativesForApp("code-server", "en-US")).toContainEqual(
    expect.objectContaining({ path: "/apps/alternatives/vs-code/" }),
  );
  // oracle-change: FilmCraft remains available for CapCut workflows after OpenCut left Desktop browsing.
  expect(alternativesForApp("opencut", "en-US")).toEqual([]);
  expect(alternativesForApp("filmcraft", "en-US")).toContainEqual(
    expect.objectContaining({ path: "/apps/alternatives/capcut/" }),
  );
  for (const guide of alternatives) {
    const artwork =
      "href" in guide.cover
        ? alternativesGuide(guide.slug)?.apps[guide.cover.id]?.slides?.[0]?.src
        : appScreenshots(guide.cover)[0]?.src;
    expect(artwork).toBe(guide.shot.src);
  }
});

it("shows Hands-on as plain text for a tested app without a link", async () => {
  const grid: FeatureGrid = {
    apps: ["Photoshop", "PhotoCraft", "Compositor"],
    rows: [
      {
        id: "row-one",
        name: "Row one",
        values: ["verified", "verified", "verified"],
        note: "A row note.",
        sources: ["https://example.com/a", "", ""],
        tested: [0, 1],
      },
    ],
  };
  const render = async (initialLocale: "en-US" | "de-DE") => {
    const messages = await loadDocsMessages(initialLocale);
    return renderToStaticMarkup(
      <AgentNativeI18nProvider
        catalog={docsI18nCatalog}
        initialLocale={initialLocale}
        initialMessages={messages}
      >
        <MemoryRouter>
          <FeatureReport
            slug="test-guide"
            grid={grid}
            showIntro={false}
            resolvedNames={initialLocale === "en-US" ? undefined : ["Row one"]}
          />
        </MemoryRouter>
      </AgentNativeI18nProvider>,
    );
  };
  // The static markup renders the opened row's content; assert inside that row only.
  const notesRow = (html: string) => {
    const row =
      html.split('id="matrix-row-one-notes"')[1]?.split("</tr>")[0] ?? "";
    expect(row).not.toBe("");
    return row;
  };
  const englishRow = notesRow(await render("en-US"));
  // A tested app with a link keeps its link.
  expect(englishRow).toMatch(
    /href="https:\/\/example\.com\/a"[^>]*>\s*Photoshop\s*·\s*Hands-on/,
  );
  // A tested app without a link shows plain Hands-on text, not a link.
  expect(englishRow).toContain("PhotoCraft · Hands-on");
  expect(englishRow).not.toMatch(/<a[^>]*>\s*PhotoCraft\s*·/);
  // An untested app without a link shows nothing.
  expect(englishRow).not.toContain("Compositor ·");
  // The opened row still carries its note.
  expect(englishRow).toContain("A row note.");
  const germanRow = notesRow(await render("de-DE"));
  expect(germanRow).toMatch(
    /href="https:\/\/example\.com\/a"[^>]*>\s*Photoshop\s*·\s*Selbst getestet/,
  );
  expect(germanRow).toContain("PhotoCraft · Selbst getestet");
  expect(germanRow).not.toMatch(/<a[^>]*>\s*PhotoCraft\s*·/);
  expect(germanRow).not.toContain("Compositor ·");
});
it("keeps app links and visible switching advice in the generated guides", async () => {
  const request = new Request(siteUrl + "/apps/alternatives/photoshop/");
  const page = await loader({ params: { slug: "photoshop" }, request });
  if (!("title" in page)) throw new Error("Expected a comparison");
  const html = renderToStaticMarkup(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <MemoryRouter>
        <StoreAlternatives page={page} />
      </MemoryRouter>
    </AgentNativeI18nProvider>,
  );
  // oracle-change: The opening switch compares the same layered poster in both editors.
  const opening = html.split('id="interface"')[0] ?? "";
  const hero = opening
    .split(">")
    .find((image) =>
      image.includes(
        'src="/store-preview/guides/photocraft/window-photocraft.webp"',
      ),
    );
  expect(hero).toContain('loading="eager"');
  // The note under the pictures says they come from the Mac app.
  expect(html.split('id="interface"')[0]).not.toContain("<video");
  expect(html).toContain("lake-compositor.webp");
  expect(opening).toContain("window-photoshop.webp");
  expect(opening).not.toContain("photocraft-color-off.webp");
  // oracle-change: A three-way comparison offers both reviews without a single-app hero.
  expect(html).toContain('href="/apps/reviews/photocraft/"');
  expect(html).toContain('href="/apps/reviews/compositor/"');
  // oracle-change: Keep the full product name in the comparison heading and directory.
  expect(html).toContain("Best free Adobe Photoshop alternatives in 2027");
  // oracle-change: Installed visitors can open the app inside the Get dialog.
  expect(html).not.toContain('href="agentnative-app:');
  expect(html).toContain("layered PSD");
  // oracle-change: The feature report replaces the duplicate product bullet list.
  // oracle-change: Compact section navigation links directly to the feature table.
  expect(html).toContain('href="#matrix"');
  expect(html).toContain('id="matrix"');
  expect(html).toContain('id="matrix-psd-handoff"');
  // oracle-change: GIMP’s Linux comparison adds a performance section and both menu links.
  expect(html).toContain('id="performance"');
  const sections = ["matrix", "file-compatibility", "performance"];
  const nav = html
    .match(/<nav[^>]*>.*?<\/nav>/gs)
    ?.find((n) => n.includes('href="#matrix"'));
  assert.isDefined(nav);
  for (const [markup, pattern] of [
    [html, / id="([^"]+)"/g],
    [nav, / href="#([^"]+)"/g],
    [nav, / value="([^"]+)"/g],
  ] as const) {
    const ids = [...markup.matchAll(pattern)]
      .map((match) => match[1])
      .filter((id) => sections.some((section) => section === id));
    expect(ids).toEqual(sections);
  }
  // oracle-change: Mods link to their own pages.
  expect(html).toContain("/apps/mods/photocraft-history-wipe/");
  expect(html).toContain("Partial");
  // oracle-change: The comparison now includes the tested GIMP cutout instead of Compare edits.
  expect(html).toContain("Foreground Select");
  // oracle-change: The feature summary keeps the version and method in the linked evidence.
  // oracle-change: The file count moved from the feature note to PSD compatibility.
  // oracle-change: The files now run in both Mac apps, so the grade names each app's count.
  expect(html).toContain("PhotoCraft passed 17 of the 22 files");
  expect(html).toContain("Compositor passed nine");
  // oracle-change: Feature notes link to the Mac app checks, not the browser study.
  expect(html).toContain("fieldwork/visual/README.md");
  expect(html).not.toContain("photocraft/editing/README.md");
  // oracle-change: The note now tells tested checks apart from documented ones.
  expect(html).toContain("come from documentation or source code");
  // oracle-change: The note names the label too, so match the row label itself.
  expect(html).toContain("Hands-on</");
  // oracle-change: The shared example compares the same live type in three native exports.
  // oracle-change: The poster before the edit shows no app, so only the reviews have it.
  for (const app of ["photoshop", "photocraft", "compositor"])
    expect(html).toContain("riviera-" + app + "-label.webp");
  expect(html).not.toMatch(/compositor-(day|night)\.webp|info-label\.png/);
  expect(html).not.toContain("jungle-");
  expect(html).toContain("template-edits.md");
  expect(html).not.toContain("Compositor · Mods");
  expect(html).not.toContain("Work in layers to change one part");
  // oracle-change: Keep the recommendation below the comparison.
  expect(html.indexOf('id="recommendation"')).toBeGreaterThan(
    html.indexOf('id="file-compatibility"'),
  );
  expect(html).not.toContain("Open source Adobe Photoshop alternative");
  // oracle-change: The actual migration test is now the lead, without generic FAQs.
  // oracle-change: The visible lead highlights key phrases while metadata stays plain.
  expect(page.description).not.toContain("**");
  expect(decodeHtml(html.replace(/<\/?strong[^>]*>/g, ""))).toContain(
    page.description,
  );
  expect(html).not.toContain("How can I customize");
  expect(html.split('id="score-photocraft"')[0]).not.toContain(
    'href="/download/#store=app/photocraft"',
  );
  let quotedGuides = 0;
  for (const { path, markdown } of pages) {
    if (!path.startsWith("/apps/alternatives/")) continue;
    const quotes = markdown?.match(/^> “.+” \[.+\]\(.+\)$/gm) ?? [];
    if (quotes.length) quotedGuides++;
    expect([...new Set(quotes)]).toEqual(quotes);
  }
  expect(quotedGuides).toBeGreaterThan(0);
  const markdown = pages.find(
    (p) => p.path === "/apps/alternatives/photoshop/",
  )?.markdown;
  // oracle-change: The page now shows each app's own good and bad points. The text version keeps the summaries.
  const guide = alternativesGuide("photoshop");
  const reviews = [
    guide?.original.review,
    ...Object.values(guide?.apps ?? {}).map(({ review }) => review),
  ].filter((review) => review !== undefined);
  // oracle-change: The Photoshop guide now reviews GIMP too.
  expect(reviews).toHaveLength(4);
  const words = html.replace(/<\/?strong[^>]*>/g, "");
  for (const { good, bad } of reviews)
    for (const point of [...good, ...bad])
      expect(words).toContain(
        renderToStaticMarkup(<>{point.replaceAll("**", "")}</>),
      );
  // oracle-change: Compositor has too few reports for a summary of what people love.
  expect(markdown?.match(/Users love\b/g)).toHaveLength(2);
  expect(markdown?.match(/Users miss\b/g)).toHaveLength(3);
  for (const output of [html, markdown]) {
    // oracle-change: Secondary suggestions name the original product in both formats.
    expect(output).toContain("Other alternatives to Adobe Photoshop");
    expect(output).toContain("https://www.photopea.com/");
    // oracle-change: Both formats include the new Linux comparison and omit the older diagnostics.
    expect(output).toContain("Open the 604 MB PSD");
    expect(output).not.toMatch(
      /340 MB|Launch to Open dialog|visual\/layers\.md|Duplicate a layer|Undo the duplication|Write PNG after Save/,
    );
    expect(output).not.toContain("These tasks were timed separately.");
  }
  expect(
    pages.filter(({ path }) => path.endsWith("/alternatives/photoshop/")),
  ).toHaveLength(DOCS_LOCALES.length);
  expect(new Set(pages.map(({ path }) => path)).size).toBe(pages.length);
  // oracle-change: Steve approved showing the counts from the first report on, on December 24, 2026.
  const reports = (count: number) =>
    feedbackMarkdown({
      name: "Example",
      sources: [{ label: "Reddit", counts: [count, 0, 0], href: "" }],
    });
  for (const n of [1, 2])
    expect(reports(n)).toBe(
      `Not yet graded · ${n} report${n === 1 ? "" : "s"} · ${n} positive, 0 mixed, 0 negative · Sources: Reddit`,
    );
  expect(reports(9)).toContain("A (100) · 9 reports · small sample");
  expect(reports(10)).toContain("A (100) · 10 reports · ");
  expect(reports(40)).toContain("A (100) · 40 reports · ");
  for (const { markdown } of pages)
    expect(markdown).not.toMatch(/Scored reports · 0\b/);
  expect(buildAlternativesPages("false")).toEqual([]);
});

// oracle-change: Retired names follow the same missing-guide path in every locale.
it("returns 404 for an unknown guide in every locale", async () => {
  const slug = "unknown";
  for (const locale of DOCS_LOCALES) {
    const path = sitePathForLocale("/apps/alternatives/unknown/", locale);
    const params =
      locale === "en-US" ? { slug } : { slug, locale: locale.toLowerCase() };
    expect(
      await loader({ params, request: new Request(siteUrl + path) }),
    ).toMatchObject({
      init: { status: 404 },
    });
  }
});

it.each([
  // oracle-change: The checked Figma guide has its own file. The test below covers its app, mods and prices.
  [
    "photoshop",
    // oracle-change: Compositor and PhotoCraft both show 66.5 overall, so the page’s tie order keeps Compositor first.
    "compositor",
    "History wipe",
    "https://www.adobe.com/products/photoshop/plans.html",
  ],
])(
  "pairs the %s trial with the featured editor and plan source",
  async (slug, app, mod, source) => {
    const path = "/apps/alternatives/" + slug + "/";
    const page = await loader({
      params: { slug },
      request: new Request(siteUrl + path),
    });
    if (!("title" in page)) throw new Error("Expected a comparison");
    expect(page.items[0]?.path).toBe("/apps/store/" + app + "/");
    // oracle-change: Design guides now surface the same published mods as the Store catalog.
    expect(
      page.tasks.filter((t) => t.mod.app === app).map((t) => t.mod.id),
    ).toEqual(
      modsForApp(app)
        .filter(isReleasedMod)
        .map((m) => m.id),
    );
    const html = renderToStaticMarkup(
      <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
        <MemoryRouter initialEntries={[path]}>
          <StoreAlternatives page={page} />
        </MemoryRouter>
      </AgentNativeI18nProvider>,
    );
    const markdown = pages.find((entry) => entry.path === path)?.markdown;
    // oracle-change: Both editors are visible before the core matrix. The optional prose comparison follows it.
    // oracle-change: Credit the official panel guide independently of our own captures.
    assert(page.decision);
    expect(decodeHtml(html)).toContain(page.decision.reference.url);
    expect(html.indexOf(page.decision.reference.label)).toBeGreaterThan(
      html.indexOf('id="interface"'),
    );
    // oracle-change: The three-way comparison follows the matrix with pricing, then links to each review.
    expect(
      html.indexOf(slug === "photoshop" ? 'id="prices"' : 'id="differences"'),
    ).toBeGreaterThan(html.indexOf('id="matrix"'));
    // oracle-change: show the month of the evidence refresh, keeping exact dates in the report.
    expect(html.indexOf("Last updated December 2026")).toBeGreaterThan(
      html.indexOf("</table>"),
    );
    expect(html).not.toContain("Try the sample PSD");
    // oracle-change: Download and deep link are handled in one setup dialog.
    expect(html).not.toContain('href="agentnative-app:');
    expect(html).toContain(
      slug === "photoshop"
        ? 'href="/apps/reviews/photocraft/"'
        : 'href="/download/#store=app/' + app + '"',
    );
    // oracle-change: Use the editor showing the same file readers can download.
    expect(html).toContain('src="' + page.shot?.src);
    for (const content of [html, markdown]) {
      expect(content).toContain(source);
      expect(content).toContain(mod);
      expect(content).toContain(
        slug === "photoshop"
          ? "/apps/reviews/photocraft/"
          : "/download/#store=app/" + app,
      );
    }
  },
);

it("omits the retired diagram and PDF exercises in every language", () => {
  const diagrams = pages.filter((p) =>
    p.path.endsWith("/alternatives/tldraw/"),
  );
  expect(diagrams).toHaveLength(DOCS_LOCALES.length);
  for (const page of diagrams) {
    for (const suffix of [
      ".tldr",
      ".excalidraw",
      "-palette.tldr",
      "-palette.excalidraw",
    ]) {
      // oracle-change: The old simulated paste ran in the opposite direction from the current file comparison.
      expect(page.markdown).not.toContain(
        "/store-preview/samples/bug-triage" + suffix,
      );
    }
    expect(page.markdown).not.toContain("Triage");
  }
  expect(
    pages
      .filter((p) => p.markdown?.includes("fieldwork-ordered.pdf"))
      .map((p) => p.path),
    // oracle-change: The checked Figma guide replaced that exercise, so no guide sends readers to the file.
  ).toEqual([]);
});

// oracle-change: Lead with the two editors that open Figma files, regardless of scores.
it("leads the Figma guide with FigCraft and OpenPencil before Agent-Native Design", async () => {
  const path = "/apps/alternatives/figma/";
  const page = await loader({
    params: { slug: "figma" },
    request: new Request(siteUrl + path),
  });
  if (!("title" in page)) throw new Error("Expected a comparison");
  expect(page.items.map((item) => item.path)).toEqual([
    "/apps/store/figcraft/",
    "/apps/store/openpencil/",
    "/apps/store/design/",
  ]);
  expect(
    page.tasks.filter((t) => t.mod.app === "figcraft").map((t) => t.mod.id),
  ).toEqual(
    modsForApp("figcraft")
      .filter(isReleasedMod)
      .map((m) => m.id),
  );
  const html = renderToStaticMarkup(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <MemoryRouter initialEntries={[path]}>
        <StoreAlternatives page={page} />
      </MemoryRouter>
    </AgentNativeI18nProvider>,
  );
  const markdown = pages.find((entry) => entry.path === path)?.markdown;
  expect(html.indexOf('id="prices"')).toBeGreaterThan(
    html.indexOf('id="matrix"'),
  );
  expect(html).toContain('href="/download/#store=app/figcraft"');
  // oracle-change: The Figma opening explains the handoff to teammates who stay in Figma.
  const opening = alternativesGuide("figma")?.lead;
  assert(opening);
  expect(
    decodeHtml(html.split("<table")[0]?.replace(/<[^>]+>/g, "") ?? ""),
  ).toContain(opening.replaceAll("**", ""));
  expect(markdown).toContain(opening);
  const section =
    html.split('id="option-figcraft"')[1]?.split('id="option-openpencil"')[0] ??
    "";
  expect(section).toMatch(
    /href="\/apps\/reviews\/figcraft\/"[^>]*border-solid|border-solid[^>]*href="\/apps\/reviews\/figcraft\/"/,
  );
  expect(section.indexOf("/download/#store=app/figcraft")).toBeGreaterThan(
    section.indexOf("Read our FigCraft review"),
  );
  expect(markdown).toContain("/apps/store/figcraft/");
  for (const content of [html, markdown])
    expect(content).toContain("https://www.figma.com/pricing/");
  for (const [id, name] of [
    ["figcraft", "FigCraft"],
    ["openpencil", "OpenPencil"],
  ]) {
    expect(html).toContain('href="/apps/reviews/' + id + '/"');
    expect(html).toContain("Read our " + name + " review");
    expect(markdown).toContain(
      `[Read our ${name} review](${siteUrl}/apps/reviews/${id}/)`,
    );
  }
  // Agent-Native Design has no review, so nothing links to one.
  expect(html).not.toContain("Read our Agent-Native Design review");
  expect(markdown).not.toContain("Read our Agent-Native Design review");
});

it.each([
  "photoshop",
  // oracle-change: Acrobat, Word, Lightroom, Figma and Illustrator now bring their own checked page files, without the old exercise.
  // oracle-change: The checked tldraw guide has no exercise, which is tested below.
])(
  "puts the decision and sources before the %s exercise on both surfaces",
  async (slug) => {
    const path = "/apps/alternatives/" + slug + "/";
    const page = await loader({
      params: { slug },
      request: new Request(siteUrl + path),
    });
    if (!("choice" in page) || !page.choice)
      throw new Error("Missing comparison " + slug);
    const { choice } = page;
    const report = choice.voices.at(0);
    assert.isDefined(report);
    // oracle-change: Speed grades order the apps, so the exercise app is listed but no longer has to be first.
    expect(page.items.map((item) => item.name)).toContain(choice.columns[0]);
    const html = renderToStaticMarkup(
      <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
        <MemoryRouter>
          <StoreAlternatives page={page} />
        </MemoryRouter>
      </AgentNativeI18nProvider>,
    );
    const markdown = pages.find((entry) => entry.path === path)?.markdown;
    // oracle-change: Design guides now introduce the request inline beside the mod examples.
    const shown = decodeHtml(html);
    expect(shown).toContain(page.decision ? choice.prompt : "<blockquote");
    expect(markdown).toContain("> " + choice.prompt);
    // oracle-change: The hub link follows All when more than one app offers mods.
    const mixed = new Set(page.tasks.map(({ mod }) => mod.app)).size > 1;
    expect(html).toContain(
      mixed ? 'href="/apps/mods/"' : "/apps/mods/?app=" + page.primaryId,
    );
    if (slug === "photoshop") {
      // oracle-change: The PSD handoff section replaces the old two-editor summary.
      for (const content of [shown, markdown]) {
        assert.isDefined(content);
        for (const term of [
          "/apps/reviews/photocraft/",
          "/apps/reviews/compositor/",
          ...[...choice.voices, ...choice.sources].map(({ url }) => url),
        ])
          assert.include(content, term);
        assert.notInclude(content, "Where they differ");
      }
      return;
    }
    for (const [, left, right] of choice.rows) {
      for (const cell of [left, right]) {
        const parts = cell.split("**");
        expect(parts).toHaveLength(3);
        const phrase = parts.at(1);
        assert.isDefined(phrase);
        expect(phrase.trim()).toBeTruthy();
        expect(shown).toContain(">" + phrase + "</strong>");
        expect(markdown).toContain("**" + phrase + "**");
      }
    }
    expect(html).not.toContain("**");
    for (const content of [shown, markdown]) {
      if (!content) throw new Error("No comparison content");
      expect(content).toContain("Where they differ");
      for (const { url } of [...choice.voices, ...choice.sources])
        expect(content).toContain(url);
      for (const [heading] of choice.rows) expect(content).toContain(heading);
      expect(content.indexOf("Where they differ")).toBeLessThan(
        content.indexOf(report.url),
      );
    }
  },
);

it("leaves out the old exercise and leads with Tidy diagram for Excalidraw", async () => {
  const slug = "tldraw";
  const page = await loader({
    params: { slug },
    request: new Request(siteUrl + "/apps/alternatives/tldraw/"),
  });
  // oracle-change: The checked guide has no decision table or return trip, and still leads with Tidy diagram.
  if (!("tasks" in page)) throw new Error("Missing comparison");
  expect(page.choice).toBeUndefined();
  expect(page.tasks.at(0)?.mod.id).toBe("excalidraw-tidy-diagram");
  expect(page.tasks.map(({ mod }) => mod.id).sort()).toEqual(
    modsForApp("excalidraw")
      .map((mod) => mod.id)
      .sort(),
  );
  const html = renderToStaticMarkup(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <MemoryRouter>
        <StoreAlternatives page={page} />
      </MemoryRouter>
    </AgentNativeI18nProvider>,
  );
  expect(html).not.toContain("return-trip.webp");
  expect(html).toContain("Miro alternatives");
  expect(html).toContain("Lucidchart alternatives");
});

it("names guide destinations and keeps app badges off directory links", async () => {
  const page = await loader({
    params: {},
    request: new Request(siteUrl + "/apps/alternatives/"),
  });
  if (!("items" in page)) throw new Error("Missing alternatives directory");
  const html = renderToStaticMarkup(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <MemoryRouter>
        <StoreAlternatives page={page} />
      </MemoryRouter>
    </AgentNativeI18nProvider>,
  );
  expect(page.items).toHaveLength(alternatives.length);
  for (const guide of alternatives) {
    // oracle-change: A card with a clip has its logo before the title's link, so
    // read from the link before it to the link after it.
    const parts = html.split('href="' + guide.path + '"');
    const card = [
      parts.at(0)?.split('href="').at(-1),
      parts.at(1)?.split('href="').at(0),
    ].join("");
    const name: string | undefined = page.items.find(
      ({ path }) => path === guide.path,
    )?.name;
    assert.isDefined(name);
    expect(name).not.toBe(guide.name);
    expect(card).toContain(name);
    // oracle-change: A guide shows the named product’s mark, paired with the app only for direct comparisons.
    expect(card).toContain("/store-preview/brands/" + guide.slug + ".png");
  }
  // oracle-change: Every English comparison now uses one title pattern.
  expect(html).toContain("Best free Figma alternatives in 2027");
  // oracle-change: Keep the full product name in the comparison heading and directory.
  expect(html).toContain("Best free Adobe Photoshop alternatives in 2027");
});

it("lets readers compare Miro alternatives before offering either app", async () => {
  const path = "/apps/alternatives/miro/";
  const page = await loader({
    params: { slug: "miro" },
    request: new Request(siteUrl + path),
  });
  if (!("items" in page)) throw new Error("Missing Miro guide");
  const html = renderToStaticMarkup(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <MemoryRouter>
        <StoreAlternatives page={page} />
      </MemoryRouter>
    </AgentNativeI18nProvider>,
  );
  const markdown = pages.find((entry) => entry.path === path)?.markdown;
  assert.isDefined(markdown);
  for (const content of [html, markdown]) {
    // oracle-change: The checked grid has its own rows, and names the feature this way.
    expect(content).toContain("Turn Mermaid text into a diagram");
    // oracle-change: The comparison now leads directly into the products.
    expect(content).not.toContain("For a team retrospective");
    expect(content).not.toContain("Moving an existing board");
    // oracle-change: A single feature matrix replaces the duplicated prose table.
    expect(content).toContain("Feature comparison");
    // oracle-change: The verdict is now a question, also named in the page navigation.
    // oracle-change: The page lead reworded this text.
    const verdict = content.lastIndexOf("Should you switch?");
    expect(content.indexOf("Feature comparison")).toBeLessThan(verdict);
    // oracle-change: The guide cites Miro’s pricing page for plan limits.
    expect(content).toContain("https://miro.com/pricing/");
    // oracle-change: Only Miro’s help center says it has no offline mode, so the grid cites it.
    expect(content).toContain(
      "https://help.miro.com/hc/en-us/articles/360017731553-System-requirements",
    );
    for (const app of ["excalidraw", "mermaid"]) {
      // oracle-change: The Markdown edition of a guide with its own file links each app's Store page.
      const get =
        content === html
          ? html.indexOf("/download/#store=app/" + app)
          : content.lastIndexOf(
              "/apps/store/" + app + "/",
              content.indexOf("## Pictures"),
            );
      // oracle-change: Each app's Get button now sits in its own section. The Markdown edition lists the apps before the comparison too.
      expect(get).toBeGreaterThan(
        content === html
          ? html.indexOf('id="option-' + app + '"')
          : content.indexOf("## Top alternatives"),
      );
      expect(get).toBeLessThan(verdict);
      expect(content).toContain("/apps/store/" + app + "/");
    }
  }
  const intro = html.split('id="option-excalidraw"')[0];
  assert.isDefined(intro);
  expect(intro).toContain('href="#option-mermaid"');
  expect(intro.split("<h1")[0]).toContain("/store-preview/brands/miro.png");
  // oracle-change: The checked guide opens the Excalidraw section with its own words.
  const words =
    // oracle-change: The app’s own sentence is the only one above the good points.
    alternativesGuide("miro")?.apps.excalidraw?.intro;
  assert.isDefined(words);
  // oracle-change: Compare the full introduction across the inline benefit highlight.
  const plain = words.replaceAll("**", "");
  const visible = (markup: string) =>
    decodeHtml(markup.replace(/<\/?strong\b[^>]*>/g, ""));
  expect(visible(intro)).not.toContain(plain);
  expect(visible(html)).toContain(plain);
  expect(html).toMatch(
    /<strong[^>]*>join by link without signing up<\/strong>/,
  );
  expect(intro).not.toContain("agentnative-app:");
  // oracle-change: Excalidraw shows our own clips and no Store screenshot.
  const apps:
    | Partial<NonNullable<ReturnType<typeof alternativesGuide>>["apps"]>
    | undefined = alternativesGuide("miro")?.apps;
  expect(apps?.excalidraw?.slides?.map(({ src }) => src)).toEqual([
    excalidrawPlan.poster,
    excalidrawStroke.poster,
  ]);
  const first = apps?.mermaid?.slides?.at(0)?.src;
  assert.isDefined(first);
  expect(html).toContain(first);
});

it("shows Google Docs above its alternatives heading", async () => {
  const slug = "google-docs";
  const path = "/apps/alternatives/google-docs/";
  const page = await loader({
    request: new Request(siteUrl + path),
    params: { slug },
  });
  if (!("title" in page)) throw new Error("Expected a comparison");
  const html = renderToStaticMarkup(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <MemoryRouter initialEntries={[path]}>
        <StoreAlternatives page={page} />
      </MemoryRouter>
    </AgentNativeI18nProvider>,
  );
  const [opening, heading] = html.split("<h1");
  assert.isDefined(heading);
  // oracle-change: Each comparison opens with the product readers want to replace.
  expect(opening).toContain("/store-preview/brands/google-docs.png");
  expect(heading.split("</h1>")[0]).toContain(
    "Best free Google Docs alternatives in 2027",
  );
});

it.each(["capcut", "google-photos"])(
  "links to the comparison before offering Get in the app section on %s",
  async (slug) => {
    const path = "/apps/alternatives/" + slug + "/";
    const page = await loader({
      request: new Request(siteUrl + path),
      params: { slug },
    });
    if (!("title" in page)) throw new Error("Expected a comparison");
    const html = renderToStaticMarkup(
      <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
        <MemoryRouter initialEntries={[path]}>
          <StoreAlternatives page={page} />
        </MemoryRouter>
      </AgentNativeI18nProvider>,
    );
    // oracle-change: Kdenlive also offers Get. Verify each action follows its own heading.
    const firstAction = html.indexOf(
      "/download/#store=app/" + (slug === "capcut" ? "filmcraft" : "immich"),
    );
    for (const id of slug === "capcut" ? ["kdenlive"] : ["immich"]) {
      const heading = html.indexOf('id="option-' + id + '"');
      expect(heading).toBeGreaterThan(0);
      expect(html.indexOf("/download/#store=app/" + id)).toBeGreaterThan(
        heading,
      );
    }
    expect(firstAction).toBeGreaterThan(0);

    const app = slug === "capcut" ? "FilmCraft" : "Immich";
    expect(page.title).toContain(
      slug === "capcut" ? "CapCut" : "Google Photos",
    );
    const table = html.indexOf('id="matrix"');
    // oracle-change: The apps with their pictures come first now, then Features. The verdict comes after feedback.
    const gallery = html.indexOf('id="interface"');
    // oracle-change: When a different app leads, the introduction links to the comparison instead of installing the Store app.
    const compare = html.indexOf('href="#interface">Compare the apps</a>');
    expect(compare).toBeGreaterThan(0);
    expect(gallery).toBeGreaterThan(compare);
    const section = html.indexOf('id="option-' + app.toLowerCase() + '"');
    expect(section).toBeGreaterThan(gallery);
    expect(firstAction).toBeGreaterThan(section);
    expect(table).toBeGreaterThan(gallery);
    expect(html.indexOf('id="recommendation"')).toBeGreaterThan(
      html.indexOf('id="reports"'),
    );
    const markdown = pages.find((entry) => entry.path === path)?.markdown;
    assert.isDefined(markdown);
    // oracle-change: Both guides bring their own recommendation and sources.
    const guide = guideData(slug);
    assert.isDefined(guide?.takeaway);
    expect(markdown).toContain(guide.takeaway);
    const url =
      slug === "google-photos"
        ? "https://docs.immich.app/features/command-line-interface"
        : "https://www.capcut.com/help/export-videos-in-capcut";
    expect(html).toContain(url);
    expect(markdown).toContain(url);

    expect(page.description).not.toContain("x64");
    expect(html).not.toContain("**");
    const opening = html.split("<h1")[0];
    // oracle-change: Each comparison opens with the product readers want to replace.
    expect(opening).toContain("/store-preview/brands/" + slug + ".png");
    // oracle-change: The opening picture is the first picture of the guide's first app.
    const id = slug === "capcut" ? "concat" : "immich";
    const heroSrc = alternativesGuide(slug)?.apps[id]?.slides?.at(0)?.src;
    // oracle-change: An app whose review has no pictures shows none above the grades.
    const bare = withoutPictures(id);
    const listing = storeApps.find((entry) => entry.id === id);
    assert.isDefined(bare ? listing : heroSrc);
    const listed = listing ? appScreenshots(listing).map(({ src }) => src) : [];
    const hidden = bare ? [...listed, ...(heroSrc ? [heroSrc] : [])] : [];
    const above = html.split("<table")[0];
    for (const src of hidden) expect(above).not.toContain(src);
    const hero = bare ? firstAction : html.indexOf('src="' + heroSrc);
    // oracle-change: The comparison link precedes the picture, Get stays with the product.
    expect(bare || compare < hero).toBe(true);
    // oracle-change: The pictures come before the feature table.
    expect(bare || hero < table).toBe(true);
    expect(html.slice(gallery)).not.toContain("optional Zoom clicks mod");
    // oracle-change: The two Get links stay with each editor. The mod tab now opens on Kdenlive instead of FilmCraft.
    expect(
      html.split("/download/#store=app/" + app.toLowerCase()),
    ).toHaveLength(3);
  },
);

it("keeps the CapCut and Shotcut speed grades together with the explanation in HTML and Markdown", async () => {
  const renderGuide = async (locale: DocsLocale) => {
    const path = sitePathForLocale("/apps/alternatives/capcut/", locale);
    const page = await loader({
      request: new Request(siteUrl + path),
      params: { slug: "capcut", locale },
    });
    if (!("title" in page)) throw new Error(path);
    const messages = await loadDocsMessages(locale);
    assert(messages);
    const html = renderToStaticMarkup(
      <AgentNativeI18nProvider
        catalog={docsI18nCatalog}
        initialLocale={locale}
        initialMessages={messages}
      >
        <MemoryRouter initialEntries={[path]}>
          <StoreAlternatives page={page} />
        </MemoryRouter>
      </AgentNativeI18nProvider>,
    );
    const markdown = pages.find((entry) => entry.path === path)?.markdown;
    assert(markdown);
    const headers = decodeHtml(
      html.match(/<thead>[\s\S]*?<\/thead>/)?.at(0) ?? "",
    ).replace(/<[^>]+>/g, " ");
    expect(headers).toContain(messages.col.features);
    return {
      page,
      html,
      markdown,
      headers,
      performance: messages.col.performance,
    };
  };
  const hub = await loader({
    params: {},
    request: new Request(siteUrl + "/apps/alternatives/"),
  });
  if (!("title" in hub)) throw new Error("Missing comparisons");
  const cards = renderToStaticMarkup(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <MemoryRouter>
        <StoreAlternatives page={hub} />
      </MemoryRouter>
    </AgentNativeI18nProvider>,
  );
  expect(cards).toContain("/apps/alternatives/capcut/");
  expect(cards).not.toMatch(
    /We timed opening|4\.94 seconds in Shotcut|CapCut · Performance/,
  );
  const en = await renderGuide("en-US");
  expect(en.headers).toContain("Performance");
  expect(en.markdown).toContain("Performance · C");
  expect(en.markdown).toContain("Performance · D");
  // oracle-change: The explanation is in “About these grades”, right under the table.
  const introduction = en.html.slice(
    en.html.indexOf("</table>"),
    en.html.indexOf('id="interface"'),
  );
  // oracle-change: The notes are about close calls and opening; they don’t bring the old Mac app note back.
  for (const text of [introduction, en.markdown]) {
    expect(text).not.toContain("Without the opening job");
    expect(text).not.toContain("applies to the Mac app");
  }
  for (const locale of DOCS_LOCALES.filter((code) => code !== "en-US")) {
    // oracle-change: Current paired translations show every letter with the shared explanation.
    const { page, html, markdown, headers, performance } =
      await renderGuide(locale);
    expect(headers).toContain(performance);
    // oracle-change: There is no shared note now, so the translated test itself must load.
    expect(page.fieldwork?.trial?.runs).toHaveLength(5);
    // oracle-change: CapCut, Concat and Shotcut now have a note beside the grade.
    expect(page.translatedSpeedNotes).toHaveLength(3);
    // oracle-change: Timed again on December 30.
    expect(page.originalScores?.performance).toBeCloseTo(57.62, 2);
    expect(page.scores?.map((row) => row.performance)).toHaveLength(4);
    for (const row of page.scores ?? [])
      expect(row.performance).toBeTypeOf("number");
    expect(markdown).not.toContain("## Grades");
    expect(markdown).not.toContain(performance + " ·");
    // oracle-change: The translated test now provides a destination for each grade link.
    expect(html).toContain('href="#performance"');
    expect(html).toContain('id="performance"');
    expect(markdown).not.toMatch(/#performance|id="performance"/);
  }
});

// oracle-change: No test has a shared note beside its grades any more, so there is none to lose in translation.

it("keeps English editorial perspectives out of localized comparison guides", () => {
  for (const slug of [
    "miro",
    "lucidchart",
    "google-photos",
    "capcut",
    "vs-code",
  ]) {
    const guide = alternativeGuide(slug);
    const perspective =
      // oracle-change: A guide with its own file brings its own recommendation.
      guideData(slug)?.takeaway ??
      guide?.perspective?.heading ??
      guide?.takeaway;
    assert.isDefined(perspective);
    const path = "/apps/alternatives/" + slug + "/";
    const variants = pages.filter((entry) => entry.path.endsWith(path));
    expect(variants).toHaveLength(DOCS_LOCALES.length);
    expect(
      variants
        .filter((entry) => entry.markdown?.includes(perspective))
        .map((entry) => entry.path),
    ).toEqual([path]);
  }
});

function gradeDisclosure(html: string, heading: string) {
  const body = html.split(heading).at(1)?.split("</details>").at(0);
  assert(body, heading);
  return body;
}

it("gives every English comparison a table and sourced questions that start closed", async () => {
  for (const { slug, path } of alternatives) {
    const page = await loader({
      params: { slug },
      request: new Request(siteUrl + path),
    });
    if (!("title" in page)) throw new Error(path);
    const html = renderToStaticMarkup(
      <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
        <MemoryRouter>
          <StoreAlternatives page={page} />
        </MemoryRouter>
      </AgentNativeI18nProvider>,
    );
    // oracle-change: A pilot improvement must reach both direct and multi-product guides.
    expect(html).not.toMatch(
      /What we tried|What people reported|At a glance|What did .*? keep in 20 /,
    );
    // A Features grade’s panel lists the features behind it.
    expect(html).not.toMatch(/checked enough of [^<]*features to grade them/);
    // oracle-change: Every guide opens with the same grade table, one row per product.
    const table =
      html.split('aria-label="Grades for each app"')[1]?.split("</table>")[0] ??
      "";
    // oracle-change: Skydive presents its evidence in the feature grid without a grades table.
    // oracle-change: The dictation trial has its own speed letters outside the main grade table.
    const hasGrades = !["openai-skydive", "wispr-flow"].includes(slug);
    expect(Boolean(table)).toBe(hasGrades);
    expect(table.match(/scope="row"/g) ?? []).toHaveLength(
      !hasGrades
        ? 0
        : 1 +
            page.items.length +
            (alternativesGuide(slug)?.outside?.length ?? 0),
    );
    // oracle-change: A column is left out until one of the alternatives has a grade in it. Features and Development always stay.
    const grades = (page.scores ?? []).map((row) => appValues(guideScore(row)));
    const graded = [
      // oracle-change: One app with a score is enough for Overall, the original included.
      [
        "Overall",
        [originalValues(page.originalScores), ...grades].some(
          ({ overall }) => overall !== null,
        ),
      ],
      ["Features", true],
      // oracle-change: Compatibility stays without a grade too, wherever the apps open files or projects.
      [
        "Compatibility",
        [originalValues(page.originalScores), ...grades].some(
          ({ cells }) => cells[1]?.applies !== false,
        ),
      ],
      ["Performance", grades.some(({ cells }) => cells[2]?.value != null)],
      // oracle-change: User feedback shows only with a grade, the original’s included. The counts are further down.
      [
        "User feedback",
        [originalValues(page.originalScores), ...grades].some(
          ({ cells }) => cells[3]?.value != null,
        ),
      ],
      ["Development", true],
    ] as const;
    expect(
      graded.map(([column]) => [
        column,
        table.includes(
          ">" +
            // oracle-change: Lightroom’s file test is camera RAW only.
            (slug === "lightroom" && column === "Compatibility"
              ? "RAW support"
              : column) +
            "</th>",
        ),
      ]),
    ).toEqual(graded.map(([name, show]) => [name, hasGrades && show]));
    const columns = graded.flatMap(([column, shown]) =>
      hasGrades && shown ? [] : [column],
    );
    for (const column of columns)
      expect(html).not.toMatch(new RegExp(" · " + column + " · [A-D] · "));
    // Each Store app's own section can get it, even when the page has only one.
    const group = alternatives.find((guide) => guide.slug === slug);
    for (const { id, name } of group?.apps ?? []) {
      const section = html
        .split(`id="option-${id}"`)[1]
        ?.split('id="option-')[0]
        ?.split('id="matrix"')[0];
      // oracle-change: A held app has no Get button until its fix ships.
      expect(section).toContain(name);
      expect([section].join("").includes("Get " + name)).toBe(isReleased(id));
    }
    expect(html).toContain('id="prices"');
    expect(html.includes("returned to the diagram’s original position")).toBe(
      slug === "miro",
    );
    if (slug === "photoshop") {
      assert.include(html, "If you keep that plan for Lightroom");
      assert.include(
        html,
        "https://www.adobe.com/products/photoshop/plans.html",
      );
    }
    // oracle-change: store-guide-links checks all fragment targets in every locale.
    // oracle-change: The first app follows the grades and the page navigation, with nothing in between.
    expect(html).toMatch(
      /<\/nav><section id="interface"[^>]*><h2 [^>]*>[^<]*<\/h2><section id="option-/,
    );
    // oracle-change: The apps lead, and User feedback stays inside each app's section. Features and Compatibility follow the last one.
    expect(html.indexOf('id="matrix"')).toBeGreaterThan(
      html.lastIndexOf(' id="option-'),
    );
    // oracle-change: A workflow’s pictures are in the section of the app they show, never in one of their own.
    expect(html).not.toMatch(/id="workflows"|>Workflows</);
    const markdown = pages.find((entry) => entry.path === path)?.markdown;
    expect(markdown).not.toContain("## What’s it like to use?");
    for (const id of (
      {
        granola: ["meetily", "yogurt"],
        "wispr-flow": ["handy", "hex", "openwhispr"],
        lucidchart: ["drawio"],
      } as Record<string, string[]>
    )[slug] ?? []) {
      const section = html
        .split('id="option-' + id + '"')[1]
        ?.split('id="option-')[0];
      expect(section).toContain("/download/#store=app/" + id);
      expect(section).not.toContain(">Visit ");
    }
    if (slug === "granola") {
      const about = gradeDisclosure(html, "About these grades");
      assert.lengthOf(about.match(/Only launch met the one-second/g) ?? [], 1);
      assert.include(html, "Only launch took a median of at least one second");
      assert.include(html, "while the notice was visible");
      for (const time of ["0.86", "5.16", "0.42", "0.62"]) {
        assert.include(html, time + " seconds");
      }
      for (const source of [
        "/issues/448",
        "/issues/444",
        "/discussions/1720",
        "/issues/377",
      ]) {
        assert.include(html, source);
        assert.include(markdown ?? "", source);
      }
      assert.include(html, "/apps/store/meetily/");
      assert.include(html, "/download/#store=app/meetily");
      const version = storeApps.find((app) => app.id === "anarlog")?.version;
      if (!version) throw new Error("Missing Anarlog Store version");
      for (const output of [html, markdown ?? ""]) {
        assert.include(output, version);
        assert.include(output, "Apple Speech");
      }
      // oracle-change: Anarlog now has a managed Apple silicon installer.
      assert.include(html, "/apps/store/anarlog/");
      assert.include(html, "/download/#store=app/anarlog");
      assert.include(markdown ?? "", "/apps/store/anarlog/");
      // oracle-change: Desktop 0.2.2588 installs Yogurt from the Store.
      assert.include(html, "/apps/store/yogurt/");
      assert.include(markdown ?? "", "/apps/store/yogurt/");
    }
    const { placed } = studyPictures(slug, [
      ...(group?.apps ?? []),
      ...(alternativesGuide(slug)?.outside ?? []),
    ]);
    for (const [id, pictures] of placed)
      for (const { src } of pictures) {
        const section = html
          .split(`id="option-${id}"`)[1]
          ?.split(/id="(?:option-|matrix")/)[0];
        expect(section).toContain(src);
        expect(markdown).toContain(src);
      }
    // oracle-change: Untimed checks retain evidence without a performance anchor or score.
    // oracle-change: A separate pair can have verified tasks even when the full matrix has no times.
    const timed =
      hasGuideTimings(page.fieldwork?.trial) ||
      // oracle-change: The checked VS Code guide leaves out the old timings, like any other guide without a trial.
      page.fieldwork?.additionalTrials?.some(hasGuideTimings) === true;
    const ids = [
      "interface",
      ...(html.includes('id="reports"') ? ["reports"] : []),
      "matrix",
      ...(html.includes('id="file-compatibility"')
        ? ["file-compatibility"]
        : []),
      // oracle-change: The dictation guide has timings without a Development section.
      ...(timed ? ["performance"] : []),
      // oracle-change: Every guide has public activity again, since Thunderbird joined the mail and calendar pages.
      ...(hasGrades ? ["development", "customization"] : []),
      ...(html.includes('id="editor-mods"') ? ["editor-mods"] : []),
      "recommendation",
      "questions",
    ];
    expect(Boolean(page.scores?.length)).toBe(hasGrades);
    for (const row of page.scores ?? []) {
      expect(html.split('id="score-' + row.id + '"')).toHaveLength(2);
    }
    expect(html.includes('id="performance"')).toBe(timed);
    expect(html).not.toMatch(
      /href="#scoring" aria-label="[^"]+ · Performance"/,
    );
    expect(html).not.toMatch(/More tasks ·\s*·/);
    expect(html).not.toMatch(/5\.59 seconds|1\.42 seconds/);
    expect(table).not.toContain("#psd-reader");
    expect(!timed && table.includes('href="#performance"')).toBe(false);
    let previous = -1;
    for (const id of ids) {
      const pos = html.indexOf('id="' + id + '"');
      expect(pos).toBeGreaterThan(previous);
      previous = pos;
    }
    const [article, tail] = html.split('id="questions"');
    if (!tail) throw new Error("Missing questions on " + path);
    expect(article).toMatch(/<table|role="table"/);
    const section = tail.split("</section>")[0] ?? "";
    const items = section.match(/<details\b[\s\S]*?<\/details>/g) ?? [];
    // oracle-change: Each guide now includes at least five sourced questions.
    // oracle-change: The checked DataGrip guide answers four.
    expect(items.length).toBeGreaterThanOrEqual(slug === "datagrip" ? 4 : 5);
    for (const item of items) {
      expect(item).not.toMatch(/<details[^>]*\bopen[ =>]/);
      expect(item).toMatch(/<summary[^>]*>[^<]+\?/);
      expect(item).toMatch(/href="(?:https:\/\/|\/|#)[^"]+"/);
    }
  }
});

it.each(["tinypng", "lucidchart", "miro", "outlook"])(
  "offers a full-size screenshot with a descriptive label on %s",
  async (slug) => {
    const path = "/apps/alternatives/" + slug + "/";
    const page = await loader({
      params: { slug },
      request: new Request(siteUrl + path),
    });
    if (!("title" in page)) throw new Error("Expected a comparison");
    const html = renderToStaticMarkup(
      <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
        <MemoryRouter initialEntries={[path]}>
          <StoreAlternatives page={page} />
        </MemoryRouter>
      </AgentNativeI18nProvider>,
    );
    const screenshots = Array.from(
      html.matchAll(/<[i]mg\s[^>]*loading="eager"[^>]*>/g),
      (match) => match[0],
    );
    // oracle-change: Excalidraw and Squoosh show the cleared clips from their own sections, so the first app opens each guide.
    // oracle-change: Thunderbird adds a third screenshot to the Outlook guide.
    // oracle-change: Miro’s own board joins the two alternatives in the opening.
    expect(screenshots).toHaveLength(3);
    expect(
      screenshots.some((shot) =>
        shot.includes("miro-original-2026-12-28-nobar.png"),
      ),
    ).toBe(slug === "miro");
    expect(
      screenshots.some((shot) =>
        // oracle-change: The new Outlook capture shows a full inbox and an open message.
        shot.includes("northpier-inbox.png"),
      ),
    ).toBe(slug === "outlook");
    // oracle-change: Excalidraw opens both guides with the first picture of its clip.
    expect(Boolean(screenshots[0]?.includes("/excalidraw-clip"))).toBe(
      slug === "miro" || slug === "lucidchart",
    );
    for (const screenshot of screenshots) {
      const alt = screenshot.match(/alt="([^"]+)"/)?.[1];
      expect(alt).toBeTruthy();
      expect(page.items.map((item) => item.name)).not.toContain(alt);
    }
    for (const screenshot of screenshots.slice(0, 1)) {
      const src = screenshot.match(/src="([^"]+)"/)?.[1];
      expect(html).toContain('href="' + src + '"');
    }
    // oracle-change: The checked TinyPNG guide replaced the old size-limit test, so its 199 kB result is gone.
    expect(html).not.toContain("199 kB");
    // oracle-change: The checked Outlook guide says this in its answer about the Store version.
    expect(html.includes("can read mail you saved on this computer")).toBe(
      slug === "outlook",
    );
  },
);

it("shows the same query in both apps in the DataGrip guide and Markdown", async () => {
  const path = "/apps/alternatives/datagrip/";
  const page = await loader({
    request: new Request(siteUrl + path),
    params: { slug: "datagrip" },
  });
  if (!("title" in page)) throw new Error("Missing DataGrip guide");
  const html = renderToStaticMarkup(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <MemoryRouter initialEntries={[path]}>
        <StoreAlternatives page={page} />
      </MemoryRouter>
    </AgentNativeI18nProvider>,
  );
  // oracle-change: The checked guide shows its own pictures of the same two apps instead of the old CSV test.
  const gallery = html.split('id="interface"')[1]?.split('id="matrix"')[0];
  expect(gallery).toContain(
    "/store-preview/guides/datagrip/query-datagrip.webp",
  );
  expect(gallery).toContain(
    "/store-preview/guides/datagrip/query-dbeaver.webp",
  );
  // oracle-change: The checked guide leaves out the typed query, so both editions show the same query pictures.
  expect(page.reading).toBeUndefined();
  const markdown = enabledPages.find((item) => item.path === path)?.markdown;
  expect(markdown).toContain("/guides/datagrip/query-datagrip.webp");
  expect(markdown).toContain("/guides/datagrip/query-dbeaver.webp");
});

it("says which edition of Pixelmator Pro has the grade", async () => {
  const path = "/apps/alternatives/pixelmator/";
  const page = await loader({
    params: { slug: "pixelmator" },
    request: new Request(siteUrl + path),
  });
  if (!("title" in page)) throw new Error("Missing Pixelmator Pro guide");
  const html = decodeHtml(
    renderToStaticMarkup(
      <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
        <MemoryRouter initialEntries={[path]}>
          <StoreAlternatives page={page} />
        </MemoryRouter>
      </AgentNativeI18nProvider>,
    ),
  );
  const markdown = enabledPages.find((item) => item.path === path)?.markdown;
  // oracle-change: The note says which Pixelmator Pro the grades cover without the version number.
  const edition =
    "Pixelmator Pro’s grades are for the version that comes with Apple’s subscription";
  expect(originalValues(page.originalScores).cells[0]?.value).not.toBeNull();
  expect(html.split('id="interface"')[0]).toContain(edition);
  expect(markdown).toContain(edition);
  // oracle-change: Same versions, said in plainer words.
  const timed =
    "The Compositor times are for 1.9.5. We haven’t timed 2.1.1, the version most of this page covers.";
  expect(html.split('id="interface"')[0]).toContain(timed);
  expect(markdown?.split("## Top alternatives")[0]).toContain(timed);
});

it("names the version we timed in the reader’s language", async () => {
  const page = await loader({
    params: { slug: "pixelmator", locale: "de-de" },
    request: new Request(siteUrl + "/de-de/apps/alternatives/pixelmator/"),
  });
  if (!("title" in page)) throw new Error("Missing Pixelmator Pro guide");
  const messages = await loadDocsMessages("de-DE");
  if (!messages) throw new Error("Missing German catalog");
  const html = decodeHtml(
    renderToStaticMarkup(
      <AgentNativeI18nProvider
        catalog={docsI18nCatalog}
        initialLocale="de-DE"
        initialMessages={messages}
      >
        <MemoryRouter initialEntries={["/de-de/apps/alternatives/pixelmator/"]}>
          <StoreAlternatives page={page} />
        </MemoryRouter>
      </AgentNativeI18nProvider>,
    ),
  );
  // oracle-change: Same version, said in plainer words.
  expect(html).toContain("Die Zeiten für Compositor gelten für 1.9.5.");
});

it("shows the alternatives first and the original app last", async () => {
  const path = "/apps/alternatives/lightroom/";
  const page = await loader({
    params: { slug: "lightroom" },
    request: new Request(siteUrl + path),
  });
  if (!("title" in page)) throw new Error("Missing Lightroom guide");
  const html = renderToStaticMarkup(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <MemoryRouter initialEntries={[path]}>
        <StoreAlternatives page={page} />
      </MemoryRouter>
    </AgentNativeI18nProvider>,
  );
  // The front picture is darktable’s first slide, so its clip plays there too.
  expect(html.split("<table")[0]).toContain("<video");
  const order = [
    ...Object.keys(alternativesGuide("lightroom")?.apps ?? {}),
    "original",
  ].map((id) => "option-" + id);
  expect(order.length).toBeGreaterThan(2);
  const found = (text: string, pattern: RegExp) =>
    [...text.matchAll(pattern)].map(([, id]) => id);
  expect(found(html, / id="(option-[^"]+)"/g)).toEqual(order);
  // The menu marks the app being read, so it follows the page.
  const menu = html.split('popover="auto"')[1]?.split("</ul>")[0] ?? "";
  expect(found(menu, /href="#(option-[^"]+)"/g)).toEqual(order);
  // The table keeps the original first, to compare against.
  const table = html.split("<tbody")[1]?.split("</tbody>")[0] ?? "";
  expect(found(table, /href="#(option-[^"]+)"/g)[0]).toBe("option-original");
  const markdown =
    enabledPages.find((item) => item.path === path)?.markdown ?? "";
  const products = markdown
    .split("## Top alternatives")[1]
    ?.split("\n## ")[0]
    ?.match(/^### .+/gm);
  expect(products).toHaveLength(order.length);
  expect(products?.at(-1)).toContain("Lightroom");
});

it.each([
  ["photoshop", "photocraft"],
  ["premiere-pro", "filmcraft"],
  ["final-cut-pro", "filmcraft"],
  ["capcut", "filmcraft"],
  ["powerpoint", "deckcraft"],
])(
  "keeps the %s guide’s %s window, which its text describes",
  async (slug, id) => {
    const request = new Request(siteUrl + "/apps/alternatives/" + slug + "/");
    const page = await loader({ params: { slug }, request });
    if (!("title" in page)) throw new Error("Expected a comparison");
    const html = renderToStaticMarkup(
      <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
        <MemoryRouter>
          <StoreAlternatives page={page} />
        </MemoryRouter>
      </AgentNativeI18nProvider>,
    );
    const poster = appClip({ id })?.poster;
    assert.isDefined(poster);
    expect(html).not.toContain(poster);
  },
);

it.each([
  ["after-effects", "effectcraft"],
  ["after-effects", "hyperframes"],
  ["solidworks", "solidcraft"],
])(
  "shows the clip at the top of the %s guide and in %s’s section",
  async (slug, id) => {
    const request = new Request(siteUrl + "/apps/alternatives/" + slug + "/");
    const page = await loader({ params: { slug }, request });
    if (!("title" in page)) throw new Error("Expected a comparison");
    const html = renderToStaticMarkup(
      <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
        <MemoryRouter>
          <StoreAlternatives page={page} />
        </MemoryRouter>
      </AgentNativeI18nProvider>,
    );
    const poster = appClip({ id })?.poster;
    assert.isDefined(poster);
    expect(html.split("<table")[0]).toContain(poster);
    const section = html.split(`id="option-${id}"`).at(1);
    // oracle-change: SolidWorks shows the cutaway still in the section instead of repeating the hero.
    expect(section?.split("</section>")[0]).toContain(
      id === "solidcraft" ? "cutaway-solidcraft.webp" : poster,
    );
  },
);

it.each(DOCS_LOCALES)(
  "keeps the three meeting apps without speed grades in %s",
  async (locale) => {
    const path = sitePathForLocale("/apps/alternatives/granola/", locale);
    const page = await loader({
      params: { slug: "granola", locale: locale.toLowerCase() },
      request: new Request(siteUrl + path),
    });
    if (!("title" in page)) throw new Error("Missing guide: " + path);
    const speeds = page.scores?.map((row) => row.performance);
    expect(speeds).toEqual([null, null, null]);
    const notes = page.translatedSpeedNotes;
    expect(notes).toHaveLength(locale === "en-US" ? 0 : 1);
    const bundle = loadGuideI18n(locale, "comparison", "granola");
    for (const note of notes) {
      for (const name of ["Yogurt", "Anarlog", "Meetily"]) {
        const key = "gr:alternatives/granola:" + name + ":Performance.s";
        expect(note).toContain(name);
        expect(note).toContain(bundle?.[key]?.t);
      }
      expect(note).not.toContain("Only launch met the one-second threshold");
    }
  },
);

it.each([
  [
    "arc",
    "Leistung (Brave Browser): Diese Bewertung ist ein Grenzfall. Mit einer ausgelassenen Runde liegt der Wert zwischen 49.5 und 50.3.",
  ],
  ["solidworks", "Wir haben SolidCraft 0.71.0 unter Windows gemessen."],
  ["granola", "Granolas Nutzungsbedingungen verbieten Benchmarks."],
  [
    "wispr-flow",
    "Für eine Gesamtnote fehlen noch die Bewertung der Versionshistorie und die Auswertung der Nutzerberichte.",
  ],
  [
    "lightroom",
    "Wir haben die Geschwindigkeit von Lightroom Classic gemessen, der Desktop-App aus demselben Adobe-Abo.",
  ],
])(
  "says what readers need to know about the speed grades on the German %s page",
  async (slug, note) => {
    const path = "/de-de/apps/alternatives/" + slug + "/";
    const page = await loader({
      params: { slug, locale: "de-de" },
      request: new Request(siteUrl + path),
    });
    if (!("title" in page)) throw new Error("Missing guide: " + slug);
    const messages = await loadDocsMessages("de-DE");
    if (!messages) throw new Error("Missing German catalog");
    const html = decodeHtml(
      renderToStaticMarkup(
        <AgentNativeI18nProvider
          catalog={docsI18nCatalog}
          initialLocale="de-DE"
          initialMessages={messages}
        >
          <MemoryRouter initialEntries={[path]}>
            <StoreAlternatives page={page} />
          </MemoryRouter>
        </AgentNativeI18nProvider>,
      ),
    );
    expect(html).toContain(note);
    if (slug === "arc") {
      const about = gradeDisclosure(html, messages.grades.about);
      assert.notInclude(about, "Arc stopped working on Mac and Windows");
    }
    if (slug === "granola") {
      const about = gradeDisclosure(html, messages.grades.about);
      assert.lengthOf(about.match(/Nur der App-Start erreichte/g) ?? [], 1);
      assert.include(html, "Nur beim Start erreichte der Median");
      assert.include(html, "während des Hinweises keinen Klick");
      for (const time of ["0,86", "5,16", "0,42", "0,62"]) {
        assert.include(html, time + " Sekunden");
      }
    }
  },
);

it.each([
  ["photoshop", ["photocraft", "compositor"]],
  ["capcut", ["filmcraft", "shotcut", "kdenlive"]],
  ["premiere-pro", ["filmcraft"]],
  // oracle-change: Final Cut Pro’s page now times FilmCraft itself, so it has no borrowed note.
] as const)(
  "keeps %s speed grades with their translated limits",
  async (slug, ids) => {
    for (const locale of ["de-DE", "hi-IN"] as const) {
      const path = sitePathForLocale(
        "/apps/alternatives/" + slug + "/",
        locale,
      );
      const page = await loader({
        params: { slug, locale },
        request: new Request(siteUrl + path),
      });
      if (!("title" in page)) throw new Error(path);
      const messages = await loadDocsMessages(locale);
      assert(messages);
      const html = renderToStaticMarkup(
        <AgentNativeI18nProvider
          catalog={docsI18nCatalog}
          initialLocale={locale}
          initialMessages={messages}
        >
          <MemoryRouter initialEntries={[path]}>
            <StoreAlternatives page={page} />
          </MemoryRouter>
        </AgentNativeI18nProvider>,
      );
      if (slug === "photoshop") {
        const review = sitePathForLocale("/apps/reviews/photocraft/", locale);
        assert(
          html.includes('href="' + review + '#template-test"'),
          "Keep the review language and section",
        );
        for (const section of ["matrix", "prices"]) {
          const content = html
            .split('id="' + section + '"')
            .at(1)
            ?.split("</section>")
            .at(0);
          assert(
            content?.includes('href="' + review + '"'),
            path + section + " missing " + review,
          );
        }
      }
      for (const id of ids) {
        const row = page.scores?.find((item) => item.id === id);
        assert(row, path + id);
        const note = "performanceNote" in row ? row.performanceNote : undefined;
        const translated =
          typeof note === "string" &&
          page.translatedSpeedNotes.some((text) => text.includes(note)) &&
          decodeHtml(html).includes(note);
        // oracle-change: Paired trials explain all rows together, including rows without an individual note.
        const paired = page.fieldwork?.trial?.pairedGradeNotice;
        // oracle-change: All three are graded in one test with Photoshop itself, so there is nothing to explain beside their grades.
        const direct =
          page.fieldwork?.trial?.runs.some((run) => run.app === "PhotoCraft") &&
          ["compositor", "gimp", "photocraft"].includes(id);
        // oracle-change: A row with no note has nothing to translate.
        expect(
          row.performance === null ||
            !note ||
            direct ||
            translated ||
            Boolean(paired && decodeHtml(html).includes(paired)),
        ).toBe(true);
        const headers = html.match(/<thead>[\s\S]*?<\/thead>/)?.[0] ?? "";
        const column = [
          ...headers.matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>/g),
        ].findIndex((match) => match.at(1)?.includes(messages.col.performance));
        const cells = html
          .split('id="score-' + id + '"')
          .at(1)
          ?.split("</tr>")
          .at(0);
        assert(cells || column === -1, path + id);
        const cell = [
          ...(cells ?? "").matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/g),
        ];
        const value = column > 0 ? cell.at(column - 1)?.at(1) : undefined;
        expect(Boolean(value?.includes("<strong"))).toBe(
          row.performance !== null,
        );
        expect(html).not.toContain("FilmCraft got its speed letter");
      }
    }
  },
);

it("says what the original costs once, above the comparison's price cards", () => {
  const plans = originalGuide("figma")?.plans;
  assert(plans);
  const markdown = pages.find(
    (entry) => entry.path === "/apps/alternatives/figma/",
  )?.markdown;
  assert.isDefined(markdown);
  expect(markdown.split(plans)).toHaveLength(2);
  expect(markdown).toContain(`## Price\n\n${plans}\n\n- [`);
});

it("keeps every Photoshop app and overall score when localized speed notes are unavailable", async () => {
  const slug = "photoshop";
  const locale = "ja-JP";
  const path = sitePathForLocale("/apps/alternatives/photoshop/", locale);
  const page = await loader({
    params: { slug, locale },
    request: new Request(siteUrl + path),
  });
  const en = await loader({
    params: { slug },
    request: new Request(siteUrl + "/apps/alternatives/photoshop/"),
  });
  assert("title" in page && "title" in en && en.scores);
  const scores = en.scores.map((row) => localizedSpeed(row, true));
  const messages = await loadDocsMessages(locale);
  assert(messages);
  const html = renderToStaticMarkup(
    <AgentNativeI18nProvider
      catalog={docsI18nCatalog}
      initialLocale={locale}
      initialMessages={messages}
    >
      <MemoryRouter initialEntries={[path]}>
        <StoreAlternatives page={{ ...page, stage2: null, scores }} />
      </MemoryRouter>
    </AgentNativeI18nProvider>,
  );
  expect(html).toContain('id="score-gimp"');
  const gimp = html.split('id="score-gimp"').at(1)?.split("</tr>").at(0);
  expect(gimp).toContain("開く操作のみ");
  expect(gimp).not.toContain("opening files only");
  expect(html).not.toContain('href="#option-gimp"');
  for (const original of en.scores) {
    const row = scores.find((item) => item.id === original.id);
    assert(row);
    const product = appValues(guideScore(row));
    const english = appValues(guideScore(original));
    expect(product.overall).toBe(english.overall);
    expect(product.measured).toBe(english.measured);
    expect(product.cells.at(2)?.value).toBeNull();
    expect(html).toContain('id="score-' + row.id + '"');
  }
});

for (const { slug, names, sources } of [
  {
    slug: "openai-skydive",
    names: ["Freefall", "Opensky", "DeskDive", "LocalDive"],
    sources: [3443, 902, 365, 444].map((id) => "/issues/" + id),
  },
  {
    slug: "wispr-flow",
    names: ["Hex", "Handy", "OpenWhispr"],
    sources: [
      "/issues/4027",
      // oracle-change: The single-speaker error rate from a competitor was removed.
      ...[44899087, 50898156, 47225335, 50052237].map((id) => "item?id=" + id),
    ],
  },
]) {
  it.each(["en-US", "de-DE"] as const)(
    "shows an ungraded " + slug + " grid with Get only for released apps in %s",
    async (locale) => {
      const path = "/apps/alternatives/" + slug + "/";
      const page = await loader({
        params: { slug, locale: locale.toLowerCase() },
        request: new Request(siteUrl + path),
      });
      assert("title" in page);
      expect(page.items).toEqual([]);
      const html = renderToStaticMarkup(
        <AgentNativeI18nProvider
          catalog={docsI18nCatalog}
          initialLocale={locale}
        >
          <MemoryRouter initialEntries={[path]}>
            <StoreAlternatives page={page} />
          </MemoryRouter>
        </AgentNativeI18nProvider>,
      );
      expect(html).toContain("/store-preview/brands/" + slug + ".png");
      for (const source of sources) expect(html).toContain(source);
      expect(html).not.toContain('id="customization"');
      for (const match of html.matchAll(/href="#([^"]+)"/g))
        expect(html).toContain('id="' + match[1] + '"');
      expect(html.includes("https://github.com/anomalyco/hex")).toBe(
        slug === "wispr-flow",
      );
      for (const name of names) {
        expect(html).toContain('id="option-' + name.toLowerCase() + '"');
        const id = name.toLowerCase();
        // oracle-change: Desktop 0.2.2305 makes OpenWhispr available through Get.
        // oracle-change: Handy now has a website listing with Get.
        const listed = id === "hex" || id === "handy" || id === "openwhispr";
        expect(html.includes("/apps/store/" + id + "/")).toBe(listed);
        expect(html.includes("/download/#store=app/" + id + '"')).toBe(listed);

        expect(html).not.toContain('id="score-' + name.toLowerCase() + '"');
      }
    },
  );
}

async function germanSpeedPage(slug: string) {
  const path = "/de-de/apps/alternatives/" + slug + "/";
  const page = await loader({
    params: { slug, locale: "de-de" },
    request: new Request(siteUrl + path),
  });
  if (!("title" in page)) throw new Error(path);
  const messages = await loadDocsMessages("de-DE");
  assert(messages);
  const renderPage = (data: typeof page) =>
    renderToStaticMarkup(
      <AgentNativeI18nProvider
        catalog={docsI18nCatalog}
        initialLocale="de-DE"
        initialMessages={messages}
      >
        <MemoryRouter initialEntries={[path]}>
          <StoreAlternatives page={data} />
        </MemoryRouter>
      </AgentNativeI18nProvider>,
    );
  const checkLinks = (html: string) => {
    expect(html.includes('id="performance"')).toBe(true);
    expect(html.split("<tbody")[1]?.split("</tbody>")[0]).toContain(
      'href="#performance"',
    );
  };
  const html = renderPage(page);
  checkLinks(html);
  expect(html.includes("Speed grades here come from two tests")).toBe(false);
  return { page, html, checkLinks, renderPage };
}

// oracle-change: Conductor and TablePlus each have one session covering all three apps.
it.each(["conductor", "tableplus"])(
  "links all three German %s grades to the shared session",
  async (slug) => {
    const { page, html } = await germanSpeedPage(slug);
    expect(page.separateTests).toBeFalsy();
    const grades = html.split("<tbody")[1]?.split("</tbody>")[0];
    assert(grades);
    expect(grades.match(/href="#performance"/g)).toHaveLength(3);
    expect(html).not.toContain("war in zwei Tests dabei");
    expect(html).not.toContain("kommt in zwei Vergleichen vor");
  },
);

// oracle-change: One Mac session on December 28 now grades all three apps, Material Maker included.
it("links German Designer timings for all three apps", async () => {
  const { page, html } = await germanSpeedPage("substance-3d-designer");
  expect(page.separateTests).toBeFalsy();
  expect(html).not.toContain("Material Maker nicht direkt gegen Designer");
  const maker = html.split('id="score-material-maker"')[1]?.split("</tr>")[0];
  expect(maker).toContain('href="#performance"');
});

it("links German Midjourney grades to a chart supplied only as an additional trial", async () => {
  const { page, checkLinks, renderPage } = await germanSpeedPage("midjourney");
  const fieldwork = page.fieldwork;
  assert(fieldwork?.trial);
  checkLinks(
    renderPage({
      ...page,
      fieldwork: {
        ...fieldwork,
        trial: undefined,
        additionalTrials: [fieldwork.trial],
      },
    }),
  );
});

it("shows FigCraft Claude UI customization, distinguishes OpenDesign and Figma, and covers Penpot limits on /apps/alternatives/figma/", async () => {
  const path = "/apps/alternatives/figma/";
  const page = await loader({
    params: { slug: "figma" },
    request: new Request(siteUrl + path),
  });
  if (!("title" in page)) throw new Error("Expected a comparison");
  const html = renderToStaticMarkup(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <MemoryRouter initialEntries={[path]}>
        <StoreAlternatives page={page} />
      </MemoryRouter>
    </AgentNativeI18nProvider>,
  );
  const markdown = pages.find((entry) => entry.path === path)?.markdown ?? "";
  const figma = alternativesGuide("figma");
  assert(figma);
  expect(figma.lead).toMatch(/\?$/);
  expect(figma.lead).not.toContain("FigCraft");
  expect(figma.lead).not.toContain("OpenPencil");
  expect(figma.quickTake).toContain("customize with Claude");
  const miroLead = alternativesGuide("miro")?.lead;
  expect(miroLead).toMatch(/\?$/);
  expect(miroLead).not.toContain("Excalidraw");
  expect(miroLead).not.toContain("Mermaid");
  const vsCodeLead = alternativesGuide("vs-code")?.lead;
  expect(vsCodeLead).toMatch(/\?$/);
  expect(vsCodeLead).not.toContain("Zed");
  expect(vsCodeLead).not.toContain("Cursor");
  const photoshopLead = alternativesGuide("photoshop")?.lead;
  expect(photoshopLead).toMatch(/\?$/);
  expect(photoshopLead).not.toContain("GIMP");
  expect(photoshopLead).not.toContain("PhotoCraft");
  const docsLead = alternativesGuide("google-docs")?.lead;
  expect(docsLead).toMatch(/\?$/);
  expect(docsLead).not.toContain("ONLYOFFICE");
  expect(docsLead).not.toContain("LibreOffice");
  const notionLead = alternativesGuide("notion")?.lead;
  expect(notionLead).toMatch(/\?$/);
  expect(notionLead).not.toContain("AppFlowy");
  expect(notionLead).not.toContain("AFFiNE");
  const prompt = figma.modPrompt;
  assert(prompt);
  // oracle-change(packages/docs/app/components/store-site/store-alternatives.test.tsx): Explode layers now leads FigCraft featured cards on /apps/alternatives/figma/ while Classic UI remains listed immediately in the FigCraft mods section.
  expect(html).toContain("/store-preview/mods/figcraft-explode-layers.webp");
  expect(html).toContain('id="mod-figcraft-explode-layers"');
  expect(html).toContain('id="mod-figcraft-classic-tools"');
  expect(html).toContain('id="mod-figcraft-stress-test-text"');
  expect(html).toContain(prompt);
  expect(markdown).toContain("> " + prompt);
  for (const content of [html, markdown]) {
    expect(content).toContain("Can I customize FigCraft with Claude?");
    // oracle-change: The same four facts in the rewritten answers.
    expect(content).toContain(
      "ask Claude to change FigCraft’s toolbar or panels",
    );
    expect(content).toContain(
      "To tag @Claude in design comments instead, use OpenDesign",
    );
    expect(content).toContain("can’t open .fig files directly");
    expect(content).toContain("lose prototype links");
    expect(content).not.toContain(
      "Penpot Exporter plugin limitations, checked December 2026",
    );
  }
});
