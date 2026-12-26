// @vitest-environment jsdom
import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, fireEvent, render, within } from "@testing-library/react";
import { MemoryRouter, useLocation, useNavigate } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import { benchmarkRows } from "../../lib/store-report.server";
import { loader } from "../../routes/apps.alternatives.$slug";
import { alternativesGuide } from "./guides";
import { StoreAlternatives } from "./store-alternatives";
import { alternatives } from "./store-alternatives-data";
import { StoreBenchmarkMethodology } from "./store-benchmark-methodology";
import { Ranking } from "./store-benchmark-ranking";
import { StoreBenchmarks } from "./store-benchmarks";
import { countedReports } from "./store-community-data";
import { development } from "./store-development";
import { guideScore } from "./store-file-results";
import { display, letterGrade } from "./store-grade";
import {
  benchmarkFields,
  defaults,
  outsideOverall,
  rankApps,
  rankingNote,
  testedText,
} from "./store-scoring";

/** Whether the page is as wide as a tablet, where the chart shows fewer bars. */
const stubWidth = (tablet: boolean) =>
  vi.stubGlobal("matchMedia", () => ({
    matches: tablet,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
beforeEach(() => {
  stubWidth(false);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function show(page: React.ReactElement) {
  return render(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <MemoryRouter>{page}</MemoryRouter>
    </AgentNativeI18nProvider>,
  );
}

async function showGuide(slug: string) {
  const request = new Request(
    "https://www.agent-native.com/apps/alternatives/" + slug + "/",
  );
  const page = await loader({ params: { slug }, request });
  if (!("title" in page)) throw Error("Missing comparison: " + slug);
  return show(<StoreAlternatives page={page} />);
}

it("keeps the CapCut pair out of the benchmark overview and its timing comparisons", () => {
  const rows = benchmarkRows();
  expect(rows.find(({ id }) => id === "shotcut")).toMatchObject({
    slug: "premiere-pro",
    performance: null,
  });
  expect(
    rows.filter((row) => row.slug === "capcut" && row.performance !== null),
  ).toEqual([]);
  const view = show(<StoreBenchmarks rows={rows} />);
  expect(view.container.textContent).not.toMatch(
    /We timed opening|4\.94 seconds in Shotcut/,
  );
});

// oracle-change: Every ranked app links to its own review, or to its row in the guide.
it.each([390, 1440])(
  "links each bar and row directly to its study at %ipx",
  (width) => {
    vi.stubGlobal("innerWidth", width);
    const view = show(<StoreBenchmarks rows={benchmarkRows()} />);
    expect(
      view
        .getByRole("link", { name: "Test files and scoring criteria" })
        .getAttribute("href"),
    ).toBe("/oss-benchmarks/methodology/#evidence");
    const clicks: boolean[] = [];
    // Observe native navigation after React handlers, then keep jsdom on this page.
    view.container.addEventListener("click", (event) => {
      clicks.push(event.defaultPrevented);
      event.preventDefault();
    });
    for (const [bar, row, href] of [
      // oracle-change: Brave has no bar or row now; PostHog is in the top twelve with a review.
      [
        /^PostHog · /,
        /^PostHog Compared with Amplitude$/,
        "/apps/reviews/posthog/",
      ],
      [
        // oracle-change: LibreOffice Writer waits for its file test, and every app with a bar now has a review, so the example without one has only a row.
        undefined,
        /^ArmorPaint Compared with Substance 3D Painter$/,
        "/apps/alternatives/substance-3d-painter/#score-armorpaint",
      ],
      [
        // PhotoCraft is outside the top twelve, so it has only a row.
        undefined,
        /^PhotoCraft Compared with Adobe Photoshop$/,
        "/apps/reviews/photocraft/",
      ],
    ] as const) {
      for (const name of bar ? [bar, row] : [row]) {
        // oracle-change: The row can be below the ones the table shows first.
        const link = view.getByRole("link", { name, hidden: true });
        if (link.closest("tr")?.hidden) press(view, /^Show all/);
        clicks.length = 0;
        expect(link.getAttribute("href")).toBe(href);
        expect(link.tabIndex).toBe(0);
        link.focus();
        expect(document.activeElement).toBe(link);
        expect(link.hasAttribute("aria-expanded")).toBe(false);
        fireEvent.click(link);
        fireEvent.click(link, { metaKey: true });
        expect(clicks.splice(0)).toEqual([false, false]);
      }
    }
  },
);

// oracle-change: Every grade counts toward the score now, so its column is always there.
it("shows a column for every grade that counts", () => {
  const rows = benchmarkRows();
  const view = show(
    <StoreBenchmarks
      rows={rows.map((row) => ({ ...row, performance: null }))}
    />,
  );
  const names = view
    .getAllByRole("columnheader")
    .map((header) => header.textContent);
  expect(names.slice(-5)).toEqual(benchmarkFields);
});

it("draws the same empty track on every weight", () => {
  const view = show(<StoreBenchmarks rows={benchmarkRows()} />);
  const tracks = view.getAllByRole("slider").map((slider) => {
    expect(slider.style.accentColor).toBe("");
    return /color-mix\([^)]*\)[^)]*\)/
      .exec(slider.getAttribute("style") ?? "")?.[0]
      .split(" calc")[0];
  });
  expect(tracks[0]).toContain("--b-text-primary");
  expect(new Set(tracks).size).toBe(1);
});

it("counts only the apps with a score at the chosen weights", () => {
  const view = show(<StoreBenchmarks rows={benchmarkRows()} />);
  const text = () => view.container.textContent;
  const compatibility = () =>
    fireEvent.change(view.getByRole("slider", { name: "Compatibility" }), {
      target: { value: "100" },
    });
  // oracle-change: Comparison pages keep adding apps, so the expected count comes from the ranking itself.
  const { ranked } = rankApps(benchmarkRows().map(guideScore));
  expect(ranked.length).toBeGreaterThan(12);
  // An app outside the Store, on two pages, ranked against its fixed original.
  expect(ranked.find(({ id }) => id === "dbgate")?.slug).toBe("datagrip");
  // oracle-change: The chart shows 12 apps at a time and turns through the rest.
  expect(text()).toContain(`Showing 1 to 12 of ${ranked.length} apps`);
  compatibility();
  fireEvent.click(view.getByRole("button", { name: "Coding tools" }));
  // oracle-change: Ghostty now has a grade for 20 published color themes.
  expect(chart(view)).toContain("Ghostty");
  expect(chart(view)).not.toContain("Warp");
  fireEvent.click(view.getByRole("button", { name: "Reset" }));
  expect(text()).not.toContain("None of these apps");
});

it("explains an empty ranking when no app has a grade at the chosen weight", () => {
  const rows = benchmarkRows()
    .map(guideScore)
    .map((row) => ({
      ...row,
      compatibility: undefined,
    }));
  const view = show(
    <Ranking rows={rows} notes={[]}>
      {null}
    </Ranking>,
  );
  fireEvent.change(view.getByRole("slider", { name: "Compatibility" }), {
    target: { value: "100" },
  });
  expect(chart(view)).toEqual([]);
  expect(view.container.textContent).toContain(
    "None of these apps has a grade in the categories you gave weight to.",
  );
});

it("says how many ranked apps have a score when fewer than 12 do", () => {
  const rows = benchmarkRows().map(guideScore);
  // oracle-change: More than 12 ranked apps can have a file grade now, so only three keep theirs here.
  const kept = new Set(
    rankApps(rows)
      .ranked.filter(({ compatibility }) => compatibility?.total)
      .slice(0, 3)
      .map(({ id }) => id),
  );
  expect(kept.size).toBe(3);
  const view = show(
    <Ranking
      rows={rows.map((row) =>
        kept.has(row.id) || !row.compatibility?.total
          ? row
          : { ...row, compatibility: undefined },
      )}
      notes={[]}
    >
      {null}
    </Ranking>,
  );
  fireEvent.change(view.getByRole("slider", { name: "Compatibility" }), {
    target: { value: "100" },
  });
  const scored = chart(view).length;
  expect(scored).toBe(3);
  expect(scored).toBeLessThan(12);
  // oracle-change: Changing weights still uses the same ranked apps, however many pages add.
  expect(view.container.textContent).toContain(
    `${scored} of ${rankApps(rows).ranked.length} apps have a score with these weights.`,
  );
});

// oracle-change: The ranking shows only grades. One line under it says what Development measures.
it("says what a Development grade measures under the ranking", () => {
  const rows = benchmarkRows();
  const view = show(<StoreBenchmarks rows={rows} />);
  const line = (app: string) =>
    view
      // oracle-change: This app can be below the ones the table shows first.
      .getByRole("link", {
        hidden: true,
        name: new RegExp("^" + app + " Compared"),
      })
      .closest("tr")?.textContent;
  // oracle-change: Brave is no longer ranked; PostHog’s Development grade is also A 100.
  expect(line("PostHog")).toContain("A100");
  expect(line("PostHog")).not.toContain("months");
  expect(view.container.textContent).toContain(
    "Development is the share of recent months with a release.",
  );
  // oracle-change: A short history with proof of updates has a grade. Without a full month it has a label instead.
  expect(line("PhotoCraft")).toContain("A100");
  expect(line("PhotoCraft")).not.toMatch(/New|month/);
  expect(line("RustyFiles")).toContain("New");
  expect(line("MaterialCraft")).toContain("New");
  // oracle-change: Homebrew dates two Helio versions in the last twelve months.
  expect(line("Helio")).toContain("D16.7");
  // oracle-change: Vikunja now has 74 reports and a grade. openDAW also qualifies with 33.
  expect(line("OpenCode")).toContain("C57.8");
  expect(line("Vikunja")).toContain("C73");
  expect(line("openDAW")).toContain("D40.9");
});

it("explains a borderline speed grade and an ungraded report count when you select them", () => {
  const rows = benchmarkRows()
    .map(guideScore)
    .map((row, i) => ({
      ...row,
      performance: 90,
      performanceRange: [89, 91] as [number, number],
      // oracle-change: The column needs one app with a letter.
      feedback: i ? null : 90,
      feedbackCount: i ? 9 : 50,
    }));
  const view = show(
    <Ranking rows={rows} notes={[]}>
      {null}
    </Ranking>,
  );
  const page = view.container.textContent;
  expect(page).toContain(
    "This grade is borderline. The score runs from 89 to 91 with one round left out.",
  );
  // oracle-change: The details say how many people’s reports we counted, not the share that are positive.
  expect(page).toContain(
    // oracle-change: The page lead reworded this text.
    "9 firsthand reports. A grade needs 10.",
  );
});

it("opens the reason for MAZANOKE’s speed grade from its letter", () => {
  const view = show(
    <Ranking rows={benchmarkRows().map(guideScore)} notes={[]}>
      {null}
    </Ranking>,
  );
  const row = view
    .getByRole("rowheader", {
      hidden: true,
      name: (label) => label.startsWith("MAZANOKE Compared with"),
    })
    .closest("tr");
  const reason =
    "The PNG job decides this grade. Without it, MAZANOKE would get an A, and its Overall would be a C instead of a D.";
  expect(row?.textContent).toContain(reason);
  expect(row?.nextElementSibling?.textContent).toContain(reason);
});

it("says a file count without a letter is not part of the Overall", () => {
  const view = show(
    <Ranking rows={benchmarkRows().map(guideScore)} notes={[]}>
      {null}
    </Ranking>,
  );
  const line = (app: string) =>
    view
      .getByRole("rowheader", {
        // oracle-change: This app can be below the ones the table shows first.
        hidden: true,
        name: (label) => label.startsWith(app + " Compared with"),
      })
      .closest("tr")?.textContent;
  expect(line("WordCraft")).toContain(
    "A grade also needs a visual check in the editor. " + outsideOverall,
  );
  expect(line("AFFiNE")).toContain(
    "A letter needs files made by other people. " + outsideOverall,
  );
  // GridCraft’s file grade has a letter, so it does count.
  expect(line("GridCraft")).not.toContain(outsideOverall);
});

// oracle-change: These 19 apps had no place before December 24, 2026. Steve approved showing every app with a grade that counts.
it("ranks the apps whose scores were on hold", () => {
  const { ranked, ungraded } = rankApps(benchmarkRows().map(guideScore));
  // oracle-change: Development alone doesn’t make an Overall. Brave and Umami have Features grades again.
  expect(ungraded).toEqual([]);
  expect(ranked.map(({ app }) => app)).toEqual(
    expect.arrayContaining([
      "AFFiNE",
      "Agent-Native Clips",
      "Agent-Native Design",
      "AppFlowy",
      "ChartDB",
      "EffectCraft",
      "FilmCraft",
      "GenOffice Docs",
      "Kdenlive",
      "LibreOffice Writer",
      "MaterialCraft",
      "Memos",
      "MuseScore Studio",
      "ONLYOFFICE Document Editor",
      "Scribus",
      "TextureCraft",
      "WordCraft",
      "Zettlr",
      "drawDB",
    ]),
  );
});

it("shows speed, feedback and report counts on narrow screens, with the reason for a missing grade", () => {
  const rows = benchmarkRows().map(guideScore);
  const view = show(
    <Ranking rows={rows} notes={[]}>
      {null}
    </Ranking>,
  );
  const below = (name: string) =>
    view
      .getByRole("rowheader", {
        // oracle-change: This app can be below the ones the table shows first.
        hidden: true,
        name: (label) => label.startsWith(name + " Compared with"),
      })
      .closest("tr")
      ?.nextElementSibling?.querySelector("details");
  const zed = rows.find(({ app }) => app === "Zed");
  const line = below("Zed")?.querySelector("summary")?.textContent;
  expect(line).toContain("Performance " + letterGrade(zed?.performance ?? 0));
  expect(line).toContain(zed?.reports + " reports");
  const few = rows.find(
    ({ feedback, reports }) => feedback === null && reports > 1,
  );
  if (!few) throw new Error("Every counted app has a feedback grade");
  const details = below(few.app)?.textContent;
  expect(details).toContain("Too few reports");
  expect(details).toContain(countedReports(few.reports));

  // A written reason shows for every other missing grade too.
  let explained = 0;
  const { ranked } = rankApps(rows, defaults);
  for (const field of ["Compatibility", "Development"] as const)
    for (const row of ranked) {
      const sentence = row.reasons?.[field]?.sentence;
      const missing = row.values[benchmarkFields.indexOf(field)] == null;
      if (!sentence || !missing) continue;
      if (field === "Compatibility" && row.compatibility?.note) continue;
      explained++;
      expect(below(row.app)?.textContent).toContain(sentence);
    }
  expect(explained).toBeGreaterThan(0);
});

it("shows a written Not graded file status beside the score", () => {
  const rows = benchmarkRows()
    .filter(({ app }) =>
      ["GridCraft", "FilmCraft", "MuseScore Studio"].includes(app),
    )
    .map((row) => ({
      ...row,
      reasons:
        row.app === "MuseScore Studio"
          ? {}
          : {
              Compatibility: {
                status: "Not graded" as const,
                sentence: "We checked too few files for a grade.",
              },
            },
    }));
  const view = show(
    <Ranking rows={rows} notes={[]}>
      {null}
    </Ranking>,
  );
  const column = view
    .getAllByRole("columnheader")
    .findIndex((header) => header.textContent === "Compatibility");
  const file = (name: string) =>
    view
      .getByRole("rowheader", {
        // oracle-change: This app can be below the ones the table shows first.
        hidden: true,
        name: (label) => label.startsWith(name + " Compared with"),
      })
      .closest("tr")
      ?.cells.item(column)?.textContent;
  // oracle-change: The written reason opens from the status now, so the cell holds both.
  for (const name of ["GridCraft", "FilmCraft"])
    expect(file(name)).toMatch(
      /Not graded\s*We checked too few files for a grade\./,
    );
  // oracle-change: No app is on hold any more, so an untested one says so.
  expect(file("MuseScore Studio")).toBe("Not tested");
  for (const { rank, score } of ranking(view)) {
    expect(rank).toMatch(/^\d+$/);
    // oracle-change: An unfinished score is a button that names its app first.
    expect(score).toMatch(/(^| Score )[A-D][\d.]+$/);
  }
});

it("links to every guide, including comparisons outside the ranked sample", () => {
  const view = show(<StoreBenchmarks rows={benchmarkRows()} />);
  const guides = view.getByRole("navigation", {
    name: "All comparison guides",
  });
  for (const guide of alternatives)
    expect(guides.querySelector(`a[href="${guide.path}"]`)?.textContent).toBe(
      guide.name,
    );
});
it("links from the methodology directly to each merged study and the evidence section", () => {
  const view = show(<StoreBenchmarkMethodology />);
  for (const [name, href] of [
    // oracle-change: The recovery checks stand on their own now that the OpenCode section is gone.
    [
      "Recovery checks",
      "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/coding-tools/controls/README.md",
    ],
    ["Photoshop study", "/apps/alternatives/photoshop/"],
    ["File test criteria", "/oss-benchmarks/methodology/#evidence"],
  ] as const)
    expect(view.getByRole("link", { name }).getAttribute("href")).toBe(href);
});

/** The table’s rows, hidden ones too: rank, app and score. */
function ranking(view: ReturnType<typeof show>) {
  return (
    within(view.getByRole("table"))
      // oracle-change: The table shows 20 apps first and keeps the others hidden.
      .getAllByRole("row", { hidden: true })
      .slice(1)
      // oracle-change: Below each app, narrow screens get a second row with the grades that have no column.
      .filter((row) => within(row).queryByRole("rowheader", { hidden: true }))
      .map((row) => {
        const cells = within(row).getAllByRole("cell", { hidden: true });
        const rank = cells.at(0);
        const score = cells.at(1);
        if (!rank || !score) throw new Error("A ranking row has too few cells");
        return {
          // oracle-change: A filtered list shows the overall place beside it.
          rank:
            rank.querySelector("span span")?.textContent ?? rank.textContent,
          place: rank.querySelector("span span + span")?.textContent,
          app: row.querySelector("th a img + span > span")?.textContent ?? "",
          score:
            // oracle-change: Below the score is how much of the app we tested. An unfinished score’s link names the app first.
            (
              score.querySelector("a")?.textContent ??
              score.firstElementChild?.textContent
            )?.replace(/^.* Score /, ""),
          tested: score.lastElementChild?.textContent,
        };
      })
  );
}
const chart = (view: ReturnType<typeof show>) =>
  view
    .queryAllByRole("link", { name: / · [\d.]+$/ })
    .map((link) => link.getAttribute("aria-label")?.split(" · ")[0]);

it("filters the ranking and the chart, and links to the methodology", () => {
  const view = show(<StoreBenchmarks rows={benchmarkRows()} />);
  expect(
    view.getByRole("link", { name: "How we score apps" }).getAttribute("href"),
  ).toBe("/oss-benchmarks/methodology/");
  const all = ranking(view).map(({ app }) => app);
  // oracle-change: VS Code (OSS) now qualifies on verified features.
  expect(all).toContain("VS Code (OSS)");
  const seen: string[] = [];
  for (const [tab, includes, excludes] of [
    // oracle-change: Zed still has a Features grade and appears under Coding tools.
    ["Coding tools", "Zed", "GridCraft"],
    // oracle-change: Use the same ranked editor to check that Office excludes coding tools.
    ["Office", "GridCraft", "Zed"],
    ["Creative", "PhotoCraft", "GridCraft"],
    ["Data, diagrams & web", "DBeaver", "PhotoCraft"],
  ] as const) {
    fireEvent.click(view.getByRole("button", { name: tab }));
    const rows = ranking(view);
    const names = rows.map(({ app }) => app);
    expect(names).toContain(includes);
    expect(names).not.toContain(excludes);
    // Each tab has its own first place, and the chart shows its top apps.
    expect(rows[0]?.rank).toBe("1");
    expect(chart(view)).toEqual(
      rows
        .filter(({ rank }) => rank !== "—")
        // oracle-change: The chart starts with the top 12 and turns to the others.
        .slice(0, 12)
        .map(({ app }) => app),
    );
    seen.push(...names);
  }
  // Every app is under exactly one tab.
  expect(seen.sort()).toEqual(all.sort());
});

/** Shows the address too, and can go back. */
function Address() {
  const { search } = useLocation();
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => void navigate(-1)}>
      {"Address" + search}
    </button>
  );
}
const showAt = (address: string) =>
  render(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <MemoryRouter initialEntries={[address]}>
        <StoreBenchmarks rows={benchmarkRows()} />
        <Address />
      </MemoryRouter>
    </AgentNativeI18nProvider>,
  );

