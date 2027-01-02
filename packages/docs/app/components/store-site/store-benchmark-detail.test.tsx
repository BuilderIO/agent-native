import { ok } from "node:assert/strict";

import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { expect, it } from "vitest";

import markdownNegotiation from "../../../netlify/edge-functions/markdown-negotiation";
import nitro from "../../../nitro.config";
import choices from "../../../scripts/store-evidence/ranking.json";
import { docsI18nCatalog } from "../../i18n";
import {
  benchmarkRows,
  guideScores,
  scoreOrder,
} from "../../lib/store-report.server";
import { reviewReport } from "../../lib/store-review.server";
import { loader as guide } from "../../routes/apps.alternatives.$slug";
import { loader as legacyReport } from "../../routes/apps.alternatives.report";
import { loader } from "../../routes/oss-benchmarks.$app";
import { benchmarkHref, benchmarkIndex } from "./benchmark-pages";
import { alternativesGuide, reviewFor } from "./guides";
import { StoreAlternatives } from "./store-alternatives";
import { alternatives } from "./store-alternatives-data";
import { development } from "./store-development";
import { guideScore } from "./store-file-results";
import { display } from "./store-grade";
import { appValues } from "./store-scoring";
import { decodeHtml } from "./store-test-pages";

const site = "https://www.agent-native.com";

function read(path: string) {
  return loader({
    request: new Request(site + path),
    params: { app: path.split("/")[2] },
  });
}

it("moves each old study and its Markdown mirror to its guide before content negotiation", () => {
  // oracle-change: The ranking now covers every app, so this lists the ones that had an old study.
  const old = {
    figma: ["figcraft", "openpencil"],
    photoshop: ["photocraft", "compositor"],
    miro: ["excalidraw", "mermaid"],
    "vs-code": ["code-server", "zed"],
    "claude-code": ["opencode"],
    word: ["wordcraft"],
    excel: ["gridcraft"],
    powerpoint: ["deckcraft"],
    "google-chrome": ["brave"],
    datagrip: ["dbeaver"],
  };
  const studies = Object.entries(old).flatMap(([slug, ids]) =>
    ids.map((id) => ({
      segment:
        id === "photocraft"
          ? "photoshop"
          : id === "code-server"
            ? "vs-code-oss"
            : id,
      slug,
      hash:
        ["figma", "miro", "vs-code"].includes(slug) || id === "compositor"
          ? "#score-" + id
          : "",
    })),
  );
  studies.push({ segment: "photocraft", slug: "photoshop", hash: "" });
  studies.push({
    segment: "opencode-vs-t3-code",
    slug: "conductor",
    // oracle-change: The checked Conductor guide has no OpenCode section, so the old study opens the guide.
    hash: "",
  });
  // oracle-change: The checked VS Code guide compares VS Code (OSS) and Zed. Older editor links open the guide.
  for (const segment of ["lapce", "codeedit"])
    studies.push({ segment, slug: "vs-code", hash: "" });
  for (const { segment, slug, hash } of studies) {
    for (const suffix of ["/", "", ".md"]) {
      const from = "/oss-benchmarks/" + segment + suffix;
      const to = ["compositor", "photocraft"].includes(segment)
        ? "/apps/reviews/" + segment + (suffix === ".md" ? ".md" : "/")
        : "/apps/alternatives/" +
          slug +
          (suffix === ".md" ? ".md" : "/" + hash);
      expect(nitro.routeRules[from]).toEqual({ redirect: { to, status: 301 } });
      const response = read(from);
      if (!(response instanceof Response))
        throw Error("Missing redirect for " + from);
      expect(response.status).toBe(301);
      expect(response.headers.get("Location")).toBe(to);
      const request = new Request(site + from, {
        headers: { Accept: "text/markdown" },
      });
      expect(markdownNegotiation(request)).toBeUndefined();
    }
  }
  const shared = read("/oss-benchmarks/vs-code-oss/?source=share");
  if (!(shared instanceof Response)) throw Error("Missing redirect");
  expect(shared.headers.get("Location")).toBe(
    "/apps/alternatives/vs-code/?source=share#score-code-server",
  );
  expect(read("/oss-benchmarks/missing/")).toMatchObject({
    init: { status: 404 },
  });
});

