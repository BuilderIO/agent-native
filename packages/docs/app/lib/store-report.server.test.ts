import { existsSync } from "node:fs";

import { assert, expect, it } from "vitest";

import { DOCS_LOCALES, sitePathForLocale } from "../components/docs-locale";
import {
  alternativesGuide,
  originalGuide,
  reviews,
} from "../components/store-site/guides";
import { guideData } from "../components/store-site/guides/comparisons";
import { reviewsDirectory } from "../components/store-site/reviews-directory";
import { alternatives } from "../components/store-site/store-alternatives-data";
import {
  communitySample,
  pilotIds,
} from "../components/store-site/store-community-data";
import { matchedTasks } from "../components/store-site/store-fieldwork";
import { letterGrade } from "../components/store-site/store-grade";
import { featureIntro } from "../components/store-site/store-photo-report-data";
import en from "../i18n/en-US";
import {
  buildAlternativesPages,
  guideScore,
} from "./alternatives-pages.server";
import { loadGuideI18n, resolveUnit } from "./guides-i18n.server";
import { recordedFieldwork, storeFieldwork } from "./store-fieldwork.server";
import { storeMessages } from "./store-messages.server";
import { guideScores } from "./store-report.server";
import { buildReviewPages, reviewReport } from "./store-review.server";

function countsFor(slug: string) {
  const guide = alternatives.find((entry) => entry.slug === slug);
  assert.isDefined(guide);
  return guideScores(guide).rows;
}