it("keeps the filters in the address, and goes back through them", () => {
  const view = showAt("/oss-benchmarks/?ref=mail");
  const address = () => view.getByRole("button", { name: /^Address/ });
  const all = ranking(view);
  expect(all.map(({ place }) => place)).not.toContain("#1 overall");
  expect(view.queryByRole("combobox")).toBeNull();
  fireEvent.click(view.getByRole("button", { name: "Creative" }));
  fireEvent.change(view.getByRole("combobox", { name: "Original app" }), {
    target: { value: "photoshop" },
  });
  expect(address().textContent).toBe(
    "Address?ref=mail&category=creative&original=photoshop",
  );
  expect(
    view
      .getByRole("link", {
        name: "Compare the free Adobe Photoshop alternatives",
      })
      .getAttribute("href"),
  ).toBe("/apps/alternatives/photoshop/");
  const rows = ranking(view);
  expect(rows.map(({ app }) => app)).toContain("PhotoCraft");
  // Each app keeps the place, score and order it has among all apps.
  expect(rows.map(({ app, score }) => [app, score])).toEqual(
    all
      .filter(({ app }) => rows.some((row) => row.app === app))
      .map(({ app, score }) => [app, score]),
  );
  for (const { app, place } of rows)
    expect(place).toBe(
      "#" + all.find((row) => row.app === app)?.rank + " overall",
    );
  fireEvent.click(address());
  expect(address().textContent).toBe("Address?ref=mail&category=creative");
  fireEvent.click(view.getByRole("switch", { name: "At least 80% tested" }));
  expect(address().textContent).toBe(
    "Address?ref=mail&category=creative&tested=80",
  );
  fireEvent.click(address());
  fireEvent.click(address());
  expect(ranking(view)).toEqual(all);
});

