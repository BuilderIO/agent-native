import { assert, expect, it } from "vitest";

import { guideData } from "../components/store-site/guides/comparisons";
import {
  communitySample,
  pilotIds,
} from "../components/store-site/store-community-data";
import { matchedTasks } from "../components/store-site/store-fieldwork";
import { storeFieldwork } from "./store-fieldwork.server";
import { storeReport } from "./store-report.server";

const { overall, categories, comparisons } = storeReport();

it("counts each alternative separately and locates the original on either side of a grid", () => {
  // Figma is in the second column. Its nine supported rows give two sets
  // of nine checks, even when both alternatives support the same task.
  expect(comparisons.find((item) => item.slug === "figma")).toMatchObject({
    alternatives: ["FigCraft", "OpenPencil"],
    // oracle-change: Neither Store editor has live sessions. Only OpenPencil has partial library support.
    supported: 10,
    partial: 4,
    missing: 4,
    unknown: 0,
  });
  expect(
    storeFieldwork("en-US", "autocad")?.grid?.rows.find(
      (row) => row.id === "dwg-editing",
    )?.values,
  ).toEqual(["verified", "missing"]);
  // oracle-change: The Store LightCraft picker excludes catalogs. EffectCraft can import a subset of After Effects projects.
  expect(
    storeFieldwork("en-US", "lightroom")?.grid?.rows.find(
      (row) => row.id === "classic-catalog-migration",
    )?.values,
  ).toEqual(["verified", "missing"]);
  expect(
    storeFieldwork("en-US", "after-effects")?.grid?.rows.find(
      (row) => row.id === "open-aep-projects",
    )?.values,
  ).toEqual(["verified", "missing", "partial"]);
  // oracle-change: Studio stopped at browser setup on both attempts, so MP4 rendering remains unverified.
  expect(
    storeFieldwork("en-US", "after-effects")?.grid?.rows.find(
      (row) => row.id === "mp4-rendering",
    )?.values,
  ).toEqual(["verified", "unknown", "verified"]);
  // Miro is in the first column. Excalidraw's layout mod is partial.
  expect(comparisons.find((item) => item.slug === "miro")).toMatchObject({
    alternatives: ["Excalidraw", "Mermaid Live Editor"],
    supported: 7,
    partial: 3,
    missing: 4,
    unknown: 0,
  });
});

it("covers every guide once, including unverified cells and the four pilot matrices", () => {
  expect(new Set(comparisons.map((row) => row.slug)).size).toBe(56);
  expect(overall.guides).toBe(comparisons.length);
  for (const field of ["supported", "partial", "missing", "unknown"] as const) {
    expect(categories.reduce((n, row) => n + row[field], 0)).toBe(
      overall[field],
    );
    expect(comparisons.reduce((n, row) => n + row[field], 0)).toBe(
      overall[field],
    );
  }
  for (const [slug, id] of [
    ["lucidchart", "live-coediting"],
    ["dbdiagram-io", "live-editing"],
    ["dbdiagram-io", "version-history"],
  ] as const) {
    const grid = storeFieldwork("en-US", slug)?.grid;
    const drawDB = grid?.apps.indexOf("drawDB") ?? -1;
    expect(drawDB).toBeGreaterThanOrEqual(0);
    expect(grid?.rows.find((row) => row.id === id)?.values[drawDB]).toBe(
      "missing",
    );
  }
  expect(overall).toMatchObject({
    // oracle-change: Of seven unresolved editor cells, one has plugin support and six features are missing.
    // oracle-change: Store Memos can copy text, but the ZIP download is blocked.
    // oracle-change: AppFlowy exports an individual document as Markdown without a mod.
    // oracle-change: Five Immich features require external access or machine learning. Store StackEdit lacks shared editing in the Notion comparison.
    // oracle-change: Free Excalidraw shares a snapshot but has no viewer role in live rooms.
    // oracle-change: Store openDAW blocks both microphone and hardware MIDI input.
    // oracle-change: The four Figma library and collaboration checks reflect the Store builds.
    // oracle-change: Store TextureCraft cannot edit exposed MaterialCraft controls.
    // oracle-change: The standalone HyperFrames CLI render does not verify Store Studio export.
    // oracle-change: Compositor imports Curves but drops adjustment layers on PSD export.
    // oracle-change: Agent-Native Mail shows and searches one account at a time. Its open tracking and Calendar’s co-hosts are unconfirmed.
    supported: 327,
    // oracle-change: CADCraft rejects DWG. FilmCraft includes the H.264 fix but lacks speech recognition in three guides. Store SoundCraft lacks microphone input.
    // oracle-change: Store NoteCraft’s file picker cannot select a OneNote section for import.
    // oracle-change: Store drawDB lacks live coediting. Only Lucidchart includes it in the original checklist.
    // oracle-change: PdfCraft’s redaction can delete a photo behind the marked words.
    partial: 59,
    // oracle-change: Importing existing audio and MIDI files does not enable either input.
    // oracle-change: Linked material controls require the desktop MaterialCraft CLI.
    // oracle-change: Agent-Native Mail has no combined inbox.
    missing: 91,
    // oracle-change: MP4 delivery from the Store edition of HyperFrames remains unverified.
    // oracle-change: Mail’s open tracking and Calendar’s co-hosts are unconfirmed.
    unknown: 3,
  });
});