async function renderGuide(slug: string, locale?: "fr-FR") {
  const path =
    (locale ? "/" + locale.toLowerCase() : "") +
    "/apps/alternatives/" +
    slug +
    "/";
  const page = await guide({
    request: new Request(site + path),
    params: { slug, ...(locale && { locale: locale.toLowerCase() }) },
  });
  if (!("items" in page)) throw Error(path);
  const html = renderToStaticMarkup(
    <AgentNativeI18nProvider
      catalog={docsI18nCatalog}
      initialLocale={locale ?? "en-US"}
    >
      <MemoryRouter initialEntries={[path]}>
        <StoreAlternatives page={page} />
      </MemoryRouter>
    </AgentNativeI18nProvider>,
  );
  return { page, html };
}

it("keeps comparison sections and columns in the guide’s editorial or score order", async () => {
  for (const guideEntry of alternatives) {
    const { slug } = guideEntry;
    const { rows, order = [] } = guideScores(guideEntry);
    const own = Object.keys(alternativesGuide(slug)?.apps ?? {});
    const shown = (ids: readonly string[]) =>
      ids.map((id) => {
        const row = rows.find((item) => item.id === id);
        const overall = row ? appValues(guideScore(row)).overall : null;
        return overall === null ? null : Number(display(overall));
      });
    // oracle-change: Figma follows the editorial order without changing benchmark scores.
    const ranked = scoreOrder(slug, rows);
    expect(order).toEqual(alternativesGuide(slug)?.keepAppOrder ? own : ranked);
    const graded = shown(ranked).filter((score) => score !== null);
    expect({ slug, graded }).toEqual({
      slug,
      graded: [...graded].sort((a, b) => b - a),
    });
    // An app without an Overall keeps its place.
    const moved = ranked.filter(
      (id, i) => shown([id])[0] === null && own[i] !== id,
    );
    expect({ slug, moved }).toEqual({ slug, moved: [] });
    // When the tests are over, those apps go after the graded ones.
    const last = shown(scoreOrder(slug, rows, true));
    expect(last.slice(graded.length).every((score) => score === null)).toBe(
      true,
    );
    const { page, html } = await renderGuide(slug);
    const sections = [...html.matchAll(/id="option-([^"]+)"/g)]
      .map((match) => match.at(1) ?? "")
      .filter((id) => order.includes(id));
    expect({ slug, sections }).toEqual({
      slug,
      sections: order.filter((id) => sections.includes(id)),
    });
    // The feature table has the same order, with the original in its own column.
    const columns = (page.fieldwork?.grid?.apps ?? []).flatMap(
      (app) => rows.find((row) => row.app === app)?.id ?? [],
    );
    expect({ slug, columns }).toEqual({
      slug,
      columns: order.filter((id) => columns.includes(id)),
    });
  }
}, 60_000);