it("opens a filtered address, and offers a way out when nothing matches", () => {
  const view = showAt("/oss-benchmarks/?category=editors&tested=80");
  expect(
    view
      .getByRole("switch", { name: "At least 80% tested" })
      .getAttribute("aria-checked"),
  ).toBe("true");
  expect(ranking(view).map(({ app }) => app)).toEqual(
    expect.arrayContaining(["OpenCode", "Zed"]),
  );
  for (const { tested } of ranking(view))
    expect(parseInt(tested ?? "")).toBeGreaterThanOrEqual(80);
  cleanup();
  // An original from another category doesn’t filter anything.
  const other = showAt("/oss-benchmarks/?category=office&original=photoshop");
  expect(ranking(other).map(({ app }) => app)).toContain("GridCraft");
  cleanup();
  // oracle-change: The OneNote alternatives both have less than 80% coverage.
  const none = showAt(
    "/oss-benchmarks/?category=office&original=onenote&tested=80",
  );
  expect(none.getByRole("status").textContent).toBe(
    "No apps match these filters.",
  );
  expect(none.queryByRole("table")).toBeNull();
  fireEvent.click(none.getByRole("button", { name: "Clear filters" }));
  expect(ranking(none).length).toBeGreaterThan(12);
  expect(none.getByRole("button", { name: /^Address/ }).textContent).toBe(
    "Address",
  );
});

