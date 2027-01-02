import fs from "node:fs";
import os from "node:os";
import path from "path";
import { fileURLToPath } from "url";

import { loadConfigFromFile } from "vite";
import { assert, afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import {
  ARTICLES_BASE,
  ARTICLES_PAGE_SIZE,
  USE_CASES_BASE,
  articleMarkdown,
  type ArticleEntry,
} from "../lib/site-content";
import { loadSiteContentFromDisk } from "../lib/site-content-node";
import { inventoryPublicAssets } from "../nitro.config";
import {
  type SocialCard,
  socialCardPaths,
  socialCards,
} from "../scripts/social-cards";
import { DOCS_LOCALES, sitePathForLocale } from "./components/docs-locale";
import { reviewFor, reviews } from "./components/store-site/guides";
import { pictureCredit } from "./components/store-site/guides/picture-credits";
import { alternatives } from "./components/store-site/store-alternatives-data";
import {
  appDescriptions,
  appHighlights,
} from "./components/store-site/store-app-descriptions";
import { isReleased, storeApps } from "./components/store-site/store-content";
import { listingCopy } from "./components/store-site/store-listing-copy";
import { modBenefits } from "./components/store-site/store-mod-benefits";
import { unlistedHosts } from "./components/store-site/store-mod-hosts";
import { modSummary } from "./components/store-site/store-mods-copy";
import { mods, modVideo } from "./components/store-site/store-mods-data";
import { buildStorePages } from "./components/store-site/store-pages";
import { rankApps } from "./components/store-site/store-scoring";
import enUS from "./i18n/en-US";
import { guideScore } from "./lib/alternatives-pages.server";
import { storeMessages } from "./lib/store-messages.server";
import { benchmarkRows, guideScores } from "./lib/store-report.server";
import { reviewReport } from "./lib/store-review.server";
import {
  SITE_URL,
  buildAgentWebPages,
  buildSiteContentPages,
  buildPrerenderPaths,
  buildSitemapXml,
  sitemapPlugin,
} from "./vite-sitemap-plugin";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const AGENT_WEB_GENERATION_TIMEOUT_MS = 60_000;

// Vitest transforms ?raw in its own module graph. Vite must load the sitemap before those transforms exist.
it(
  "loads the production Vite config with the sitemap plugin",
  async () => {
    const loaded = await loadConfigFromFile(
      { command: "build", mode: "production" },
      path.join(rootDir, "vite.config.ts"),
    );
    expect(loaded?.config.plugins).toContainEqual(
      expect.objectContaining({ name: sitemapPlugin().name }),
    );
  },
  AGENT_WEB_GENERATION_TIMEOUT_MS,
);

function servesCard(
  publicDir: string,
  card: SocialCard,
  image: string | undefined,
) {
  if (!image) return false;
  // oracle-change: even screenshot-free pages now publish a branded JPEG.
  if (!image.startsWith("/store-preview/social/" + card.key + ".jpg?"))
    return false;
  if (!/\.jpg\?v=[a-f0-9]{16}$/.test(image)) return false;
  const file = path.join(publicDir, image.replace(/\?.*$/, ""));
  return fs.readFileSync(file).readUInt16BE(0) === 0xffd8;
}

describe("docs agent web generation", () => {
  let pages: ReturnType<typeof buildAgentWebPages>;

  beforeAll(() => {
    pages = buildAgentWebPages(rootDir);
  }, AGENT_WEB_GENERATION_TIMEOUT_MS);

  it("lists only translated how-to guides in each localized sitemap and directory", () => {
    const byPath = new Map(pages.map((page) => [page.path, page]));
    for (const locale of DOCS_LOCALES) {
      if (locale === "en-US") continue;
      const prefix = "/" + locale.toLowerCase() + "/apps/guides/";
      const directory = byPath.get(prefix);
      const copy = storeMessages[locale].store.howto;
      expect(directory?.title).toBe(copy.title);
      for (const [slug, guide] of [
        ["combine-pdfs", copy.combinePdfs],
        ["mermaid-to-excalidraw", copy.mermaidDrawing],
        ["open-webui-docker", copy.webuiDocker],
        ["claude-md", copy.claudeMd],
        ["raw-to-jpeg", copy.rawExport],
        ["fill-out-a-pdf-form", copy.fillForm],
        ["ghostty-split-panes", copy.splitPanes],
        ["opencode-vs-pi", copy.openCodePi],
        ["t3-code-vs-opencode", copy.t3OpenCode],
        ["ghostty-themes", copy.ghosttyThemes],
        ["mermaid-er-diagram", copy.mermaidEr],
        ["obsidian-templates", copy.obsidianTemplates],
        ["mermaid-sequence-diagram", copy.mermaidSequence],
        ["sql-to-er-diagram", copy.sqlDiagram],
        ["edit-text-in-a-psd", copy.editPsd],
        ["open-ai-file", copy.openAi],
        ["trace-a-png-logo", copy.traceLogo],
        ["vs-code-custom-snippets", copy.vsSnippets],
        ["delete-a-page-from-a-pdf", copy.deletePage],
      ] as const) {
        const path = prefix + slug + "/";
        expect(byPath.get(path)?.title).toBe(guide.title);
        expect(directory?.markdown).toContain("](" + path + ")");
      }
      const visio = sitePathForLocale("/apps/alternatives/visio/", locale);
      expect(byPath.get(visio)?.title).toBe(copy.visio.title);
      expect(directory?.markdown).toContain("](" + visio + ")");
      expect(byPath.has(prefix + "git-worktrees/")).toBe(false);
      expect(directory?.markdown).not.toContain("git-worktrees/");
    }
  });

  it("covers each indexed Store detail, guide, benchmark and framework page with a social card", () => {
    const publicDir = path.join(rootDir, "public");
    const cards = new Map(
      Array.from(socialCards(publicDir), (card) => [card.path, card]),
    );
    const pictures = Array.from(
      cards.values(),
      (card) => card.pictures ?? [],
    ).flat();
    expect(pictures.filter((src) => /denali-|zion-/i.test(src))).toEqual([]);
    const manifestFile = path.join(rootDir, ".generated/social-cards.json");
    const manifest = fs.existsSync(manifestFile)
      ? new Map(
          Object.entries<string>(
            JSON.parse(fs.readFileSync(manifestFile, "utf8")),
          ),
        )
      : undefined;
    const missing: string[] = [];
    const wrong: string[] = [];
    for (const page of socialCardPaths(pages)) {
      const card = cards.get(page);
      if (!card) throw new Error("Missing card for " + page);
      for (const src of card.pictures ?? []) {
        if (!fs.existsSync(path.join(publicDir, src.replace(/\?.*$/, ""))))
          missing.push(page + " " + src);
      }
      // The manifest exists only after a build.
      if (manifest && !servesCard(publicDir, card, manifest.get(page)))
        wrong.push(page);
    }
    expect(missing).toEqual([]);
    expect(wrong).toEqual([]);
  });

  // oracle-change: Each comparison has one canonical page for the article and its benchmark results.
  it("publishes one guide per comparison and links every score from the benchmark index", () => {
    const byPath = new Map(pages.map((page) => [page.path, page]));
    expect(byPath.has("/framework/")).toBe(true);
    const index = byPath.get("/oss-benchmarks/")?.markdown;
    expect(
      pages
        .filter((p) => p.path.startsWith("/oss-benchmarks/"))
        .map((p) => p.path)
        .sort(),
    ).toEqual(["/oss-benchmarks/", "/oss-benchmarks/methodology/"]);
    for (const { path, slug } of alternatives) {
      expect(index).toContain("](" + path + ")");
      const markdown = byPath.get(path)?.markdown;
      // oracle-change: Skydive has a feature comparison and no grades.
      // oracle-change: Wispr Flow and Skydive publish feature grids without grades.
      const graded = !["openai-skydive", "wispr-flow"].includes(slug);
      expect(markdown?.includes("## Grades")).toBe(graded);
      if (!graded) continue;
      expect(markdown).toContain("## Grades");
      expect(markdown).toContain("](" + SITE_URL + "/oss-benchmarks/)");
      expect(markdown).toContain(
        "](" + SITE_URL + "/oss-benchmarks/methodology/)",
      );
    }
    for (const row of benchmarkRows()) {
      const { id, slug, app } = row;
      const path = "/apps/alternatives/" + slug + "/";
      const review = "/apps/reviews/" + id + "/";
      // oracle-change: An app links to its review when the review compares it with the same original. The rest link to that original’s guide.
      const entry = reviewFor(id);
      const reviewed = entry?.original === slug;
      expect(reviewed && !byPath.has(review)).toBe(false);
      const destination = reviewed ? review : path + "#score-" + id;
      // oracle-change: Apps without a place yet are listed by name.
      const placed = rankApps([guideScore(row)]).ranked.length > 0;
      expect(index?.includes("(" + destination + ")")).toBe(placed);
      expect(placed || index?.includes(app.replace(/^Agent-Native /, ""))).toBe(
        true,
      );
      const page = byPath.get(path)?.markdown?.split("### [" + app + "](")[1];
      const own = byPath.get(review)?.markdown?.split("### " + app)[1];
      // oracle-change: A review and its comparison can use different speed tests and have different coverage.
      const guide = alternatives.find((item) => item.slug === slug);
      assert.isDefined(guide);
      const comparison = guideScores(guide).rows.find((item) => item.id === id);
      const sections = reviewed
        ? [[own, reviewReport(entry).score] as const]
        : [];
      if (page || !reviewed) {
        assert.isDefined(comparison, path + id);
        sections.push([page, comparison]);
      }
      for (const [section, onPage] of sections) {
        const scores = section?.split("### ")[0];
        assert.isDefined(scores, path + id);
        const { score, measured } = guideScore(onPage);
        expect(/- Overall · [A-D] · /.test(scores)).toBe(score !== null);
        expect(
          /- Overall · [A-D] · [\d.]+\/100 · \d+% tested/.test(scores),
        ).toBe(score !== null && measured < 100);
        expect(/- Performance · [A-D] · /.test(scores)).toBe(
          onPage.performance !== null,
        );
      }
    }
    // A grade nobody has yet has no field.
    const rows = index
      ?.split("\n")
      .filter((line) => / compared with /.test(line));
    // oracle-change: Comparison pages keep adding apps, so the index must list exactly the ranked ones.
    const { ranked } = rankApps(benchmarkRows().map(guideScore));
    // oracle-change: The matched three-job test includes TinyPNG and replaces the conversion-only grade.
    expect(rows?.find((line) => line.includes("[MAZANOKE]"))).toMatch(
      /; Performance · A · 100\/100 \(MAZANOKE finished all three jobs fastest/,
    );
    // oracle-change: Calc was retimed with Excel, GridCraft and GenOffice Sheets on December 28.
    // oracle-change: The speed grades are back, so LibreOffice Calc shows its Excel speed time again.
    // oracle-change: The December 30 retest (#12816) moved LibreOffice Calc from D 16.5 to C 53.
    // oracle-change: The second December 30 run moved it to C 56.6.
    expect(rows?.find((line) => line.includes("[LibreOffice Calc]"))).toMatch(
      /; Performance · C · 56\.6\/100/,
    );
    // oracle-change: Zen keeps its score, and the Arc caveat is in plainer words.
    expect(rows?.find((line) => line.includes("[Zen]"))).toMatch(
      /; Performance · A · 100\/100 \(We have no speed results for Arc, so we can’t say whether Zen or Brave is faster than Arc\./,
    );
    expect(ranked).not.toHaveLength(0);
    expect(rows).toHaveLength(ranked.length);
    // oracle-change: Performance counts toward Overall, so every ranked app shows the field.
    const timed = ranked.filter(({ performance }) => performance !== null);
    expect(timed).not.toHaveLength(0);
    expect(
      rows?.filter((line) => line.includes("; Performance · ")),
    ).toHaveLength(ranked.length);
    // oracle-change: Every line has a letter. Apps under 80% tested come last, under their own heading and without a place.
    const placed = ranked.filter(({ rank }) => rank !== null).length;
    expect(placed).toBeLessThan(ranked.length);
    for (const [i, line] of (rows ?? []).entries())
      expect(line).toMatch(
        i < placed
          ? /^- #\d+ · .*; Overall · [A-D] · /
          : /^- \[.*; Overall · [A-D] · /,
      );
    const testing = index?.split("### Still being tested")[1];
    expect(testing).toContain(rows?.at(placed));
    expect(testing).not.toContain(rows?.at(placed - 1));
    // oracle-change: Development grades come from counted work, so the index no longer names release months.
    expect(index).toContain("Development · A · 100/100");
    expect(index).not.toContain("(a release in");
    // oracle-change: The 19 published templates now earn a grade. The guide and reviews retain the sample details.
    for (const app of ["PhotoCraft", "Compositor"]) {
      const result = ranked.find((row) => row.app === app);
      assert(result?.compatibility);
      const { passed, total } = result.compatibility;
      expect(total).toBeGreaterThanOrEqual(10);
      const grade = ((100 * passed) / total).toFixed(1);
      expect(rows?.find((line) => line.includes("[" + app + "]"))).toContain(
        " " + grade + "/100",
      );
      const review = byPath.get(
        "/apps/reviews/" + app.toLowerCase() + "/",
      )?.markdown;
      // oracle-change: The guide shows the grade and says “most” or “about half”. The review keeps the exact count.
      expect(byPath.get("/apps/alternatives/photoshop/")?.markdown).toContain(
        grade,
      );
      expect(review).toContain(passed + " of " + total);
      expect(review).toContain(
        "free Photoshop templates from two design sites",
      );
      expect(review).not.toContain("Open a 340 MB PSD");
      // oracle-change: The review labels incomplete coverage only, including after the photo speed test.
      expect(review?.includes(result.measured + "% tested")).toBe(
        result.measured < 100,
      );
    }
    const pilot = "/apps/alternatives/conductor/";
    // oracle-change: The checked Conductor guide has no OpenCode section.
    expect(index).toContain("](" + pilot + ")");
    expect(byPath.get(pilot)?.markdown).toContain("T3 Code");
    expect(byPath.get(pilot)?.markdown).not.toContain("opencode-vs-t3-code");
  });

  it("compares the timed apps on a page that also lists apps we never timed", () => {
    const word = pages.find(
      ({ path }) => path === "/apps/alternatives/word/",
    )?.markdown;
    for (const app of ["Microsoft Word", "WordCraft", "LibreOffice Writer"])
      expect(word).toContain(
        "- Open an 836,000-word document · " + app + " · ",
      );
    expect(word).not.toContain("can’t be compared across apps");
    // oracle-change: All five grades now come from the same illustrated book.
    // The older two-app comparison below reports times only.
    expect(word).toContain(
      "LibreOffice Writer opened a very long illustrated document and replaced text in it soonest, and WordCraft saved it a little sooner.",
    );
    const sections = word?.split("### ");
    for (const [app, score] of Object.entries({
      "Microsoft Word": "D · 33",
      "LibreOffice Writer": "A · 100",
      "GenOffice Docs": "D · 15.4",
      WordCraft: "D · 48.8",
      "ONLYOFFICE Document Editor": "D · 6.7",
    })) {
      const section = sections?.find(
        (part) =>
          part.startsWith(app + "\n") || part.startsWith("[" + app + "]"),
      );
      expect(section).toContain("- Performance · " + score + "/100");
    }
    for (const app of ["GenOffice Docs", "LibreOffice Writer"])
      expect(word).toContain("- Replace 2,743 matches · " + app + " · ");
    const excel = pages.find(
      ({ path }) => path === "/apps/alternatives/excel/",
    )?.markdown;
    for (const app of ["Microsoft Excel", "GridCraft", "LibreOffice Calc"])
      expect(excel).toContain("- Sort by three columns · " + app + " · ");
    expect(excel).not.toContain("can’t be compared across apps");
    // oracle-change: The speed grades are back, so the Excel page no longer says they were removed.
    expect(excel).not.toContain("we’ve removed their speed grades for now");
    // oracle-change: A December 30 Mac test of GenOffice Sheets and Calc replaces the Linux one.
    expect(excel).not.toContain("No timing available for GenOffice Sheets.");
    expect(excel).not.toContain(
      "- Sort by three columns · GenOffice Sheets · ",
    );
    expect(excel).toContain("GenOffice Sheets 0.15.893 earned a C");
    expect(excel).toContain("LibreOffice Calc 26.8.4.1 earned an A");
    for (const app of ["GenOffice Sheets", "LibreOffice Calc"])
      expect(excel).toContain("- Find all 120 matches · " + app + " · ");
    // oracle-change: ONLYOFFICE has separate PDF timings outside the Acrobat test.
    const acrobat = pages.find(
      ({ path }) => path === "/apps/alternatives/acrobat/",
    )?.markdown;
    // oracle-change: The December 30 rerun names no winner for deleting and saving.
    expect(acrobat).toContain(
      "ONLYOFFICE was a little quicker at jumping between pages",
    );
    expect(acrobat).not.toContain("We haven’t timed ONLYOFFICE");
    for (const app of [
      "ONLYOFFICE Document Editor",
      "PdfCraft",
      "Stirling PDF",
      "Preview",
    ])
      expect(acrobat).toContain("- Jump to eight pages · " + app + " · ");
    const sheets = pages.find(
      ({ path }) => path === "/apps/alternatives/google-sheets/",
    )?.markdown;
    // oracle-change: LibreOffice Calc is now linked through GridCraft, and Univer Sheets no longer is.
    // oracle-change: GridCraft’s Excel grade now comes from the three jobs all four apps finished.
    // oracle-change: One Mac test on December 30 and 31 times all four apps on the Google Sheets page.
    expect(sheets).toContain(
      "Google Sheets, LibreOffice Calc and Univer Sheets get their speed grades from one test on one Mac. GridCraft ran the same jobs in it, but its grade in this table still comes from our Excel comparison and covers opening, pasting and saving.\n\nLibreOffice Calc’s overall grade sits right at the line between B and C. It’s a C at 74.9, and a tiny change in any of its scores could make it a B.",
    );
    expect(sheets).toContain(
      // oracle-change: The note now says which app the grade compares with.
      "GridCraft’s speed grade compares it with Excel, not Google Sheets.",
    );
    const finalCut = pages.find(
      ({ path }) => path === "/apps/alternatives/final-cut-pro/",
    )?.markdown;
    // oracle-change: FilmCraft was timed with Final Cut Pro on December 27 and 28.
    expect(finalCut).not.toContain("No timing available for FilmCraft.");
    for (const app of ["Final Cut Pro", "Kdenlive", "FilmCraft", "Shotcut"])
      expect(finalCut).toContain("- Open a 10-minute project · " + app + " · ");
  });

  it("connects the benchmark index to the Photoshop study and its data", () => {
    const byPath = new Map(pages.map((page) => [page.path, page]));
    expect(byPath.get("/oss-benchmarks/")?.markdown).toContain(
      "/apps/alternatives/photoshop/",
    );
    const study = byPath.get("/apps/alternatives/photoshop/")?.markdown;
    const methods = "/oss-benchmarks/methodology/";
    expect(byPath.get("/oss-benchmarks/")?.markdown).toContain(methods);
    expect(study).toContain(methods);
    expect(study).not.toMatch(/5\.59 seconds|1\.42 seconds/);
    // oracle-change: The study now reports passes in both Mac apps instead of web version matches.
    expect(study).toContain("17 looked right in PhotoCraft’s Mac app");
    expect(study).toContain("Compositor 2.1.1 managed nine");
    expect(byPath.get(methods)?.markdown).toContain(
      "scripts/store-evidence/psd-import/mac-apps/README.md",
    );
    expect(byPath.get(methods)?.markdown).toContain(
      "/apps/alternatives/photoshop/",
    );
    // oracle-change: The Mac study is the source for both editors' PSD results.
    expect(study).toContain(
      "scripts/store-evidence/psd-import/mac-apps/README.md",
    );
    expect(study).not.toContain("/store-preview/samples/psd/results.csv");
    // oracle-change: What people can bring along includes the trip back to Photoshop.
    expect(study).toContain("/psd-import/handoff/README.md");
  });
  it(
    "includes docs markdown mirrors for the start page and every section",
    () => {
      // oracle-change: /docs/ is the start page; Getting Started has its own address.
      const byPath = new Map(pages.map((page) => [page.path, page]));
      expect(byPath.get("/docs/")).toMatchObject({
        title: "Agent-Native docs",
        markdownPath: "/docs/index.md",
      });
      for (const slug of ["desktop", "mods", "skills", "mod-cli"]) {
        expect(byPath.get(`/docs/${slug}/`)?.markdownPath).toBe(
          `/docs/${slug}.md`,
        );
      }
      const gettingStarted = byPath.get("/docs/getting-started/");

      expect(gettingStarted).toMatchObject({
        title: "Getting Started",
        markdownPath: "/docs/getting-started.md",
      });
      expect(gettingStarted?.markdown).toContain("# Getting Started");
    },
    AGENT_WEB_GENERATION_TIMEOUT_MS,
  );

  it("publishes each workflow with its translated instructions and localized links", () => {
    const byPath = new Map(pages.map((page) => [page.path, page]));
    const ids = Object.keys(enUS.store.modGuides);
    expect(ids.length).toBeGreaterThanOrEqual(30);
    for (const locale of DOCS_LOCALES) {
      const guides = storeMessages[locale].store.modGuides;
      expect(Object.keys(guides).sort()).toEqual([...ids].sort());
      // oracle-change: These comparisons await verification in released Desktop.
      const {
        "svgedit-merge-shades": shades,
        "photocraft-keep-the-warp": warp,
        "photocraft-smooth-brush": brush,
        ...published
      } = guides;
      for (const [id, guide] of Object.entries({
        "svgedit-merge-shades": shades,
        "photocraft-keep-the-warp": warp,
        "photocraft-smooth-brush": brush,
      })) {
        expect(guide.workflow).toBeTruthy();
        const path = sitePathForLocale("/apps/mods/" + id + "/", locale);
        expect(byPath.has(path)).toBe(false);
      }
      for (const [id, guide] of Object.entries(published)) {
        const path = sitePathForLocale("/apps/mods/" + id + "/", locale);
        const page = byPath.get(path);
        expect(page?.title).toContain(guide.task);
        const mod = mods.find((entry) => entry.id === id);
        // oracle-change: Two English pages show one how-to line in place of the longer steps.
        expect(page?.markdown).toContain(
          (mod && modBenefits(mod.id, locale)?.howTo) ?? guide.workflow,
        );
        const still = mod && modVideo(mod)?.alone;
        // oracle-change: A clip that plays alone shows its own still here too.
        expect(page?.markdown).toContain(
          still ? "](" + still.poster + ")" : "![" + guide.alt + "]",
        );
        const discussion =
          "link" in guide ? "[" + guide.link + "](https://" : undefined;
        const sources =
          page?.markdown?.match(/\[[^\]\n]+\]\(https:\/\//g) ?? [];
        // oracle-change: A credit names its source and license, and links to the full credits.
        const credits =
          pictureCredit(
            (still && modVideo(mod)?.src) ??
              "/store-preview/mods/" + id + ".webp",
          )?.credits ?? [];
        const licensed = credits.some(({ license }) => license);
        expect(sources).toEqual([
          ...credits.flatMap(({ text, href, license }) => [
            ...(href?.startsWith("https://")
              ? ["[" + text + "](https://"]
              : []),
            ...(license ? ["[" + license.name + "](https://"] : []),
          ]),
          ...(licensed
            ? [
                "[" +
                  storeMessages[locale].templateLanding.assets.imageCredits +
                  "](https://",
              ]
            : []),
          ...(discussion ? [discussion] : []),
        ]);
        expect(page?.markdown).toContain(
          "](" + sitePathForLocale("/apps/mods/", locale) + ")",
        );
      }
      const extras = Object.entries(published).map(([id, guide]) => {
        const mod = mods.find((entry) => entry.id === id);
        return {
          path: sitePathForLocale("/apps/mods/" + id + "/", locale),
          // oracle-change: English benefit summaries replace the catalog intro. Other locales keep the translation.
          intro:
            (mod && modBenefits(mod.id, locale)?.intro) ??
            ("intro" in guide ? guide.intro : undefined),
          // oracle-change: the requirements appear together with the command.
          requires:
            "requires" in guide && isReleased(id) ? guide.requires : undefined,
        };
      });
      const introduced = extras.filter(({ intro }) => intro);
      const demanding = extras.filter(({ requires }) => requires);
      expect(introduced).not.toHaveLength(0);
      expect(demanding).not.toHaveLength(0);
      for (const { path, intro } of introduced)
        expect(byPath.get(path)?.markdown).toContain(intro);
      for (const { path, requires } of demanding)
        expect(byPath.get(path)?.markdown).toContain(requires);
    }
  });

  it(
    "generates public paths for docs and apps",
    () => {
      const paths = pages.map((page) => page.path);

      expect(paths).toContain("/");
      expect(paths).toContain("/docs/");
      expect(paths).toContain("/docs/agent-web-surfaces/");
      expect(paths).toContain("/brand/");
      expect(paths).toContain("/about/");
      expect(paths).toContain("/contact/");
      expect(paths).toContain("/legal/");
      expect(paths).toContain("/terms/");
      expect(paths).toContain("/privacy/");
      expect(paths).toContain("/legal/acceptable-use/");
      expect(paths).toContain("/legal/ai-terms/");
      expect(paths).toContain("/legal/platform-rules/");
      expect(paths).toContain("/legal/takedown/");
      expect(paths).toContain("/legal/law-enforcement/");
      expect(paths).toContain("/es-es/legal/");
      expect(paths).toContain("/es-es/terms/");
      expect(paths).toContain("/es-es/privacy/");
      expect(paths).toContain("/es-es/legal/acceptable-use/");
      expect(paths).toContain("/apps/calendar/");
      expect(buildStorePages("false")).toEqual([]);
      const hub = pages.find((page) => page.path === "/apps/mods/");
      for (const mod of mods) {
        expect(hub?.markdown).toContain(modSummary(mod.id));
        // oracle-change: Hosts without a listing appear by name only.
        const host = unlistedHosts.find((app) => app.id === mod.app);
        expect(hub?.markdown).toContain(
          host ? "## " + host.name + "\n" : "/apps/store/" + mod.app + "/",
        );
      }
      for (const app of storeApps) {
        const detail = pages.find(
          (page) => page.path === "/apps/store/" + app.id + "/",
        );
        const listing = listingCopy(app.id);
        if (!listing) throw new Error("Missing listing for " + app.id);
        // oracle-change: Markdown mirrors each app’s full description and curated feature list.
        for (const paragraph of appDescriptions[app.id] ?? [listing.overview])
          expect(detail?.markdown).toContain(paragraph);
        for (const feature of appHighlights[app.id] ??
          listing.features.slice(0, 3))
          expect(detail?.markdown).toContain(feature);
      }
      expect(
        paths.filter((path) => path.startsWith("/apps/store/")).sort(),
      ).toEqual(storeApps.map((app) => "/apps/store/" + app.id + "/").sort());
      // Translated app pages are indexable, so each language's sitemap lists them.
      expect(paths).toContain("/de-de/apps/store/figcraft/");
      expect(paths).toContain("/ja-jp/apps/store/drawio/");
      for (const app of storeApps.filter((entry) =>
        entry.name.endsWith("Craft"),
      )) {
        const detail = pages.find(
          (page) => page.path === "/apps/store/" + app.id + "/",
        );
        const product = listingCopy(app.id)?.alternative;
        expect(product).toBeTruthy();
        const tagline = "Open source " + product + " alternative";
        expect(detail?.title).toContain(tagline);
        expect(detail?.markdown).toContain(tagline);
      }
      const figcraft = pages.find(
        (page) => page.path === "/apps/store/figcraft/",
      );
      expect(figcraft?.markdown).toContain(enUS.store.summaries.figcraft);
      expect(figcraft?.markdown).toContain(
        "https://github.com/storytold/figcraft",
      );
    },
    AGENT_WEB_GENERATION_TIMEOUT_MS,
  );

  // oracle-change: article topic pages were removed with the articles rebuild; these tests now check the article pages and that no topic or category page is published.
  it("generates untranslated site content pages and markdown mirrors only at English canonical paths", () => {
    const content = loadSiteContentFromDisk(rootDir);
    const article = content.articles[0];
    if (!article) throw new Error("Expected at least one article");
    const siteContentPages = buildSiteContentPages({
      ...content,
      articles: Array.from({ length: ARTICLES_PAGE_SIZE + 1 }, (_, index) => ({
        ...article,
        slug: `test-${index}`,
        translations: {},
      })),
    });
    const paths = siteContentPages.map((page) => page.path);
    for (const path of [
      `${USE_CASES_BASE}/`,
      `${ARTICLES_BASE}/`,
      `${ARTICLES_BASE}/test-0/`,
      `${ARTICLES_BASE}/page/2/`,
    ]) {
      expect(paths).toContain(path);
      for (const locale of DOCS_LOCALES.filter((locale) => locale !== "en-US"))
        expect(paths).not.toContain(sitePathForLocale(path, locale));
    }
    const index = siteContentPages.find(
      (page) => page.path === `${ARTICLES_BASE}/`,
    )!;
    expect(index.markdown).toContain(`](${ARTICLES_BASE}/test-0/)`);
    expect(index.markdown).not.toContain(
      `](${ARTICLES_BASE}/test-${ARTICLES_PAGE_SIZE}/)`,
    );
    const second = siteContentPages.find(
      (page) => page.path === `${ARTICLES_BASE}/page/2/`,
    )!;
    expect(second.markdown).toContain(
      `](${ARTICLES_BASE}/test-${ARTICLES_PAGE_SIZE}/)`,
    );
    const detail = siteContentPages.find(
      (page) => page.path === `${ARTICLES_BASE}/test-0/`,
    )!;
    expect(detail.title).toBe(article.title);
    expect(detail.description).toBe(article.meta_description);
    expect(detail.markdownPath).toBe(`${ARTICLES_BASE}/test-0.md`);
    expect(paths.some((path) => /\/(topic|category)\//.test(path))).toBe(false);
    expect(new Set(paths).size).toBe(paths.length);
    const mirrors = siteContentPages.flatMap((page) =>
      page.markdownPath ? [page.markdownPath] : [],
    );
    expect(new Set(mirrors).size).toBe(mirrors.length);
  });

  it("publishes every real article page with its Markdown mirror, and no topic pages, localized only where translated", () => {
    const content = loadSiteContentFromDisk(rootDir);
    expect(content.articles.length).toBeGreaterThan(0);
    const siteContentPages = buildSiteContentPages(content);
    const index = siteContentPages.find(
      (page) => page.path === `${ARTICLES_BASE}/`,
    )!;
    expect(index.markdown?.match(/^- \[/gm)).toHaveLength(
      Math.min(content.articles.length, ARTICLES_PAGE_SIZE),
    );
    for (const article of content.articles.slice(0, ARTICLES_PAGE_SIZE)) {
      expect(index.markdown).toContain(
        `- [${article.title}](${ARTICLES_BASE}/${article.slug}/)`,
      );
      const detail = siteContentPages.find(
        (page) => page.path === `${ARTICLES_BASE}/${article.slug}/`,
      )!;
      expect(detail).toEqual({
        path: `${ARTICLES_BASE}/${article.slug}/`,
        title: article.title,
        description: article.meta_description,
        lastmod: new Date(`${article.updated}T00:00:00Z`),
        markdown: articleMarkdown(article),
        markdownPath: `${ARTICLES_BASE}/${article.slug}.md`,
      });
    }
    // Only translated use-case pages and articles have localized addresses.
    const localizedArticlePaths = new Set(
      content.articles.flatMap((article) =>
        Object.keys(article.translations).map((locale) =>
          sitePathForLocale(`${ARTICLES_BASE}/${article.slug}/`, locale),
        ),
      ),
    );
    for (const locale of DOCS_LOCALES.filter((locale) => locale !== "en-US"))
      for (const page of siteContentPages.filter(
        (page) =>
          page.path.startsWith(`/${locale.toLowerCase()}/`) &&
          !page.path.includes("/use-cases/"),
      ))
        expect(
          localizedArticlePaths.has(page.path) ||
            (page.path.startsWith(sitePathForLocale(ARTICLES_BASE, locale)) &&
              content.articles.some((article) => article.translations[locale])),
          page.path,
        ).toBe(true);
    expect(
      siteContentPages.some((page) => /\/(topic|category)\//.test(page.path)),
    ).toBe(false);
  });

  it("publishes only the articles index when no articles are present", () => {
    const pages = buildSiteContentPages({
      useCases: [],
      articles: [],
    });
    expect(pages.some((page) => /\/(topic|category)\//.test(page.path))).toBe(
      false,
    );
    expect(
      pages
        .map((page) => page.path)
        .filter((path) => path.startsWith(`${ARTICLES_BASE}/`)),
    ).toEqual([`${ARTICLES_BASE}/`]);
    expect(pages.some((page) => page.path.startsWith("/fr-fr/"))).toBe(false);
  });

  it("lists translated articles, their Markdown mirrors and localized grids only for languages that have them", () => {
    const original = loadSiteContentFromDisk(rootDir).articles[0];
    if (!original) throw new Error("Expected at least one article");
    const { translations: _translations, ...english } = original;
    const german = {
      ...english,
      title: "Testartikel",
      meta_description: "Testbeschreibung.",
      updated: "2026-10-01",
    };
    const articles: ArticleEntry[] = [
      {
        ...original,
        slug: "test-translated",
        translations: { "de-DE": { ...german, slug: "test-translated" } },
      },
      { ...original, slug: "test-english-only", translations: {} },
    ];
    const pages = buildSiteContentPages({ useCases: [], articles });
    const translated = pages.find(
      (page) => page.path === "/de-de/articles/test-translated/",
    );
    expect(translated).toMatchObject({
      title: "Testartikel",
      description: "Testbeschreibung.",
      lastmod: new Date("2026-10-01T00:00:00Z"),
      markdownPath: "/de-de/articles/test-translated.md",
    });
    expect(translated?.markdown).toMatch(/^# Testartikel\n/);
    const grid = pages.find((page) => page.path === "/de-de/articles/");
    expect(grid?.markdown).toContain(
      "- [Testartikel](/de-de/articles/test-translated/)",
    );
    expect(grid?.markdown).toContain(
      `- [${original.title}](/articles/test-english-only/)`,
    );
    const localized = pages
      .map((page) => page.path)
      .filter(
        (path) => !path.startsWith("/articles/") && path !== "/use-cases/",
      );
    expect(localized).toEqual([
      "/de-de/articles/",
      "/de-de/articles/test-translated/",
    ]);
    expect(buildSitemapXml(pages.map((page) => page.path))).toContain(
      `<loc>${SITE_URL}/de-de/articles/test-translated/</loc>`,
    );
  });

  it("dates article sitemap entries by their updated date and the index by the newest one", () => {
    const original = loadSiteContentFromDisk(rootDir).articles[0];
    if (!original) throw new Error("Expected at least one article");
    const articles: ArticleEntry[] = [
      {
        ...original,
        slug: "older-published",
        published: "2025-01-01",
        updated: "2026-09-01",
      },
      {
        ...original,
        slug: "newer-published",
        published: "2026-08-01",
        updated: "2026-08-01",
      },
    ];
    const pages = buildSiteContentPages({
      useCases: [],
      articles,
    });
    const index = pages.find((page) => page.path === `${ARTICLES_BASE}/`)!;
    expect(index.lastmod).toEqual(new Date("2026-09-01T00:00:00Z"));
    for (const article of articles) {
      const detail = pages.find(
        (page) => page.path === `${ARTICLES_BASE}/${article.slug}/`,
      )!;
      expect(detail.lastmod).toEqual(new Date(`${article.updated}T00:00:00Z`));
    }
    const xml = buildSitemapXml([index.path]);
    expect(xml).toContain(`<loc>${SITE_URL}${index.path}</loc>`);
  });

  it(
    "lists and prerenders each translated review once, only with the Store on",
    () => {
      const expected = DOCS_LOCALES.filter((locale) => locale !== "en-US")
        .flatMap((locale) =>
          reviews.map((review) => sitePathForLocale(review.path, locale)),
        )
        .sort();
      const translated = (paths: string[]) =>
        paths
          .filter((path) => /^\/[a-z]{2}-[a-z]{2}\/apps\/reviews\/./.test(path))
          .sort();
      const root = path.resolve(
        path.dirname(fileURLToPath(import.meta.url)),
        "..",
      );
      const listed = buildAgentWebPages(root);
      expect(translated(listed.map((page) => page.path))).toEqual(expected);
      const wanted = new Set(expected);
      expect(
        listed.filter((page) => wanted.has(page.path) && page.markdown),
      ).toEqual([]);
      const defaultLocaleOnly =
        process.env.AGENT_NATIVE_DOCS_PRERENDER_DEFAULT_LOCALE_ONLY === "true";
      expect(translated(buildPrerenderPaths())).toEqual(
        defaultLocaleOnly ? [] : expected,
      );
      vi.stubEnv("VITE_STORE_SITE", "false");
      try {
        expect(
          translated(buildAgentWebPages(root).map((page) => page.path)),
        ).toEqual([]);
        expect(translated(buildPrerenderPaths())).toEqual([]);
      } finally {
        vi.unstubAllEnvs();
      }
    },
    AGENT_WEB_GENERATION_TIMEOUT_MS,
  );

  it(
    "prerenders every published canonical site content sitemap page",
    () => {
      const prerenderPaths = new Set(buildPrerenderPaths());
      const translated =
        process.env.AGENT_NATIVE_DOCS_PRERENDER_DEFAULT_LOCALE_ONLY !== "true";
      for (const locale of ["de-de", "ar-sa"]) {
        expect(
          prerenderPaths.has("/" + locale + "/apps/reviews/designcraft/"),
        ).toBe(translated);
        expect(
          prerenderPaths.has("/" + locale + "/apps/alternatives/pitch/"),
        ).toBe(translated);
      }
      for (const { path } of alternatives)
        expect(prerenderPaths.has(path)).toBe(true);
      expect(
        [...prerenderPaths].filter((path) =>
          path.startsWith("/oss-benchmarks/"),
        ),
      ).toHaveLength(2);
      for (const page of pages.filter((p) =>
        p.path.startsWith("/oss-benchmarks/"),
      ))
        expect(prerenderPaths.has(page.path)).toBe(true);
      const siteContentPages = buildSiteContentPages(
        loadSiteContentFromDisk(rootDir),
      );
      for (const page of siteContentPages)
        expect(prerenderPaths.has(page.path)).toBe(true);
    },
    AGENT_WEB_GENERATION_TIMEOUT_MS,
  );

  it("uses the production www canonical origin in sitemap entries", () => {
    const sitemap = buildSitemapXml(["/", "/docs"]);

    expect(SITE_URL).toBe("https://www.agent-native.com");
    expect(sitemap).toContain("<loc>https://www.agent-native.com/</loc>");
    expect(sitemap).toContain("<loc>https://www.agent-native.com/docs</loc>");
  });

  it(
    "derives lastmod from a Date (from git or mtime fallback)",
    () => {
      const gettingStarted = pages.find((page) => page.path === "/docs/");

      expect(gettingStarted?.lastmod).toBeInstanceOf(Date);
      expect(Number.isFinite((gettingStarted?.lastmod as Date).getTime())).toBe(
        true,
      );
    },
    AGENT_WEB_GENERATION_TIMEOUT_MS,
  );

  it("prints each template's own phrase once, without a second label", () => {
    const byPath = new Map(pages.map((page) => [page.path, page]));
    for (const [slug, copy] of Object.entries(enUS.templates))
      expect(byPath.get(`/apps/${slug}/`)?.markdown).toContain(
        `\n- ${copy.replaces}\n- CLI: `,
      );
    expect(byPath.get("/apps/mail/")?.markdown).toContain(
      "\n- Replaces or augments Superhuman, Gmail\n- CLI: ",
    );
  });

  it("lists comparison pages in the discovery feed", () => {
    expect(pages.map((page) => page.path)).toEqual(
      expect.arrayContaining([
        "/apps/alternatives/",
        "/apps/alternatives/figma/",
        "/fr-fr/apps/alternatives/photoshop/",
      ]),
    );
  });

  it("publishes substantial About and Contact Markdown mirrors", () => {
    for (const path of ["/about/", "/contact/"]) {
      const page = pages.find((candidate) => candidate.path === path);
      expect(page?.markdown?.length).toBeGreaterThan(500);
      expect(page?.markdownPath).toBeUndefined();
    }
  });

  describe("generated files", () => {
    let outputRoot: string;
    let clientDir: string;

    beforeAll(() => {
      outputRoot = fs.mkdtempSync(path.join(os.tmpdir(), "agent-web-"));
      clientDir = path.join(outputRoot, "build", "client");
      fs.mkdirSync(clientDir, { recursive: true });
      runSitemapPluginBuild(outputRoot);
    }, AGENT_WEB_GENERATION_TIMEOUT_MS);

    afterAll(() => {
      fs.rmSync(outputRoot, { recursive: true, force: true });
    });

    it("publishes visible comparisons and app links in both agent guides", () => {
      const read = (file: string) =>
        fs.readFileSync(path.join(clientDir, file), "utf8");
      const short = read("llms.txt");
      expect(short.indexOf("/apps/mods/")).toBeLessThan(
        short.indexOf("/apps/alternatives/photoshop/"),
      );
      expect(short).not.toContain("/fr-fr/apps/alternatives/");
      expect(short).not.toContain("/apps/alternatives/photoshop.md");
      const directory = read("apps.md");
      for (const app of storeApps)
        expect(directory).toContain("](/apps/store/" + app.id + "/)");
      expect(directory).toContain("](/apps/alternatives/figma/)");
      // oracle-change: The About text now states the Excel limit as a sentence.
      expect(read("apps/store/univer.md")).toContain(
        "can’t import or export Excel files",
      );
      expect(read("apps/store/univer.md")).toContain(
        "](/apps/mods/univer-unpivot-columns/)",
      );
      // oracle-change: The English Photoshop guide now compares both editors by name.
      expect(read("llms.txt")).toContain(
        // oracle-change: The index uses Adobe Photoshop to match the full guide heading.
        "[Best free Adobe Photoshop alternatives in 2027](https://www.agent-native.com/apps/alternatives/photoshop/)",
      );
      expect(read("llms-full.txt")).toContain(
        "[PhotoCraft](https://www.agent-native.com/fr-fr/apps/store/photocraft/)",
      );
      expect(read("apps/alternatives/photoshop.md")).toContain("layered PSD");
    });

    it(
      "inventories every generated and public Markdown asset",
      () => {
        fs.cpSync(path.join(rootDir, "public"), clientDir, { recursive: true });
        const inventory = new Set(inventoryPublicAssets(clientDir));
        function markdownFiles(dir: string, base = dir): string[] {
          return fs
            .readdirSync(dir, { withFileTypes: true })
            .flatMap((entry) => {
              const name = path.join(dir, entry.name);
              if (entry.isDirectory()) return markdownFiles(name, base);
              return entry.isFile() && name.endsWith(".md")
                ? [path.relative(base, name).split(path.sep).join("/")]
                : [];
            });
        }
        const assets = [
          ...markdownFiles(clientDir),
          ...markdownFiles(path.join(rootDir, "public")),
        ];
        expect(assets.length).toBeGreaterThan(0);
        expect(assets.filter((asset) => !inventory.has(asset))).toEqual([]);
        expect(inventory.has("mcp.md")).toBe(false);
      },
      AGENT_WEB_GENERATION_TIMEOUT_MS,
    );

    it("includes standalone Chat app creation guidance in generated llms.txt", () => {
      const llms = fs.readFileSync(path.join(clientDir, "llms.txt"), "utf8");
      expect(llms).toContain(
        "npx --yes @agent-native/core@latest create <name> --standalone --template chat",
      );
      expect(llms).toContain(
        "read AGENTS.md and the `build-an-app` and `adding-a-feature` skills",
      );
    });

    it("publishes a sitemap index with one sitemap per locale", () => {
      const locales = DOCS_LOCALES.map((locale) => locale.toLowerCase());
      const index = fs.readFileSync(
        path.join(clientDir, "sitemap.xml"),
        "utf8",
      );

      expect(index).toContain(
        '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      );
      expect(locsIn(index)).toEqual([
        `${SITE_URL}/sitemap-en-us.xml`,
        ...locales
          .filter((locale) => locale !== "en-us")
          .sort()
          .map((locale) => `${SITE_URL}/sitemap-${locale}.xml`),
      ]);
      expect(
        fs
          .readdirSync(clientDir)
          .filter((file) => /^sitemap-.+\.xml$/.test(file))
          .sort(),
      ).toEqual(locales.map((locale) => `sitemap-${locale}.xml`).sort());
    });

    it("lists each article in the English sitemap, and in a language's sitemap only when it's translated", () => {
      const { articles } = loadSiteContentFromDisk(rootDir);
      const paths = [
        `${ARTICLES_BASE}/`,
        ...articles.map((article) => `${ARTICLES_BASE}/${article.slug}/`),
      ];
      // oracle-change: articles now have translations (2026-10-28), so a language's sitemap lists the ones translated into it.
      const englishUrls = locsIn(
        fs.readFileSync(path.join(clientDir, "sitemap-en-us.xml"), "utf8"),
      );
      for (const path of paths) {
        expect(englishUrls).toContain(`${SITE_URL}${path}`);
        expect(pages.find((page) => page.path === path)?.markdown).toBeTruthy();
      }
      for (const locale of DOCS_LOCALES.filter(
        (locale) => locale !== "en-US",
      )) {
        const urls = locsIn(
          fs.readFileSync(
            path.join(clientDir, `sitemap-${locale.toLowerCase()}.xml`),
            "utf8",
          ),
        );
        const translated = articles.filter(
          (article) => article.translations[locale],
        );
        for (const article of articles) {
          const url = `${SITE_URL}${sitePathForLocale(`${ARTICLES_BASE}/${article.slug}/`, locale)}`;
          if (article.translations[locale]) expect(urls).toContain(url);
          else expect(urls).not.toContain(url);
        }
        const index = `${SITE_URL}${sitePathForLocale(`${ARTICLES_BASE}/`, locale)}`;
        if (translated.length) expect(urls).toContain(index);
        else expect(urls).not.toContain(index);
      }
    });

    it("publishes article sitemap entries and English Markdown twins without topic pages or deleted articles", () => {
      const { articles } = loadSiteContentFromDisk(rootDir);
      // A sample of the articles removed in the rebuild, and their topic pages.
      const removed = [
        "what-is-an-agent-native-app",
        "how-to-make-a-pitch-deck-with-ai",
        "how-to-use-ai-to-take-meeting-notes",
        "topic/agentic-apps",
      ];
      const sitemap = fs.readFileSync(
        path.join(clientDir, "sitemap-en-us.xml"),
        "utf8",
      );
      const urls = locsIn(sitemap);
      const base = `${ARTICLES_BASE}/`;
      for (const article of articles) {
        const detailPath = `${base}${article.slug}/`;
        const markdownPath = `${base}${article.slug}.md`;
        const detail = pages.find((page) => page.path === detailPath)!;
        expect(urls).toContain(`${SITE_URL}${detailPath}`);
        expect(detail).toMatchObject({ title: article.title, markdownPath });
        const markdown = fs.readFileSync(
          path.join(clientDir, markdownPath),
          "utf8",
        );
        expect(markdown).toBe(detail.markdown);
        expect(markdown.startsWith(`# ${article.title}\n`)).toBe(true);
        expect(markdown).not.toMatch(
          /^(audience|internal|og_line|author|cta):/m,
        );
      }
      expect(urls.some((url) => url.includes("/topic/"))).toBe(false);
      for (const slug of removed) {
        expect(sitemap).not.toContain(`${base}${slug}`);
        expect(pages.some((page) => page.path.includes(slug))).toBe(false);
        expect(fs.existsSync(path.join(clientDir, `${base}${slug}.md`))).toBe(
          false,
        );
      }
    });

    it("lists every page in exactly one per-locale sitemap", () => {
      const locales = DOCS_LOCALES.map((locale) => locale.toLowerCase());
      const urlsByLocale = new Map(
        locales.map((locale) => [
          locale,
          locsIn(
            fs.readFileSync(
              path.join(clientDir, `sitemap-${locale}.xml`),
              "utf8",
            ),
          ),
        ]),
      );

      expect(Array.from(urlsByLocale.values()).flat().sort()).toEqual(
        pages.map((page) => `${SITE_URL}${page.path}`).sort(),
      );
      expect(urlsByLocale.get("en-us")).toEqual(
        expect.arrayContaining([
          `${SITE_URL}/`,
          `${SITE_URL}/docs/`,
          `${SITE_URL}/apps/`,
        ]),
      );
      for (const [locale, urls] of urlsByLocale) {
        expect(urls.length).toBeGreaterThan(0);
        for (const url of urls) {
          const firstSegment = new URL(url).pathname.split("/")[1]!;
          expect(locales.includes(firstSegment) ? firstSegment : "en-us").toBe(
            locale,
          );
        }
      }
    });
  });

  it("localizes legal links in localized Markdown mirrors", () => {
    const privacy = pages.find((page) => page.path === "/es-es/privacy/");
    const terms = pages.find((page) => page.path === "/es-es/terms/");

    expect(privacy?.markdown).toContain(
      "# Agent-Native Privacy Policy\n\nUpdated December 16, 2026\nEffective date: September 3, 2026",
    );
    expect(terms?.markdown).toContain("/es-es/legal/acceptable-use/");
    expect(terms?.markdown).not.toContain("](/legal/acceptable-use)");
  });

  it("keeps public legal Markdown mirrors free of commercial branding", () => {
    const legalPages = pages.filter((page) =>
      /\/(?:legal(?:\/|$)|privacy\/|terms\/)/.test(page.path),
    );

    expect(legalPages.length).toBeGreaterThan(0);
    for (const page of legalPages) {
      expect(page.markdown).not.toMatch(/builder(?:\.io)?/i);
    }
  });

  it("omits redirected slugs, including stale translations of renamed docs", () => {
    const redirected = pages.filter((page) =>
      /\/docs\/(database|actions|server|client|routing)\/$/.test(page.path),
    );

    expect(redirected).toEqual([]);
  });

  it("canonicalizes docs links inside the Markdown mirrors", () => {
    const withLinks = pages.filter(
      (page) => page.markdown?.includes("](/") && page.path.includes("/docs/"),
    );

    expect(withLinks.length).toBeGreaterThan(0);

    const bare: string[] = [];
    for (const page of withLinks) {
      const prose = page.markdown!.replace(/```[\s\S]*?(?:```|$)/g, "");
      for (const [, href] of prose.matchAll(
        /\]\((\/[a-zA-Z][^)\s?]*)[^)\s]*\)/g,
      )) {
        if (!href.includes("/docs/")) continue;
        const path = href.split("#")[0]!;
        if (path.endsWith(".md")) continue;
        if (!path.endsWith("/") || path !== path.toLowerCase()) {
          bare.push(`${page.path} -> ${href}`);
        }
      }
    }

    expect(bare).toEqual([]);
  });
});

function runSitemapPluginBuild(outputRoot: string) {
  const plugin = sitemapPlugin();
  const configResolved = plugin.configResolved;
  const resolveConfig =
    typeof configResolved === "function"
      ? configResolved
      : configResolved?.handler;
  resolveConfig?.call({} as never, { root: outputRoot } as never);

  const closeBundleHook = plugin.closeBundle;
  const closeBundle =
    typeof closeBundleHook === "function"
      ? closeBundleHook
      : closeBundleHook?.handler;
  if (!closeBundle) {
    throw new Error("Agent Web plugin has no closeBundle hook");
  }
  closeBundle.call({ info: () => {} } as never);
}

function locsIn(xml: string): string[] {
  return Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g), (match) => match[1]!);
}