it("counts each product sample once, while keeping issue-only feedback out of the two-sided summary", () => {
  // oracle-change: Eight new Sibelius desktop reports count here. The iPad sample stays separate.
  // FilmCraft appears in three guides. MailCraft has only issue reports,
  // and the other communications alternatives have no qualifying sample.
  // oracle-change: After Effects adds 173 reports, including troubleshooting accounts in totals only.
  // oracle-change: 1054 more Mac reviews describe Final Cut Pro editing workflows.
  // oracle-change: Ableton Live adds 74 verified desktop experiences across three sources.
  // oracle-change: 24 more Sibelius desktop accounts cover notation and arranging.
  // oracle-change: Add 12 Audition reports, one openDAW report and two Helio reports.
  // oracle-change: Seven Audition and five After Effects reviews add 12 media reports.
  expect(
    categories.find((row) => row.name === "Audio and video"),
  ).toMatchObject({ products: 15, reports: 1947 });
  expect(categories.find((row) => row.name === "Communication")).toMatchObject({
    // oracle-change: Gmail adds 240 firsthand reports from four sources.
    // oracle-change: Loom adds 79 firsthand reports to Communication.
    // oracle-change: 543 Outlook for Mac reviews add firsthand mail and calendar experiences.
    // oracle-change: 369 more Outlook for Mac accounts describe specific mail and calendar tasks.
    // oracle-change: 797 additional Outlook for Mac reports cover mail and calendar tasks.
    reports: 2223,
    alternativeFeedback: { products: 0, positive: 0, mixed: 0, negative: 0 },
  });
  expect(overall).toMatchObject({
    products: 113,
    // oracle-change: The Gmail expansion excludes 22 unverified search snippets.
    // oracle-change: Notion adds 206 reports and Dropbox adds 106 user reports, excluding 2 editorial tests.
    // oracle-change: Acrobat adds 224 Hacker News reports (47 positive, 75 mixed, 102 negative) after dropping 9 weak candidates from the 233-report batch.
    // oracle-change: Ghostty adds 191 reports and Warp adds 118. The 22 exclusions include an account-signup objection with no reported use.
    // oracle-change: Five independent AppFlowy reports add one positive, two mixed and two negative experiences.
    // oracle-change: 36 Hacker News comments, 41 G2 reviews and two blog posts add 28 positive, 44 mixed and seven negative Loom reports.
    // oracle-change: 59 Hacker News comments, 13 KVR posts and two personal accounts add 28 positive, 25 mixed and 21 negative Live reports.
    // oracle-change: The After Effects audit adds 9 positive, 65 mixed and 99 negative reports.
    // oracle-change: Ten TinyPNG and eleven Squoosh reports add 15 positive, four mixed and two negative experiences.
    // oracle-change: The researcher's Graphviz Online experience counts once across two guides.
    // oracle-change: The 27 Mac OmniGraffle reports add 11 positive, six mixed and ten negative experiences.
    // oracle-change: 152 Immich accounts add 85 positive, 58 mixed and 9 negative reports. The support set is separate.
    // oracle-change: 90 additional Google Photos reports include 34 positive, 17 mixed and 39 negative experiences.
    // oracle-change: 37 Mac App Store and five Hacker News reports add eight positive, 22 mixed and 12 negative experiences with Pixelmator Pro.
    // oracle-change: 206 additional Lightroom desktop accounts include 36 positive, 59 mixed and 111 negative experiences.
    // oracle-change: The new Final Cut Pro reviews include 183 positive, 191 mixed and 680 negative experiences.
    // oracle-change: OneNote and Outlook for Mac add 304 positive, 263 mixed and 1425 negative reviews.
    // oracle-change: Outlook and Super Productivity add 33 positive, 17 mixed and 351 negative reports.
    // oracle-change: 797 Outlook reports and six Memos reports add 54 positive, 28 mixed and 721 negative experiences.
    // oracle-change: Conductor, T3 Code and Sibelius add 19 positive, 25 mixed and 7 negative reports.
    // oracle-change: The music samples add six positive, seven mixed and two negative reports.
    // oracle-change: 66 Mac App Store reviews of OmniGraffle add 23 positive, 15 mixed and 28 negative reports.
    // oracle-change: Twelve more Painter accounts add three positive, two mixed and seven negative reports.
    // oracle-change: 18 SolidWorks and 12 Painter reports add 12 positive, six mixed and 12 negative accounts.
    // oracle-change: 19 Amplitude, three StackEdit and one drawDB report add 14 positive, eight mixed and one negative experience.
    // oracle-change: The full Adobe and Pitch reviews bring the 21 additions to three positive and 18 mixed reports.
    // oracle-change: 15 AutoCAD, 28 SolidWorks and four OmniGraffle reports add eight positive, 32 mixed and seven negative experiences.
    reports: 11344,
    positive: 3085,
    mixed: 2254,
    negative: 6005,
  });
  for (const row of [overall, ...categories])
    expect(row.positive + row.mixed + row.negative).toBe(row.reports);
});