it("says how much of each app is tested, without touching its score", () => {
  const view = show(<StoreBenchmarks rows={benchmarkRows()} />);
  const tested = new Map(
    ranking(view).map(({ app, tested }) => [app, tested] as const),
  );
  // oracle-change: The share comes with the score, so the two can’t disagree.
  for (const { app, measured } of rankApps(benchmarkRows().map(guideScore))
    .ranked)
    expect([app, tested.get(app)]).toEqual([app, testedText(measured)]);
  const share = (id: string) =>
    benchmarkRows()
      .map(guideScore)
      .find((row) => row.id === id)?.measured;
  // oracle-change: OpenCode now has a file grade from ten npm packages.
  expect(share("opencode")).toBe(100);
  // oracle-change: Squoosh now has 43 reports, so its user feedback counts.
  // oracle-change: Its speed grade counts since December 25, so nothing is missing.
  expect(share("squoosh")).toBe(100);
});

it("ranks every open source app once, with unfinished scores marked", () => {
  const rows = benchmarkRows();
  const view = show(<StoreBenchmarks rows={rows} />);
  const listed = ranking(view);
  const text = view.container.textContent;
  expect(new Set(rows.map(({ id }) => id)).size).toBe(rows.length);
  expect(rows.map(({ category }) => category)).not.toContain("other");
  // Our mail and calendar apps aren’t open source.
  expect(rows.filter(({ id }) => ["mail", "calendar"].includes(id))).toEqual(
    [],
  );
  const result = rankApps(rows.map(guideScore));
  expect(listed.map(({ app }) => app)).toEqual(
    result.ranked.map(({ app }) => app),
  );
  expect(listed.length + result.ungraded.length).toBe(rows.length);
  for (const name of result.ungraded) expect(text).toContain(name);
  // After the rank, a missing grade says why in words.
  // oracle-change: The rows that wait for “Show all” count too.
  for (const row of view.getAllByRole("row", { hidden: true }))
    for (const cell of [...row.querySelectorAll("td")].slice(1))
      expect(cell.textContent).not.toContain("—");
  const placed = result.ranked.map((row, i) => {
    const shown = listed.at(i);
    if (!shown) throw new Error("The table has no row for " + row.app);
    return { ...row, row: shown };
  });
  for (const { row } of placed.filter(({ complete }) => complete))
    expect(row.score).toMatch(/^[A-D][\d.]+$/);
  // oracle-change: An unfinished score looks the same, and its panel says what’s missing.
  for (const { app, score, waiting, row } of placed.filter(
    ({ complete }) => !complete,
  )) {
    expect(row.score).toContain(letterGrade(score ?? 0) + display(score));
    expect(row.score).not.toContain("so far");
    const link = view.getByRole("link", {
      // oracle-change: This app can be below the ones the table shows first.
      hidden: true,
      name: (name) => name.startsWith(app + " Score"),
    });
    const panel = document.getElementById(
      link.getAttribute("aria-controls") ?? "",
    );
    for (const name of waiting)
      expect(panel?.textContent.toLowerCase()).toContain(name.toLowerCase());
  }
  const compared = result.ranked.filter((row) => row.compares);
  // oracle-change: A count without a letter isn’t a grade, so its app still counts as missing one.
  const missing = compared.filter((row) => row.values[1] == null).length;
  // oracle-change: Any missing grade can change a score now, so one line covers them all.
  expect(text).toContain(rankingNote(result));
  // oracle-change: The ranking uses a curly apostrophe, like the grade tables.
  // oracle-change: VS Code (OSS) has no Features grade either, so this reads the file column alone.
  const column = view
    .getAllByRole("columnheader")
    .findIndex((header) => header.textContent === "Compatibility");
  const files = view
    // oracle-change: The rows that wait for “Show all” count too.
    .getAllByRole("rowheader", { hidden: true })
    .map(
      (header) => header.closest("tr")?.cells.item(column)?.textContent ?? "",
    );
  // oracle-change: Ten ranked apps have a speed grade now, so Performance has a column with the same words.
  expect(files.filter((text) => text.includes("Can’t test yet"))).toHaveLength(
    compared.filter((row) => !row.compatibility && row.whyMissing.Compatibility)
      .length,
  );
  expect(
    files.filter((text) =>
      // A cell with a note holds the note’s text too.
      /Not tested|Can’t test yet|Not graded/.test(text),
    ),
  ).toHaveLength(missing);
  // oracle-change: Our own apps follow the same rule as the others.
  expect(listed.map(({ app }) => app)).toEqual(
    expect.arrayContaining(["Agent-Native Clips", "Agent-Native Design"]),
  );
  // Two more aren’t ranked at all, and the page says why.
  expect(rows.map(({ id }) => id)).not.toContain("open-webui");
  expect(text).toContain("its license restricts rebranding");
  expect(text).toContain("Warp (client) is open source too");
  fireEvent.click(view.getByRole("button", { name: "Creative" }));
  expect(view.container.textContent).not.toContain(
    "Warp (client) is open source too",
  );
});