it.each([undefined, "fr-FR"] as const)(
  "keeps each app’s link, description and mods with it in every list (%s)",
  async (locale) => {
    let described = 0;
    let lists = 0;
    for (const guideEntry of alternatives) {
      const { slug } = guideEntry;
      const { order = [] } = guideScores(guideEntry);
      const { page, html } = await renderGuide(slug, locale);
      expect(page.locale).toBe(locale ?? "en-US");
      const inOrder = (ids: readonly string[]) =>
        expect({ slug, ids }).toEqual({
          slug,
          ids: [
            ...order.filter((id) => ids.includes(id)),
            ...ids.filter((id) => !order.includes(id)),
          ],
        });
      const ids = page.items.map(({ path }) => path.split("/").at(3) ?? "");
      inOrder(ids);
      inOrder([...new Set(page.tasks.map(({ mod }) => mod.app))]);
      const linked = (part: string, pattern: RegExp) => [
        ...new Set(
          [...part.matchAll(pattern)]
            .map((match) => match.at(1) ?? "")
            .filter((id) => ids.includes(id)),
        ),
      ];
      inOrder(linked(html, /href="#option-([^"]+)"/g));
      // The lists of links to the Store. In the sections, an app with a review
      // links to that instead, so those links are checked one by one below.
      for (const [nav] of html.matchAll(/<nav\b.*?<\/nav>/gs)) {
        const list = linked(nav, /href="[^"]*\/apps\/store\/([^/"]+)\/"/g);
        inOrder(list);
        if (list.length > 1) lists += 1;
      }
      const sections = html.split('id="option-').slice(1);
      for (const [i, id] of ids.entries()) {
        const section = sections.find((part) => part.startsWith(id + '"'));
        ok(section, slug + " has no section for " + id);
        const links = [
          ...(section.split("</section>").at(0) ?? "").matchAll(
            /href="[^"]*\/apps\/store\/([^/"]+)\/"/g,
          ),
        ].map((match) => match.at(1));
        expect({ slug, id, links }).toEqual({
          slug,
          id,
          links: links.map(() => id),
        });
        // Other languages first list the apps with their descriptions.
        const description = page.items.at(i)?.description ?? "";
        const listed = html
          .split('href="#option-' + id + '"')
          .slice(1)
          .map((part) => decodeHtml(part.split("</a>").at(0) ?? ""))
          .filter((part) => part.includes("↓"));
        described += listed.length;
        expect(listed.filter((part) => !part.includes(description))).toEqual(
          [],
        );
      }
    }
    expect(described > 0).toBe(locale === "fr-FR");
    // The English pages have those lists.
    expect(lists > 0 || locale !== undefined).toBe(true);
  },
  60_000,
);

it("keeps an app without an Overall in its place beside a graded one", () => {
  const guide = alternatives.find(({ slug }) => slug === "indesign");
  ok(guide);
  // oracle-change: Scribus has a file grade and an Overall now, so this stands in for it with an app that has no grades.
  const rows = guideScores(guide).rows.map((row) =>
    row.id === "scribus" ? { ...row, app: "Example", features: null } : row,
  );
  const overall = (id: string) => {
    const row = rows.find((item) => item.id === id);
    ok(row);
    return appValues(guideScore(row)).overall;
  };
  expect(overall("scribus")).toBeNull();
  expect(overall("designcraft")).not.toBeNull();
  expect(scoreOrder("indesign", rows)).toEqual(["scribus", "designcraft"]);
  expect(scoreOrder("indesign", rows, true)).toEqual([
    "designcraft",
    "scribus",
  ]);
});

it("ranks each app against the original picked for it", () => {
  const rows = benchmarkRows();
  for (const [id, slug] of Object.entries(choices.comparedWith))
    expect({ id, slug: rows.find((row) => row.id === id)?.slug }).toEqual({
      id,
      slug,
    });
  // oracle-change: Release eligibility now comes from the same product records as the grades.
  for (const row of rows) expect(development(row.app)).toBeDefined();
});

it("keeps Excalidraw’s seating chart in the ranking and the picture board on tldraw", async () => {
  const ranked = benchmarkRows().find((row) => row.id === "excalidraw");
  const { page } = await renderGuide("tldraw");
  const compared = page.scores?.find((row) => row.id === "excalidraw");
  expect(ranked?.slug).toBe("tldraw");
  expect(ranked?.performance).toBe(100);
  expect(ranked?.performanceHref).toContain("/tldraw-excalidraw/README.md");
  expect(compared?.performance).toBe(ranked?.performance);
  expect(page.fieldwork?.trial?.source).toContain(
    "/whiteboard-pictures/README.md",
  );
});

// oracle-change: The guide now owns the full matrix, interfaces and scores for all candidates.
it("resolves every ranking to a unique score and the evidence in the shared guide", async () => {
  const pages = new Map<string, string>();
  const rows = benchmarkRows();
  for (const slug of new Set(rows.map((row) => row.slug))) {
    const { page, html } = await renderGuide(slug);
    expect(html).toContain('href="' + benchmarkIndex.path + '"');
    expect(html).toContain('href="/oss-benchmarks/methodology/');
    expect(html).not.toMatch(/href="\/oss-benchmarks\/(?!methodology\/)[a-z]/);
    for (const row of rows.filter((r) => r.slug === slug)) {
      // oracle-change: Our own apps follow the same rule, so rows no longer mark them.
      // oracle-change: An app with its own review has the grades and link from there.
      // oracle-change: A review against another original isn’t where the ranked grades are.
      const reviewed = reviewFor(row.id);
      const review = reviewed?.original === slug ? reviewed : undefined;
      expect(benchmarkHref(row)).toBe(
        review?.path ?? page.path + "#score-" + row.id,
      );
      const shown = review ? reviewReport(review).score : row;
      expect(row.performance).toBe(shown.performance);
      expect(row).toEqual(shown);
      const listed = page.scores?.some(({ id }) => id === row.id);
      // Only a review can bring an app its guide doesn’t list.
      expect(listed || review).toBeTruthy();
      if (!listed) continue;
      // oracle-change: Only the explanation can differ between a review and its guide.
      const { reasons: _reasons, ...score } = shown;
      // oracle-change: The Typora guide leaves out MarkText's Linux grade, which its review and the ranking keep.
      const guideEntry = page.scores?.find(({ id }) => id === row.id);
      const expected =
        row.id === "marktext" && guideEntry
          ? {
              ...score,
              performance: guideEntry.performance,
              performanceHref: undefined,
              performanceNote: undefined,
              complete: undefined,
              measured: undefined,
            }
          : score;
      // oracle-change: The Concat review says which comparison its letter comes from.
      if (row.id === "concat") {
        delete (expected as Record<string, unknown>).performanceHref;
        delete (expected as Record<string, unknown>).performanceNote;
      }
      for (const key of [
        "performanceHref",
        "performanceNote",
        "complete",
        "measured",
      ] as const)
        if (row.id === "marktext")
          delete (expected as Record<string, unknown>)[key];
      // oracle-change: Only the tldraw comparison uses the new picture board. The ranking retains Excalidraw’s seating-chart evidence.
      if (slug === "tldraw" && row.id === "excalidraw") {
        delete (expected as Record<string, unknown>).performanceHref;
        delete (expected as Record<string, unknown>).performanceNote;
      }
      if (slug === "premiere-pro" && ["kdenlive", "shotcut"].includes(row.id)) {
        ok(guideEntry);
        // oracle-change: Premiere Pro’s page now shows FilmCraft’s web edition grade, the same one the ranking uses.
        // oracle-change: The December 31 rerun of the Premiere Pro test no longer counts self-closing messages.
        const speed = row.id === "shotcut" ? 62.3 : 31.4;
        ok(Math.abs((guideEntry.performance ?? -1) - speed) < 0.051);
        Object.assign(expected, { performance: guideEntry.performance });
        for (const key of [
          "performanceHref",
          "performanceNote",
          "performanceRange",
        ]) {
          delete (expected as Record<string, unknown>)[key];
        }
      }
      // oracle-change: The Substance guides grade the Mac apps. Reviews and rankings grade the web editions installed by Get.
      if (slug === "substance-3d-designer" && row.id === "materialcraft") {
        // oracle-change: The December 30 Mac rerun changes the Designer guide’s MaterialCraft speed grade.
        expected.performance = 31.98126137075;
      }
      if (slug === "substance-3d-painter" && row.id === "texturecraft") {
        // oracle-change: The December 30 Mac rerun changes the Painter guide’s TextureCraft speed grade.
        expected.performance = 78.51622431595;
      }
      expect(page.scores).toContainEqual(expect.objectContaining(expected));
      expect(html.split('id="score-' + row.id + '"')).toHaveLength(2);
      expect(decodeHtml(html)).toContain(row.app);
    }
    // oracle-change: The ranking no longer quotes single timings. Each guide shows its own.
    pages.set(slug, html);
  }
  expect(rows.find((row) => row.id === "materialcraft")?.performance).toBe(
    // oracle-change: A four-job Mac test replaces the three-job Linux test of the web edition.
    26.55518873282,
  );
  expect(decodeHtml(pages.get("substance-3d-designer") ?? "")).toContain(
    "The D beside Designer is for the MaterialCraft Mac app. The version you install here is the slower web edition, which also earned a D against Material Maker.",
  );
  expect(rows.find((row) => row.id === "texturecraft")?.performance).toBe(
    // oracle-change: The faster-bake web build was timed against the Mac app on December 31, 2026.
    21.18489876096,
  );
  expect(decodeHtml(pages.get("substance-3d-painter") ?? "")).toContain(
    "The B beside Painter is for the TextureCraft Mac app. The version you install here is the slower web edition, which earned a D against the Mac app.",
  );
  const photo = pages.get("photoshop");
  expect(photo).toContain('id="file-compatibility"');
  // oracle-change: Show full editor timings instead of the decoder microbenchmark.
  expect(photo).not.toContain('id="psd-reader"');
  // oracle-change: No photo editor has a speed grade, so the guide shows no times.
  expect(photo).not.toMatch(/Open a 340 MB PSD|Write PNG after Save/);
  // oracle-change: The checked Claude Code guide leaves out timings of a trivial fix.
  expect(pages.get("claude-code")).not.toContain("Scripted CLI speed");
  expect(pages.get("claude-code")).toContain("https://claude.com/");
  expect(pages.get("google-chrome")).toContain(
    "https://www.google.com/chrome/",
  );
  const code = pages.get("vs-code");
  expect(code).toContain("Open VSX");
  expect(code).not.toMatch(/\d\/5 metrics/);
  // oracle-change: The checked VS Code guide compares extensions in its feature rows instead of the old catalog chart.
  expect(code).toContain("Extensions with their own panels");
  expect(code).not.toContain("ms-vscode.extension-test-runner");
  const ossRow = code?.split('id="score-code-server"')[1]?.split("</tr>")[0];
  // oracle-change: Verified editor features now qualify VS Code (OSS) for both grades.
  expect(ossRow).toBeDefined();
  expect(ossRow).toContain(
    'aria-label="VS Code (OSS) · Features · B · 78.6/100',
  );
  // oracle-change: The sample label is separated from the numeric grade for screen readers.
  expect(ossRow?.replace(/<[^>]+>/g, "")).toContain(
    "VS Code (OSS)C64.8B78.6A100 10 of 10 projects, save fidelity only",
  );
  const guideText = code?.replace(/<[^>]+>/g, "");
  expect(guideText).not.toContain(
    "We couldn’t confirm whether the version Get installs includes Copilot or supports notebooks, debugging and tests.",
  );
  expect(guideText).not.toContain(
    "Overall (VS Code (OSS)): We haven’t been able to grade its features",
  );
  // oracle-change: VS Code (OSS) was timed on December 24, 2026, so the reason it had no speed grade is gone.
  expect(guideText).not.toContain("Performance (VS Code (OSS)):");
  expect(guideText).toContain("VS Code (OSS) kept one server session open");
  // oracle-change: Zed and VS Code (OSS) now show separate one-word save tests.
  expect(guideText).toContain("9 of 10 projects, save fidelity only");
  expect(guideText).toContain(
    "This separate test doesn’t count toward Overall or the rankings.",
  );
  // oracle-change: The December 30 rerun of all four editors replaces the December 28 times.
  expect(guideText).toContain(
    "December 30, 2026 · We tested Microsoft VS Code",
  );
  expect(code).toContain(
    'aria-label="Visual Studio Code · Performance · D · 19.8/100"',
  );
  const vsGuide = alternatives.find(({ slug }) => slug === "vs-code");
  if (!vsGuide) throw new Error("Missing comparison: vs-code");
  expect(guideScores(vsGuide).originalScores.performance?.toFixed(2)).toBe(
    "19.80",
  );
  expect(
    ["VS Code (OSS)", "Zed"].map((app) =>
      guideScores(vsGuide)
        .rows.find((r) => r.app === app)
        ?.performance?.toFixed(2),
    ),
  ).toEqual(["13.01", "100.00"]);
  // oracle-change: Zed keeps its A whichever round is left out, so the grade is no longer called borderline.
  expect(code).toContain('aria-label="Zed · Performance · A · 100/100"');
  expect(code).not.toContain("This grade is borderline.");
  // oracle-change: VS Code (OSS) has its first speed grade, a D.
  expect(code).toContain(
    'aria-label="VS Code (OSS) · Performance · D · 13/100"',
  );
  expect(code).not.toContain('aria-label="VS Code (OSS) · Performance · C ·');
  expect(code).not.toContain('aria-label="VS Code (OSS) · Performance · B ·');
  expect(code).not.toContain('aria-label="VS Code (OSS) · Performance · A ·');
  // oracle-change: Cursor now has a speed grade from the same jobs as Zed and VS Code.
  expect(code).toContain('aria-label="Cursor · Performance · D · 16.8/100"');
  // oracle-change: The December 30 rerun times the screen, and Cursor’s gap to VS Code is now 8% to 26%.
  expect(code).toContain("Cursor took between 8% and 26% longer than VS Code");
  expect(code).toContain('aria-label="Cursor · Compatibility · A · 100/100"');
  expect(code).toContain("10 of 10 projects, save fidelity only");
  // oracle-change: The OpenCode study is gone, so related guides link to the Conductor guide itself.
  expect(pages.get("claude-code")).toContain(
    'href="/apps/alternatives/conductor/"',
  );
  expect(code).toContain("Zed · Features · B · ");
  for (const [html, original] of [
    [code, "Visual Studio Code"],
    [photo, "Adobe Photoshop"],
  ]) {
    expect(html).toContain('id="option-original"');
    // oracle-change: Photoshop now has a speed grade from its Mac test with GIMP and PhotoCraft, like VS Code.
    expect(html).toContain(original + " · Performance");
    // oracle-change: Photoshop has a feedback letter now, like VS Code.
    expect(html).toContain(original + " User feedback ");
    expect(html).toContain(original + " · User feedback · ");
    const panels = [...(html ?? "").matchAll(/href="#(reports-[^"]+)"/g)];
    // oracle-change: Count feedback letters separately from links to ungraded reports.
    const graded = html?.match(/ · User feedback · [A-D] · /g) ?? [];
    const editor = original === "Visual Studio Code";
    // oracle-change: Compositor now has a letter from its three reports too.
    expect(graded).toHaveLength(4);
    expect(new Set(panels.map((panel) => panel[1]))).toEqual(
      new Set(
        editor
          ? [
              "reports-original",
              "reports-zed",
              "reports-code-server",
              "reports-cursor",
            ]
          : [
              "reports-original",
              "reports-photocraft",
              "reports-gimp",
              "reports-compositor",
            ],
      ),
    );
    for (const panel of panels) expect(html).toContain('id="' + panel[1] + '"');
  }
  const fig = pages.get("figma");
  if (!fig) throw Error("Missing Figma guide");
  expect(fig.indexOf('id="interface"')).toBeGreaterThan(0);
  // oracle-change: The picture-only .fig test is gone. The section returns with the guide’s own compatibility text.
  expect(fig).not.toContain("% diff");
  // oracle-change: The Compatibility column shows even when only Figma has a grade, which says that it sets the standard.
  expect(fig).toContain(".fig is Figma’s own format");
  expect(fig).not.toMatch(/(FigCraft|OpenPencil) · Compatibility · [A-D]/);
});

// oracle-change: OpenCode isn’t compared in the checked Conductor guide, so its section and chart are gone.
// oracle-change: Emdash is the guide’s new second alternative.
it("compares Conductor, T3 Code and Emdash in the Conductor guide", async () => {
  const { html, page } = await renderGuide("conductor");
  expect(html).not.toContain("opencode-vs-t3-code");
  expect(html).not.toContain("OpenCode vs. T3 Code");
  expect(page.fieldwork?.grid?.apps).toEqual([
    "Conductor",
    "T3 Code",
    "Emdash",
  ]);
});

it("permanently redirects the former overall report to the rankings", () => {
  const response = legacyReport();
  expect(response.status).toBe(301);
  expect(response.headers.get("Location")).toBe(benchmarkIndex.path);
});