// oracle-change: The new TablePlus grid timings replace the CSV baseline in this guide only.
it("scores only the two matched desktop queries for TablePlus", () => {
  const trial = storeFieldwork("en-US", "tableplus")?.trial;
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
  const data = storeFieldwork("en-US", "datagrip");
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
  ).toEqual(["verified", "verified"]);
  // oracle-change: The checked guide scores the full app and says what the Store edition leaves out.
  expect(guideData("manus")?.gridIntro).toContain(
    "with schedules and chat apps turned off",
  );
  expect(
    storeFieldwork("en-US", "capcut")?.grid?.rows.find(
      (r) => r.id === "h264-mp4-export",
    )?.values,
  ).toEqual(["verified", "verified"]);
  for (const [slug, id] of [
    ["capcut", "automatic-captions"],
    ["final-cut-pro", "automatic-captions"],
    ["premiere-pro", "speech-transcription"],
    ["audition", "recording-retakes"],
  ] as const) {
    const row = storeFieldwork("en-US", slug)?.grid?.rows.find(
      (item) => item.id === id,
    );
    expect(row?.values.at(-1)).toBe("missing");
  }
});

it("uses the same feedback counts, links and takeaways when a product has a dedicated study", () => {
  const names = new Set<string>();
  for (const { slug } of comparisons) {
    for (const sample of storeFieldwork("en-US", slug)?.feedback ?? []) {
      const id = pilotIds[sample.name];
      if (!id) continue;
      const { sources, href, love, miss } = communitySample(id);
      expect(sample).toMatchObject({
        sources,
        href,
        love,
        miss,
      });
      names.add(sample.name);
    }
  }
  expect(names).toEqual(
    new Set([
      "Compositor",
      "Zed",
      "Mermaid Live Editor",
      "PhotoCraft",
      "Excalidraw",
    ]),
  );
});

it("identifies eligible audio and video products and separates chart reports from the broader collection", () => {
  const audio = categories.find((c) => c.name === "Audio and video");
  // oracle-change: Audacity and MuseScore join FilmCraft with sufficient firsthand feedback.
  // oracle-change: Eight Sibelius reports and one Audition report count on the original side.
  // oracle-change: The Ableton Live sample grows from 19 to 93 reports.
  // oracle-change: 195 After Effects accounts replace the 22 original rows.
  // oracle-change: Final Cut Pro adds 1054 verified reviews across Mac storefronts.
  // oracle-change: The Sibelius sample adds 24 desktop reports and keeps iPad reviews separate.
  // oracle-change: The three music samples add 15 accounts outside issue trackers.
  // oracle-change: The 12 Capterra reviews increase only the original product totals.
  expect(audio?.reports).toBe(1947);
  expect(audio?.alternativeFeedback).toMatchObject({
    products: 3,
    soleProduct: "",
    positive: 48,
    mixed: 36,
    negative: 50,
  });
  for (const row of [...categories, overall]) {
    for (const side of [row.originalFeedback, row.alternativeFeedback]) {
      expect(Boolean(side.soleProduct)).toBe(side.products === 1);
    }
  }
});