// oracle-change: The note is in the details under the grade table.
it("shows the age of the SiteJabber reviews under Gmail’s feedback grade", async () => {
  const view = await showGuide("gmail");
  // oracle-change: Gmail’s grade includes 86 dated SiteJabber reviews from 2007–2022.
  const note = view.getByText(
    "86 of these reports are SiteJabber reviews from 2007 to 2022.",
  );
  expect(note.closest("details")?.textContent).toContain(
    "User feedback (Gmail): 86 of these reports",
  );
});

it("shows the Omega Nebula study and keeps the complete source data accessible", async () => {
  const view = await showGuide("photoshop");
  // oracle-change: The nebula is the only gallery sample, checked in PhotoCraft's Mac app. Keep synthetic fixtures out.
  const nebula = view.container.querySelector("#psd-m17");
  expect(nebula?.getAttribute("aria-pressed")).toBe("true");
  expect(nebula?.closest("[role=group]")?.hasAttribute("hidden")).toBe(true);
  expect(view.container.querySelector("#psd-summit")).toBeNull();
  expect(view.container.textContent).not.toContain("Mountain landscape");
  expect(view.container.querySelector("#psd-blend-and-clipping")).toBeNull();
  // oracle-change: The guide links only to the Mac app results. The CSV also holds an older web test.
  expect(
    view.container.querySelector('a[href$="/psd-import/mac-apps/README.md"]'),
  ).toBeTruthy();
  expect(
    view.container.querySelector('a[href$="/psd/results.csv"]'),
  ).toBeNull();
  // oracle-change: The files were saved again from PhotoCraft's Mac app.
  expect(view.container.textContent).toContain(
    // oracle-change: The page lead reworded this text.
    "All 26 files saved in PhotoCraft reopened in Photoshop",
  );
  // oracle-change: The full Photoshop study owns the PSD sample captions.
  expect(
    Array.from(
      view.container.querySelectorAll(
        "#file-compatibility > div > [role=group] + div figcaption img",
      ),
      (image) => [image.getAttribute("src"), image.getAttribute("alt")],
    ),
  ).toEqual([
    ["/store-preview/brands/photoshop.png", ""],
    ["/store-preview/icons/photocraft.png", ""],
  ]);
});