function missingPictures(content: unknown) {
  const paths = JSON.stringify(content).match(/\/store-preview\/[^"]+/g) ?? [];
  // oracle-change: A clip's path ends in a version, which isn't part of the file name.
  return paths.filter((path) => !existsSync("public" + path.split("?")[0]));
}

it("counts each alternative separately and locates the original on either side of a grid", () => {
  // oracle-change: The alternatives change rank as evidence arrives. Each must occur exactly once.
  expect(
    countsFor("figma")
      .map((row) => row.app)
      .sort(),
  ).toEqual(["Agent-Native Design", "FigCraft", "OpenPencil"]);
  // oracle-change: Neither the installed CADCraft nor QCAD Community can open DWG files.
  expect(
    storeFieldwork("en-US", "autocad")?.grid?.rows.find(
      (row) => row.id === "dwg-files",
    )?.values,
  ).toEqual(["verified", "missing", "missing", "missing"]);
  // oracle-change: The checked Lightroom guide counts what each app leaves behind, and neither moves a whole catalog. EffectCraft can import a subset of After Effects projects.
  expect(
    storeFieldwork("en-US", "lightroom")?.grid?.rows.find(
      (row) => row.id === "move-a-classic-catalog",
    )?.values,
    // oracle-change: RawTherapee reads folders but has no Classic catalog importer.
  ).toEqual(["partial", "missing", "partial", "missing"]);
  expect(
    storeFieldwork("en-US", "after-effects")?.grid?.rows.find(
      (row) => row.id === "open-aep",
    )?.values,
    // oracle-change: The checked After Effects guide lists EffectCraft before HyperFrames.
  ).toEqual(["verified", "partial", "missing"]);
  // oracle-change: EffectCraft exported the full 12-second MP4 in its web editor on a Mac.
  expect(
    storeFieldwork("en-US", "after-effects")?.grid?.rows.find(
      (row) => row.id === "mp4",
    )?.values,
  ).toEqual(["verified", "verified", "partial"]);
  // Miro is in the first column. Excalidraw's layout mod is partial.
  expect(countsFor("miro")).toMatchObject([
    { app: "Excalidraw" },
    { app: "Mermaid Live Editor" },
  ]);
});

// oracle-change: The checked TablePlus and DataGrip guides leave timings out, so these read the recorded runs.
it("scores only the two matched desktop queries for TablePlus", () => {
  const trial = recordedFieldwork("tableplus")?.trial;
  if (!trial) throw new Error("Missing query results");
  const apps = ["TablePlus", "DBeaver"];
  expect(matchedTasks(apps, trial)).toEqual([
    {
      task: "Group orders by region",
      values: [expect.closeTo(92.477833, 5), expect.closeTo(119.0782915, 5)],
    },
    {
      task: "Show the 20 largest purchases",
      values: [expect.closeTo(88.757479, 5), expect.closeTo(96.0109795, 5)],
    },
  ]);
  const [tablePlus, dbeaver] = apps.map(
    (name) => trial.runs.find((run) => run.app === name)?.tasks,
  );
  if (!tablePlus || !dbeaver) throw new Error("Missing client");
  for (const tasks of [tablePlus, dbeaver]) {
    expect(tasks.map((t) => [t.ms.length, t.attempts])).toEqual([
      [6, 7],
      [6, 8],
    ]);
  }
  expect(
    tablePlus.map(
      (t, i) =>
        t.ms.filter((ms, j) => {
          const other = dbeaver.at(i)?.ms.at(j);
          if (other === undefined) throw new Error("Unpaired measurement");
          return ms < other;
        }).length,
    ),
  ).toEqual([6, 3]);
});

it("keeps the earlier DataGrip CSV export separate from query timings", () => {
  const data = recordedFieldwork("datagrip");
  assert.isDefined(data?.trial);
  expect(
    matchedTasks(["DataGrip", "DBeaver"], data.trial).map((r) => r.task),
  ).toEqual(["Group orders by region", "Show the 20 largest purchases"]);
  for (const run of data.trial.runs)
    expect(run.tasks.map((t) => [t.ms.length, t.attempts])).toEqual([
      [6, 6],
      [6, 8],
    ]);
  const runs = data.additionalTrials?.[0]?.runs;
  expect(runs?.map((r) => r.app)).toEqual(["DataGrip", "DBeaver"]);
  for (const run of runs ?? []) {
    expect(run.tasks).toHaveLength(1);
    expect(run.tasks[0]?.task).toBe("Save a 20-row CSV after confirmation");
    expect(run.tasks[0]?.ms).toHaveLength(3);
  }
});

it("keeps the local OpenClaw edition distinct from upstream automation and names the tested FilmCraft export", () => {
  expect(
    storeFieldwork("en-US", "manus")?.grid?.rows.find(
      (r) => r.id === "schedules",
    )?.values,
    // oracle-change: The OpenClaw edition Get installs has schedules turned off, and Hermes Agent, the page's new third app, has them.
  ).toEqual(["verified", "missing", "verified"]);
  // oracle-change: The score and introduction both describe the installed app.
  expect(guideData("manus")?.gridIntro).toContain(
    "leaves out schedules and chat apps",
  );
  // oracle-change: The checked guide compares five apps, and its export row covers watermarks and names FilmCraft's exact check.
  const watermark = storeFieldwork("en-US", "capcut")?.grid?.rows.find(
    (r) => r.id === "watermark",
  );
  // oracle-change: Signed-out CapCut for Mac exported plain 1080p and 4K clips
  // without a watermark. Automatic caption and SRT exports both prompted for Pro.
  expect(watermark?.tested).toContain(0);
  for (const id of ["captions", "srt"]) {
    const row = storeFieldwork("en-US", "capcut")?.grid?.rows.find(
      (item) => item.id === id,
    );
    expect(row?.values[0]).toBe("partial");
    expect(row?.tested).toContain(0);
    expect(row?.note).toContain("Pro");
  }
  expect(watermark?.values).toEqual([
    "verified",
    "verified",
    "verified",
    "verified",
    "verified",
  ]);
  // oracle-change: The row names the export limits. The method keeps the clip length and edition.
  expect(watermark?.note).toContain("4K exports from Concat showed none");
  expect(watermark?.note).toContain("Kdenlive and Shotcut on desktop");
  expect(watermark?.note).toContain("FilmCraft at 720p");
  expect(guideData("capcut")?.method).toContain("six-second silent H.264 clip");
  expect(guideData("capcut")?.method).toContain(
    "free 720p export checks used the web edition",
  );
  // oracle-change: The method says what FilmCraft does with captions instead of listing the seconds we checked.
  expect(guideData("capcut")?.method).toContain(
    "FilmCraft can import SRT captions and save them as a separate SRT file. In the web edition, the exported MP4 and MOV kept both the captions and the sound.",
  );
  for (const [slug, id] of [
    // oracle-change: The checked guides call this row captions and don't always list FilmCraft last.
    ["capcut", "captions"],
    ["final-cut-pro", "captions"],
    ["premiere-pro", "captions"],
  ] as const) {
    const grid = storeFieldwork("en-US", slug)?.grid;
    const row = grid?.rows.find((item) => item.id === id);
    expect(row?.values[grid?.apps.indexOf("FilmCraft") ?? -1]).toBe("missing");
  }
  // oracle-change: The installed SoundCraft cannot record.
  expect(
    storeFieldwork("en-US", "audition")?.grid?.rows.find(
      (row) => row.id === "recording",
    )?.values,
  ).toEqual(["verified", "verified", "missing"]);
});

it("uses the same feedback counts, links and takeaways when a product has a dedicated study", () => {
  const names = new Set<string>();
  for (const { slug } of alternatives) {
    for (const sample of storeFieldwork("en-US", slug)?.feedback ?? []) {
      const id = pilotIds[sample.name];
      if (!id) continue;
      const { sources, href, love, miss } = communitySample(id);
      // oracle-change: A guide with its own file words its own takeaways and shares only the counts.
      expect(sample).toMatchObject(
        guideData(slug) ? { sources } : { sources, href, love, miss },
      );
      names.add(sample.name);
    }
  }
  expect(names).toEqual(
    new Set([
      "Compositor",
      // oracle-change: The checked VS Code guide names both editors as the shared counts do.
      "VS Code",
      "VS Code (OSS)",
      "Zed",
      "Mermaid Live Editor",
      "PhotoCraft",
      "Excalidraw",
      // oracle-change: The checked Miro guide shows the shared count for Miro too.
      "Miro",
      // oracle-change: The checked Figma guide shows the shared counts for all three.
      "Figma",
      "FigCraft",
      "OpenPencil",
    ]),
  );
});

it("grades the installed edition even when a separate app offers more features", () => {
  const memos = storeFieldwork("en-US", "apple-notes")?.grid;
  const univer = storeFieldwork("en-US", "excel")?.grid;
  assert.isDefined(memos);
  assert.isDefined(univer);
  const local = memos.apps.indexOf("Memos");
  const sheets = univer.apps.indexOf("Univer Sheets");
  expect(memos.rows.find((row) => row.id === "no-server")?.values[local]).toBe(
    "verified",
  );
  for (const id of ["own-server", "same-notes-everywhere", "phone-apps"])
    expect(memos.rows.find((row) => row.id === id)?.values[local]).toBe(
      "missing",
    );
  for (const id of [
    "charts-that-follow-your-data",
    "print-sheet",
    "opens-and-saves-excel-files",
    "several-people-editing-at-once",
  ])
    expect(univer.rows.find((row) => row.id === id)?.values[sheets]).toBe(
      "missing",
    );
});

it("counts missing recording and backup features against each alternative", () => {
  // oracle-change: Five features disabled in the installed Immich now count as missing, putting Ente first.
  expect(countsFor("google-photos")).toMatchObject([
    { app: "Ente Photos", supported: 9, missing: 0 },
    { app: "Immich", supported: 5, missing: 7 },
  ]);
  // oracle-change: The installed openDAW lacks the website’s microphone and MIDI input.
  const live = storeFieldwork("en-US", "ableton-live")?.grid;
  expect(live?.apps).toEqual(["Ableton Live", "openDAW", "Helio"]);
  expect(live?.rows.find((row) => row.id === "microphone")?.values).toEqual([
    "verified",
    "missing",
    "missing",
  ]);
  expect(live?.rows.find((row) => row.id === "midi-keyboard")?.values).toEqual([
    "verified",
    "missing",
    "verified",
  ]);
});

// oracle-change: Site-wide totals changed with every page. These checks catch a missing page, product, picture or Markdown edition instead.
it("keeps every guide complete, with its products, pictures and Markdown edition", () => {
  expect(alternatives.map(({ slug }) => slug).sort()).toEqual(
    Object.keys(en.alternatives.trials).sort(),
  );
  const pages = buildAlternativesPages(undefined);
  for (const [slug, key, name] of [
    ["miro", "trial", "Miro"],
    ["todoist", "trial", "Todoist"],
    ["google-calendar", "add[0]", "Google Calendar"],
  ] as const) {
    const data = guideData(slug);
    const trial = key === "trial" ? data?.trial : data?.additionalTrials?.[0];
    const note = trial?.gradeNotes?.[name];
    if (!note) throw new Error(slug);
    for (const locale of DOCS_LOCALES) {
      const text =
        locale === "en-US"
          ? note
          : resolveUnit(
              loadGuideI18n(locale, "comparison", slug),
              `cmp:${slug}:${key}.gn[${name}]`,
              note,
            );
      if (!text) throw new Error(slug + " " + locale);
      const path = sitePathForLocale(
        "/apps/alternatives/" + slug + "/",
        locale,
      );
      expect(
        pages.find((p) => p.path === path)?.markdown?.split(text),
      ).toHaveLength(2);
    }
  }
  for (const guide of alternatives) {
    const { rows, grid } = guideScores(guide);
    const page = alternativesGuide(guide.slug);
    const listed = [...guide.apps, ...(page?.outside ?? [])];
    const absent = listed.filter(
      ({ id }) => !rows.some((row) => row.id === id),
    );
    // oracle-change: A guide can cover an app it hasn’t compared tool by tool, if it says so above the table. Agent-Native Design is graded in the Figma guide now, so it’s no longer an exception.
    const unchecked = (page?.outside ?? []).filter(
      ({ name }) => !grid.apps.includes(name),
    );
    // oracle-change: The Photoshop guide keeps its table introduction apart from the others, so this reads the text the page shows.
    for (const { name } of unchecked)
      expect(featureIntro(guide.slug)).toContain(name);
    // oracle-change: The four ungraded Skydive apps have feature evidence in the grid.
    const ungraded = (page?.outside ?? []).filter((app) => app.ungraded);
    expect(absent.map(({ id }) => id)).toEqual(ungraded.map(({ id }) => id));
    expect(rows).toHaveLength(
      grid.apps.length -
        1 -
        ungraded.filter((app) => grid.apps.includes(app.name)).length,
    );
    for (const row of grid.rows) {
      expect(row.values).toHaveLength(grid.apps.length);
      expect(row.sources).toHaveLength(grid.apps.length);
    }
    for (const locale of DOCS_LOCALES) {
      if (!page?.quickTake) continue;
      const edition = pages.find(
        ({ path }) => path === sitePathForLocale(guide.path, locale),
      );
      const heading = "## " + storeMessages[locale].grades.quickTake + "\n\n";
      const parts = edition?.markdown?.split(heading);
      expect(parts).toHaveLength(2);
      expect(parts?.[1]?.split("\n")[0]).toBeTruthy();
      // oracle-change: Each recommendation now has its own Markdown bullet.
      const choices = page.quickTake
        .split("\n")
        .map((choice) => "- " + choice)
        .join("\n");
      expect(parts?.[1]?.startsWith(choices)).toBe(locale === "en-US");
    }
    expect(pages.some(({ path }) => path === guide.path)).toBe(true);
    expect(
      missingPictures([page, originalGuide(guide.slug), guideData(guide.slug)]),
    ).toEqual([]);
  }
});

it("prints a guide's own grading notes in its Markdown edition", () => {
  const method = guideData("acrobat")?.method;
  assert.isDefined(method);
  const guide = alternatives.find(({ slug }) => slug === "acrobat");
  const page = buildAlternativesPages(undefined).find(
    ({ path }) => path === guide?.path,
  );
  expect(page?.markdown).toContain("## How we grade\n\n" + method);
});

it("keeps every review complete, with its pictures and Markdown edition", () => {
  const pages = buildReviewPages(guideScore, "https://www.agent-native.com");
  expect(pages.map(({ path }) => path)).toEqual([
    reviewsDirectory.path,
    ...reviews.map(({ path }) => path),
  ]);
  expect(missingPictures(reviews)).toEqual([]);
  for (const review of reviews) {
    // oracle-change: Individual reviews use The good and The bad. Comparisons keep Quick take.
    const page = pages.find(({ path }) => path === review.path);
    expect(page?.markdown).toContain("## Grades");
    expect(page?.markdown).not.toContain("## Quick take");
  }
  const zen = pages.find(({ path }) => path === "/apps/reviews/zen/");
  assert.isDefined(zen);
  expect(zen.markdown).not.toContain("Arc · Unverified");
  expect(zen.markdown.match(/Arc · Arc has shut down/g)).toHaveLength(2);
  expect(zen.markdown).toContain(
    "[Zen · Supported](https://github.com/zen-browser/desktop/releases/tag/1.28b)",
  );
  expect(zen.markdown).toContain(
    "[Zen · Supported](https://zen-browser.app/release-notes/)",
  );
});

it("lists every review on the directory page and its Markdown edition", () => {
  const pages = buildReviewPages(guideScore, "https://www.agent-native.com");
  const directory = pages.find((page) => page.path === reviewsDirectory.path);
  assert.isDefined(directory);
  expect(directory.title).toBe(reviewsDirectory.title);
  expect(directory.description).toBe(reviewsDirectory.description);
  expect(directory.markdown.startsWith("# " + reviewsDirectory.title)).toBe(
    true,
  );
  for (const review of reviews) {
    expect(directory.markdown).toContain(
      "https://www.agent-native.com" + review.path,
    );
  }
});

// oracle-change: One Mac test now times MarkText, Typora and Zettlr together.
it("grades MarkText, Typora and Zettlr from one Mac test on every page", () => {
  const guide = alternatives.find(({ slug }) => slug === "typora");
  assert.isDefined(guide);
  for (const review of [
    undefined,
    reviews.find(({ id }) => id === "zettlr"),
    reviews.find(({ id }) => id === "marktext"),
  ]) {
    const { rows, originalScores } = guideScores(guide, review);
    const score = (app: string) =>
      rows.find((row) => row.app === app)?.performance;
    // oracle-change: The PDF times now include the wait for the save window.
    expect(score("Zettlr")).toBeCloseTo(93.47, 2);
    expect(letterGrade(score("Zettlr") ?? 0)).toBe("A");
    expect(score("MarkText")).toBeCloseTo(29.21, 2);
    // oracle-change: Typora’s PDF time now includes its wait for the save window.
    expect(originalScores.performance).toBeCloseTo(45.16, 2);
  }
  const performance = (
    rows: ReturnType<typeof guideScores>["rows"],
    app: string,
  ) => rows.find((row) => row.app === app)?.performance ?? null;
  const docsGuide = alternatives.find(({ slug }) => slug === "google-docs");
  const gmailGuide = alternatives.find(({ slug }) => slug === "gmail");
  assert.isDefined(docsGuide);
  assert.isDefined(gmailGuide);
  // oracle-change: The Dec 31 five-app sitting grades the Google Docs page.
  expect(performance(guideScores(docsGuide).rows, "WordCraft")).toBeCloseTo(
    78.56,
    1,
  );
  // oracle-change: Thunderbird’s letter now comes from the ordinary-mailbox test on the Outlook page.
  expect(performance(guideScores(gmailGuide).rows, "Thunderbird")).toBeCloseTo(
    // oracle-change: Two more start rounds on the Outlook test make five, which moves these speed scores slightly.
    57.71,
    1,
  );
});

it("reviews an app from its guide's own feature list when the original has no comparison file", () => {
  const review = reviews.find(({ id }) => id === "compositor");
  // oracle-change: TinyPNG now has its own comparison file. Photoshop still has none.
  const guide = alternatives.find(({ slug }) => slug === "photoshop");
  assert.isDefined(review);
  assert.isDefined(guide);
  expect(guideData(guide.slug)).toBeUndefined();
  const { rows, grid } = guideScores(guide);
  const report = reviewReport(review);
  expect(report.grid.rows.map(({ id }) => id)).toEqual(
    grid.rows.map(({ id }) => id),
  );
  const listed = rows.find(({ id }) => id === review.id);
  assert.isDefined(listed);
  expect(guideScore(report.score).values[0]).toBe(guideScore(listed).values[0]);
});

// oracle-change: Compositor has timings, so the review without any gets its own check.
it("shows no timings on a review without performance text", () => {
  // oracle-change: Calendar now has measured times. Concat has no performance text.
  const review = reviews.find(({ id }) => id === "concat");
  assert.isDefined(review);
  expect(review.performance).toBeUndefined();
  expect(reviewReport(review).trials).toEqual([]);
});

// oracle-change: The checked Lucidchart guide no longer compares Graphviz Online.
it("shows the Graphviz Online sample only in the guide that compares it", () => {
  const sample = (slug: string) =>
    storeFieldwork("en-US", slug)?.feedback?.find(
      (item) => item.name === "Graphviz Online",
    );
  const graphviz = sample("omnigraffle");
  assert.isDefined(graphviz);
  expect(sample("lucidchart")).toBeUndefined();
  expect(storeFieldwork("en-US", "lucidchart")?.grid?.apps).not.toContain(
    "Graphviz Online",
  );
});