it("requires one alternative to cover the whole checklist and separates uncertain results", () => {
  const { outcomes } = storeReport();
  // oracle-change: The Todoist comparison now has a confirmed team assignment gap.
  // oracle-change: Local Immich lacks remote backup, remote sharing and machine learning.
  expect(comparisons.find((row) => row.slug === "google-photos")).toMatchObject(
    {
      outcome: "compromise",
      supported: 1,
      missing: 5,
    },
  );
  // oracle-change: Neither Store alternative covers Live’s microphone recording.
  expect(comparisons.find((row) => row.slug === "ableton-live")?.outcome).toBe(
    "compromise",
  );
  const live = storeFieldwork("en-US", "ableton-live")?.grid;
  expect(live?.apps).toEqual(["Ableton Live", "openDAW", "Helio"]);
  expect(
    live?.rows.find((row) => row.id === "microphone-recording")?.values,
  ).toEqual(["verified", "missing", "missing"]);
  expect(
    live?.rows.find((row) => row.id === "midi-performance-capture")?.values,
  ).toEqual(["verified", "missing", "verified"]);
  // oracle-change: Agent-Native Mail lacks a combined inbox, and co-hosts in Agent-Native Calendar are unconfirmed.
  expect(outcomes).toEqual({ covered: 13, compromise: 42, unclear: 1 });
  expect(
    comparisons
      .filter((c) => c.outcome === "unclear")
      .map((c) => c.slug)
      .sort(),
    // oracle-change: Co-hosts in Agent-Native Calendar are unconfirmed.
  ).toEqual(["google-calendar"]);
  expect(comparisons.find((row) => row.slug === "todoist")?.outcome).toBe(
    "compromise",
  );
  expect(comparisons.flatMap((c) => c.byApp)).toHaveLength(73);
  for (const row of comparisons) {
    expect(row.byApp.map((item) => item.app)).toEqual(row.alternatives);
    for (const key of ["supported", "partial", "missing", "unknown"] as const)
      expect(row.byApp.reduce((sum, item) => sum + item[key], 0)).toBe(
        row[key],
      );
  }
});

it("uses the same Graphviz Online sample for both diagram guides", () => {
  const sample = (slug: string) =>
    storeFieldwork("en-US", slug)?.feedback?.find(
      (item) => item.name === "Graphviz Online",
    );
  const graphviz = sample("omnigraffle");
  assert.isDefined(graphviz);
  expect(sample("lucidchart")).toEqual(graphviz);
});

it("splits the eligible feedback by forum without counting recurring products twice", () => {
  // oracle-change: The Sibelius desktop sample now qualifies alongside MuseScore.
  // oracle-change: TinyPNG now has 27 independent reports and qualifies alongside Squoosh.
  // oracle-change: Super Productivity now has 35 independent reports alongside Todoist.
  expect(storeReport().pairedGuides).toBe(33);
  expect(overall.forums).toEqual([
    {
      label: "Hacker News",
      // oracle-change: 123 of the additional Gmail reports came from Hacker News, including 47 positive reports.
      // oracle-change: 286 additional Hacker News reports are original-side Notion and Dropbox reports, including 104 positive.
      // oracle-change: The expanded 243-report Acrobat sample now clears the split threshold, so the full sample counts on the Hacker News original side, including 54 positive.
      // oracle-change: 96 additional Warp Hacker News reports count on the original side, including 35 positive.
      // oracle-change: Of the 36 new Loom comments on Hacker News, 23 are positive.
      // oracle-change: Ableton Live now qualifies, so all 78 Hacker News comments count, including 36 positive.
      // oracle-change: With 166 troubleshooting accounts, After Effects leaves the scored split, including its original three Hacker News comments (one positive).
      // oracle-change: All 22 TinyPNG comments now count, including 13 positive.
      // oracle-change: Of 24 new Mac OmniGraffle reports from Hacker News, ten are positive.
      // oracle-change: 31 of the 79 additional Google Photos reports on Hacker News were positive.
      // oracle-change: Four of five additional Pixelmator Pro accounts on Hacker News were positive.
      // oracle-change: Three of five new Hacker News reports about Lightroom were positive.
      // oracle-change: Two Conductor reports on Hacker News include one positive.
      // oracle-change: Eleven of the 18 new SolidWorks reports on Hacker News were positive.
      // oracle-change: Pitch now qualifies, adding its two existing Hacker News reports, one positive.
      original: { positive: 1324, total: 3126 },
      // oracle-change: One new StackEdit report counts once across the Notion and Typora guides.
      // oracle-change: 156 additional Ghostty Hacker News reports count on the alternative side, including 61 positive.
      // oracle-change: Seven new Squoosh comments include six positive.
      // oracle-change: 110 new Immich accounts on Hacker News include 65 positive.
      // oracle-change: Super Productivity brings three existing Hacker News reports into the split, including two positive.
      // oracle-change: Ten T3 Code reports on Hacker News include six positive.
      // oracle-change: The StackEdit nested list report adds one positive comment across two guides.
      alternative: { positive: 678, total: 1328 },
    },
    {
      label: "Reddit",
      original: { positive: 71, total: 175 },
      alternative: { positive: 109, total: 300 },
    },
  ]);
});