it("updates the ranking without inventing scores for apps with no weighted evidence", () => {
  const rows = benchmarkRows();
  // oracle-change: Report counts come from the counts file, so check the rule instead of each number.
  for (const { feedback, reports } of rows)
    expect(feedback === null || reports >= 10).toBe(true);
  // oracle-change: DBeaver has two more reports from a third source.
  expect(rows.find((r) => r.app === "DBeaver")).toMatchObject({
    feedback: (100 * (47 + 6 / 2)) / 82,
    feedbackSource: undefined,
    reports: 82,
  });
  expect(rows.filter((r) => r.feedback !== null).map((r) => r.app)).toEqual(
    // oracle-change: OpenCode has a grade again with 58 reports.
    expect.arrayContaining(["Immich", "Brave", "OpenCode"]),
  );
  // oracle-change: Brave and Zen now share the three-browser test, even on the Arc page.
  expect(
    rows.flatMap(({ app, performance }) =>
      performance === null ? [] : [[app, performance.toFixed(1)]],
    ),
  ).toEqual([
    // oracle-change: DesignCraft was timed against InDesign on December 25.
    ["DesignCraft", "100.0"],
    // oracle-change: Squoosh and MAZANOKE were timed on December 25.
    ["Squoosh", "75.5"],
    // oracle-change: Illustrator joined the map test on December 25, which moved SVG-Edit from 80.9 to 80.7.
    ["SVG-Edit", "80.7"],
    ["VectorCraft", "100.0"],
    // oracle-change: Codex CLI joined the December 25 test and all three grades were worked out again. OpenCode stayed a D at 48.53, shown rounded.
    ["OpenCode", "48.5"],
    // oracle-change: The December 24 test timed VS Code (OSS) for the first time and Zed again.
    ["VS Code (OSS)", "15.7"],
    ["Zed", "87.9"],
    // oracle-change: Warp and Ghostty have been timed too. Warp isn’t ranked.
    ["Ghostty", "100.0"],
    // oracle-change: DBeaver has been timed against DataGrip.
    ["DBeaver", "61.9"],
    // oracle-change: drawDB and ChartDB were timed on December 26.
    ["drawDB", "68.3"],
    // oracle-change: Word, WordCraft, LibreOffice Writer and ONLYOFFICE were timed on December 25.
    ["ONLYOFFICE Document Editor", "6.9"],
    // oracle-change: Open Slide was timed against DeckCraft on December 24. DeckCraft's ranking row comes from PowerPoint, so it keeps no speed grade there.
    ["Open Slide", "100.0"],
    ["WordCraft", "82.6"],
    ["Brave", "49.3"],
    // oracle-change: ComfyUI and InvokeAI were timed on December 25.
    ["ComfyUI", "94.5"],
    // oracle-change: FigCraft and OpenPencil were timed on December 25.
    ["FigCraft", "100.0"],
    ["OpenPencil", "22.9"],
    // oracle-change: RustyFiles was timed against Finder on December 24.
    ["RustyFiles", "70.3"],
    ["Zen", "100.0"],
    // oracle-change: Opening the workbook no longer counts, because each app used its own window size.
    ["GridCraft", "29.0"],
    // oracle-change: Adobe Audition joined Audacity and SoundCraft in the December 25–26 speed test.
    ["Audacity", "92.8"],
    ["SoundCraft", "43.3"],
    // oracle-change: CADCraft was timed against AutoCAD on December 25.
    ["CADCraft", "100.0"],
    // oracle-change: SolidCraft and FreeCAD were timed on December 25.
    ["SolidCraft", "97.5"],
    ["FreeCAD", "42.5"],
    // oracle-change: darktable was timed beside Lightroom Classic and RawTherapee on December 25.
    ["darktable", "67.9"],
    // oracle-change: RawTherapee now has a feature comparison and joins the ranking.
    ["RawTherapee", "23.2"],
    ["InvokeAI", "99.9"],
    ["MAZANOKE", "27.6"],
    // oracle-change: iTerm2 was timed against Warp on December 25, in its own comparison.
    ["iTerm2", "16.5"],
    // oracle-change: The December 25 test timed Codex CLI for the first time.
    ["Codex CLI", "100.0"],
    ["LibreOffice Writer", "80.7"],
    ["LibreOffice Calc", "77.0"],
    // oracle-change: DbGate was timed against DataGrip on December 24, in its own test.
    ["DbGate", "100.0"],
    ["ChartDB", "55.7"],
    // oracle-change: muCommander was timed on December 25, in its own session.
    ["muCommander", "31.8"],
  ]);
  // oracle-change: Open Slide is the tenth ranked app with a speed grade. DeckCraft is ranked by its PowerPoint comparison, so the Pitch test does not grade its ranking row.
  expect(rows.find((r) => r.app === "DeckCraft")?.performance).toBeNull();
  expect(rows.find((r) => r.app === "Open Slide")?.performance).toBe(100);
  const view = show(<StoreBenchmarks rows={rows} />);
  const weights = () =>
    view
      .getAllByRole("slider")
      // The page shows whole percentages.
      .map((slider) => Math.round((slider as HTMLInputElement).valueAsNumber));
  const find = (app: string) =>
    ranking(view).find((entry) => entry.app === app);
  const value = (app: string) => Number(find(app)?.score?.slice(1));
  const slide = (name: string) =>
    fireEvent.change(view.getByRole("slider", { name }), {
      target: { value: "100" },
    });
  // oracle-change: All five grades count since December 25, 2026.
  expect(weights()).toEqual([40, 20, 20, 10, 10]);
  // oracle-change: SoundCraft’s short release record counts. It gained a yes for cutting clips.
  // oracle-change: The new everyday rows raised its Features grade, and its speed grade counts since December 25.
  // oracle-change: It now has 42 reports, so its user feedback counts too.
  // oracle-change: Adobe Audition joined Audacity and SoundCraft on December 26, lowering SoundCraft’s Performance to 43.3 and Overall to C68.7.
  // oracle-change: Its command-line tool runs saved commands, a partial match for batch macros.
  expect(find("SoundCraft")?.score).toBe("C70");
  slide("Development");
  expect(weights()).toEqual([0, 0, 0, 100, 0]);
  // oracle-change: Every valid release grade counts.
  expect(value("SoundCraft")).toBe(100);
  // oracle-change: Brave has no Overall now, so PostHog checks the value.
  expect(value("PostHog")).toBe(development("PostHog")?.score);
  slide("Compatibility");
  expect(weights()).toEqual([0, 100, 0, 0, 0]);
  // oracle-change: Apps without a file grade have no rank at this weight.
  // oracle-change: PdfCraft has a file count without a grade now, so SoundCraft’s 20 of 20 checks the value.
  expect(value("SoundCraft")).toBeCloseTo(100, 0);
  // oracle-change: With all the weight on a grade it doesn’t have, an app goes last without a rank or a score.
  // oracle-change: FilmCraft is on hold now, so VectorCraft stands in for it.
  // oracle-change: Brave isn’t listed now, so PostHog stands in for it.
  for (const app of ["FigCraft", "PostHog"])
    expect(find(app)).toMatchObject({ rank: "—", app, score: "No score" });
  // oracle-change: Compatibility alone ranks GridCraft by its Excel result.
  expect(value("GridCraft")).toBeCloseTo(30, 0);
  expect(value("VectorCraft")).toBe(55);
  const ranks = ranking(view).map(({ rank }) => rank);
  expect(ranks.slice(ranks.indexOf("—")).every((rank) => rank === "—")).toBe(
    true,
  );
  expect(chart(view)).not.toContain("FigCraft");
  fireEvent.click(view.getByRole("button", { name: "Reset" }));
  expect(weights()).toEqual([40, 20, 20, 10, 10]);
  // oracle-change: SoundCraft’s short release record counts. It gained a yes for cutting clips.
  // oracle-change: The new everyday rows raised its Features grade, and its speed grade counts since December 25.
  // oracle-change: It now has 42 reports, so its user feedback counts too.
  // oracle-change: Adobe Audition joined Audacity and SoundCraft on December 26, lowering SoundCraft’s Performance to 43.3 and Overall to C68.7.
  // oracle-change: Its command-line tool runs saved commands, a partial match for batch macros.
  expect(find("SoundCraft")?.score).toBe("C70");
});

it("switches AppFlowy screenshots and full-size links together, with no words that repeat the picture", async () => {
  // oracle-change: The Figma guide has no FigCraft gallery now. AppFlowy’s gallery on the Notion guide has three or more pictures.
  const slides = alternativesGuide("notion")?.apps.appflowy?.slides ?? [];
  const next = slides.at(1);
  if (!next) throw Error("Missing the second AppFlowy screenshot");
  expect(slides.length).toBeGreaterThanOrEqual(3);
  const view = await showGuide("notion");
  const button = view.getByRole("button", { name: next.alt });
  const gallery = button.closest("figure");
  if (!gallery) throw Error("Missing screenshot gallery");
  expect(gallery.querySelector("a")?.getAttribute("href")).toBe(
    slides.at(0)?.src,
  );
  fireEvent.click(button);
  expect(button.getAttribute("aria-pressed")).toBe("true");
  expect(gallery.querySelector("a")?.getAttribute("href")).toBe(next.src);
  expect(gallery.querySelector("a img")?.getAttribute("alt")).toBe(next.alt);
  // oracle-change: Captions that only describe the picture are gone. The alt text still does.
  expect(next.caption).toBeUndefined();
  expect(gallery.querySelector("figcaption")?.textContent ?? "").not.toContain(
    next.alt,
  );
});

/** The apps the table shows, with their places. */
const shown = (view: ReturnType<typeof show>) => {
  const open = view
    .getAllByRole("rowheader")
    .map((header) => header.querySelector("a img + span > span")?.textContent);
  return ranking(view).filter(({ app }) => open.includes(app));
};
const press = (view: ReturnType<typeof show>, name: string | RegExp) =>
  fireEvent.click(view.getByRole("button", { name }));
const blocked = (view: ReturnType<typeof show>, name: string) =>
  view.getByRole("button", { name }).getAttribute("aria-disabled") === "true";

it("shows 20 apps first, then all of them in place", () => {
  const view = show(<StoreBenchmarks rows={benchmarkRows()} />);
  const all = ranking(view);
  expect(all.length).toBeGreaterThan(20);
  expect(shown(view)).toEqual(all.slice(0, 20));
  // The others are in the page all along, with their links.
  expect(
    view.container.querySelectorAll("tbody tr[hidden] th a[href]"),
  ).toHaveLength(all.length - 20);
  const focus = vi.spyOn(HTMLElement.prototype, "focus");
  press(view, `Show all ${all.length} apps`);
  expect(shown(view)).toEqual(all);
  expect(view.queryByRole("button", { name: /^Show all/ })).toBeNull();
  // The first new app takes the focus, and the page doesn’t scroll to it.
  expect(focus.mock.calls).toEqual([[{ preventScroll: true }]]);
  // oracle-change: Tied scores can give the 21st app the same rank as the 20th.
  expect(document.activeElement).toBe(
    view.container.querySelectorAll("tbody th a").item(20),
  );
  focus.mockRestore();
  // Another weight changes the order and keeps every app in view.
  fireEvent.change(view.getByRole("slider", { name: "Development" }), {
    target: { value: "100" },
  });
  expect(shown(view)).toHaveLength(all.length);
  expect(shown(view)).not.toEqual(all);
});

it("counts the apps the filters leave, and shows short lists whole", () => {
  const view = showAt("/oss-benchmarks/");
  const button = () => view.queryByRole("button", { name: /^Show all/ });
  press(view, /^Show all/);
  let longer = 0;
  for (const tab of [
    "Creative",
    "Coding tools",
    "Office",
    "Data, diagrams & web",
  ]) {
    press(view, tab);
    const all = ranking(view);
    if (all.length > 20) longer++;
    expect(button()?.textContent).toBe(
      all.length > 20 ? `Show all ${all.length} apps` : undefined,
    );
    expect(shown(view)).toEqual(all.slice(0, 20));
    // The place among all apps stays beside the place in this list.
    for (const { place } of all) expect(place).toMatch(/^#\d+ overall$/);
  }
  expect(longer).toBeGreaterThan(0);
});

it("needs no button for 20 apps, and has none without apps", () => {
  const { ranked } = rankApps(benchmarkRows().map(guideScore));
  for (const [count, buttons] of [
    [21, 1],
    [20, 0],
    [0, 0],
  ] as const) {
    const view = show(
      <Ranking rows={ranked.slice(0, count)} notes={[]}>
        {null}
      </Ranking>,
    );
    expect(view.queryAllByRole("button", { name: /^Show all/ })).toHaveLength(
      buttons,
    );
    expect(view.queryAllByRole("rowheader")).toHaveLength(Math.min(count, 20));
    expect(view.queryAllByRole("button", { name: /chart/ })).toHaveLength(
      count ? 2 : 0,
    );
    view.unmount();
  }
});

it("turns the chart through every app with a score, apart from the table", () => {
  const view = show(<StoreBenchmarks rows={benchmarkRows()} />);
  const all = ranking(view).map(({ app }) => app);
  const next = view.getByRole("button", { name: "Next apps in the chart" });
  expect(blocked(view, "Previous apps in the chart")).toBe(true);
  next.focus();
  const seen = chart(view);
  while (!blocked(view, "Next apps in the chart")) {
    press(view, "Next apps in the chart");
    seen.push(...chart(view));
  }
  expect(seen).toEqual(all);
  expect(document.activeElement).toBe(next);
  // Another press at the end changes nothing.
  const last = chart(view);
  press(view, "Next apps in the chart");
  expect(chart(view)).toEqual(last);
  expect(shown(view).map(({ app }) => app)).toEqual(all.slice(0, 20));
  press(view, "Previous apps in the chart");
  expect(blocked(view, "Next apps in the chart")).toBe(false);
});

it("shows fewer bars where their names would not fit", () => {
  stubWidth(true);
  const view = show(<StoreBenchmarks rows={benchmarkRows()} />);
  const all = ranking(view).map(({ app }) => app);
  press(view, "Next apps in the chart");
  // oracle-change: Longer names were cut off with 10 bars, so there are 9.
  expect(chart(view)).toEqual(all.slice(9, 18));
});

it("lets a long name in the chart break before an inner capital", () => {
  const view = show(
    <Ranking
      rows={benchmarkRows()
        .map(guideScore)
        .filter(({ app }) => app === "muCommander")}
      notes={[]}
    >
      {null}
    </Ranking>,
  );
  const name = view
    .getByRole("link", { name: /^muCommander · / })
    .querySelector("[title]");
  expect(name?.innerHTML).toBe("mu<wbr>Commander");
  expect(name?.textContent).toBe("muCommander");
});

it("starts the chart over after another filter or weight", () => {
  const view = show(<StoreBenchmarks rows={benchmarkRows()} />);
  const top = () =>
    ranking(view)
      .filter(({ rank }) => rank !== "—")
      // oracle-change: Longer names were cut off with 14 bars, so there are 12.
      .slice(0, 12)
      .map(({ app }) => app);
  press(view, "Next apps in the chart");
  expect(chart(view)).not.toEqual(top());
  press(view, "Creative");
  expect(chart(view)).toEqual(top());
  press(view, "All");
  press(view, "Next apps in the chart");
  fireEvent.change(view.getByRole("slider", { name: "Development" }), {
    target: { value: "100" },
  });
  expect(chart(view)).toEqual(top());
  press(view, "Next apps in the chart");
  press(view, "Reset");
  expect(chart(view)).toEqual(top());
});
