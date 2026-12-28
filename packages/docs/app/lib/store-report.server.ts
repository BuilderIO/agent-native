import ranking from "../../scripts/store-evidence/ranking.json";
import {
  alternativesGuide,
  originalGuide,
  type PageOrders,
  reviews,
} from "../components/store-site/guides";
import {
  filmcraftNote,
  startScreens,
} from "../components/store-site/guides/capcut-performance";
import { sharedEntry } from "../components/store-site/guides/comparisons";
import { nativeFor } from "../components/store-site/guides/formats";
import { mailcraftTrial } from "../components/store-site/guides/outlook-performance";
import { seatingChartTrial } from "../components/store-site/guides/seating-chart-trial";
import type { AppGuide } from "../components/store-site/guides/types";
import { additionalFeatures } from "../components/store-site/store-additional-features-data";
import {
  alternatives,
  alternativesPath,
  type Comparison,
} from "../components/store-site/store-alternatives-data";
import {
  pilotIds,
  communitySample,
  benchmarkFeedback,
  isOwnApp,
  isRecounted,
  currentReports,
  reportsNeeded,
} from "../components/store-site/store-community-data";
import { storeApps } from "../components/store-site/store-content";
import { development } from "../components/store-site/store-development";
import {
  type Feedback,
  type Fieldwork,
  speedScores,
  type Trial,
  trialNames,
} from "../components/store-site/store-fieldwork";
import {
  fileGrade,
  guideScore,
} from "../components/store-site/store-file-results";
import { display, letterGrade } from "../components/store-site/store-grade";
import { featureReport } from "../components/store-site/store-photo-report-data";
import {
  comparesFiles,
  appValues,
  featureScore,
  type RankingRows,
} from "../components/store-site/store-scoring";
import { gradeReasons } from "./grade-reasons.server";
import { ownReports, storeFieldwork } from "./store-fieldwork.server";

// Products in the original four guides have a dedicated collection. The same
// products can also appear in fieldwork samples, with overlapping accounts.
function featureCounts() {
  return { supported: 0, partial: 0, missing: 0, unknown: 0 };
}
/** The guide's rows with a review's app added, so the original scores the same on both pages. */
export function reviewGrid(guide: Comparison, review: AppGuide) {
  if (review.table) return review.table;
  const grid = featureReport(guide.slug, review.id);
  const features: Partial<AppGuide["features"]> = review.features;
  if (!grid || !features) return grid;
  const column = grid.apps.length;
  return {
    apps: [...grid.apps, review.name],
    rows: grid.rows.map((row) => {
      const answer = features[row.id];
      if (!answer)
        throw new Error("Missing " + row.id + " answer for " + review.id);
      return {
        ...row,
        note: answer.note,
        values: [...row.values, answer.value],
        sources: [...row.sources, answer.source],
        tested: [...(row.tested ?? []), ...(answer.tested ? [column] : [])],
      };
    }),
  };
}

function readGuide(guide: Comparison, review?: AppGuide) {
  const { slug, name } = guide;
  // A review with its own table came out first, so it takes nothing from the guide.
  const shared = review?.table ? undefined : storeFieldwork("en-US", slug);
  const own = (review?.features || review?.table) && reviewGrid(guide, review);
  const fieldwork = own
    ? {
        ...shared,
        grid: own,
        feedback: [
          ...(review.reports ?? []).map(ownReports),
          ...(shared?.feedback ?? []),
        ],
      }
    : shared;
  const grid = fieldwork?.grid ?? featureReport(slug);
  if (!grid) throw new Error("Missing comparison grid: " + slug);
  const originalName =
    slug === "vs-code" ? "VS Code" : slug === "photoshop" ? "Photoshop" : name;
  const original = grid.apps.indexOf(originalName);
  if (original < 0) throw new Error("Missing original product: " + slug);
  const tracker = sharedEntry(additionalFeatures, slug);
  const features = grid.apps.map((app, index) =>
    featureScore(
      grid.rows,
      index,
      app === tracker?.app ? tracker.rows.map(({ status }) => status) : [],
    ),
  );
  const byApp = grid.apps.map((app, index) => ({
    app,
    ...featureCounts(),
    features: features.at(index) ?? null,
  }));
  for (const row of grid.rows) {
    for (const [index, status] of row.values.entries()) {
      if (index === original) continue;
      const bucket =
        status === "verified"
          ? "supported"
          : status === "mod"
            ? "partial"
            : status;
      const app = byApp.at(index);
      if (!app) throw new Error("Unexpected comparison column: " + slug);
      app[bucket]++;
    }
  }
  const products = grid.apps.map((product) => {
    const id = pilotIds[product];
    const sources = id
      ? communitySample(id).sources
      : (fieldwork?.feedback?.find(
          (item) => item.name === product || item.name === product + " Browser",
        )?.sources ??
        // An app can have checked reports without a feedback text of its own.
        currentReports({ name: product, sources: [] }).sources);
    return { product, sources };
  });
  return {
    byApp: byApp.filter((_, i) => i !== original),
    products,
    fieldwork,
    grid,
    original,
    originalFeatures: features.at(original) ?? null,
  };
}
/** The benchmark page’s tabs, by the original a guide is about. */
const groups = {
  creative: [
    "ableton-live",
    "after-effects",
    "audition",
    "autocad",
    "capcut",
    "figma",
    "final-cut-pro",
    "google-photos",
    "illustrator",
    "indesign",
    "lightroom",
    "midjourney",
    "photoshop",
    "pixelmator",
    "premiere-pro",
    "sibelius",
    "solidworks",
    "substance-3d-designer",
    "substance-3d-painter",
    "tinypng",
  ],
  office: [
    "acrobat",
    "apple-notes",
    "dropbox",
    "excel",
    "finder",
    "gmail",
    "google-calendar",
    "google-docs",
    "google-sheets",
    "loom",
    "granola",
    "notion",
    "onenote",
    "outlook",
    "pitch",
    "powerpoint",
    "superhuman",
    "todoist",
    "typora",
    "word",
  ],
  editors: ["claude-code", "conductor", "cursor", "vs-code", "warp"],
  data: [
    "amplitude",
    "arc",
    "chatgpt",
    "datagrip",
    "dbdiagram-io",
    "google-chrome",
    "lucidchart",
    "manus",
    "miro",
    "omnigraffle",
    "tableplus",
    "tldraw",
  ],
};

const openSource = new Set(Object.keys(ranking.openSource));

/**
 * The guides whose timings meet the standard on the method page, by slug. Every
 * app timed there gets a Performance grade, and the column comes with it.
 */
const speedGraded = new Set<string>(ranking.speedGrades);

/** Why a grade isn’t coming, for the apps where we know. */
const noFileTest = new Map<string, string>(Object.entries(ranking.noFileTest));

/** Apps whose posts on X all come from a day or two. */
const xDates = new Map([["Codex CLI", " from December 20 and 21, 2026"]]);
/** The source without which an app would have too few reports for a grade. */
const neededSources = new Map([
  ["ONLYOFFICE Spreadsheet Editor", "Lemmy"],
  ["SoundCraft", "YouTube"],
]);
/** Sources whose reports change an app’s letter. */
const decidingSources = new Map([
  ["darktable", { label: "Cameraderie", text: "Cameraderie" }],
  ["SolidCraft", { label: "YouTube", text: "six YouTube videos" }],
  ["Thunderbird", { label: "Talk Photography", text: "Talk Photography" }],
  ["WordCraft", { label: "X", text: "X" }],
]);

function feedbackSource(
  name: string,
  {
    total,
    score,
    singleSource,
    swayingSource,
  }: ReturnType<typeof benchmarkFeedback>,
  sources: Feedback["sources"],
) {
  if (score == null) return undefined;
  const dated = sources.find((source) => source.reviewYears);
  if (dated) {
    const count = dated.counts.reduce((a, b) => a + b, 0);
    return `${count} of these reports are ${dated.label} reviews from ${dated.reviewYears}.`;
  }
  if (singleSource)
    return `All ${singleSource.total} reports come from ${singleSource.label}.`;
  const reports = (items: Feedback["sources"]) =>
    items.flatMap(({ counts }) => counts).reduce((a, b) => a + b, 0);
  const needed = neededSources.get(name);
  const fromNeeded = reports(sources.filter(({ label }) => label === needed));
  if (fromNeeded > 0 && total - fromNeeded < reportsNeeded)
    return `${fromNeeded} of the ${total} reports come from ${needed}. Without them, there wouldn’t be enough for a grade.`;
  const onX = reports(sources.filter(({ label }) => label === "X"));
  if (onX > 0 && total - onX < reportsNeeded)
    return onX === 1
      ? `One of the ${total} reports is a post on X. Without it, there wouldn’t be enough for a grade.`
      : `${onX} of the ${total} reports are posts on X${xDates.get(name) ?? ""}. Without them, there wouldn’t be enough for a grade.`;
  const deciding = decidingSources.get(name);
  const [positive, mixed, negative] = [0, 1, 2].map((kind) =>
    sources
      .filter(({ label }) => label !== deciding?.label)
      .reduce((sum, { counts }) => sum + (counts[kind] ?? 0), 0),
  ) as [number, number, number];
  const rest = positive + mixed + negative;
  if (deciding && rest < total) {
    const without = (100 * (positive + mixed / 2)) / rest;
    return `Without the ${total - rest} reports from ${deciding.text}, ${name} would score ${without.toFixed(1)} (${letterGrade(without)}) from ${rest} reports.`;
  }
  if (!swayingSource) return undefined;
  const swaying = sources.filter(({ label }) => label === swayingSource);
  return reports(swaying) * 2 > reports(sources)
    ? `Most of these reports come from ${swayingSource}.`
    : `Without ${swayingSource}, this letter would differ by more than one grade.`;
}

// Recompute from the complete source test, including its other participants.
function sharedSpeed(slug: string, name: string, reviewId?: string) {
  if (slug === "pixelmator" && name === "PhotoCraft")
    return {
      source: "photoshop",
      replacesSourceNote: true,
      note: "We timed opening, PNG export and PSD saving against Compositor on an M4 Mac with a 604 MB layered PSD. PhotoCraft couldn’t open the larger file in the main Pixelmator Pro test. All three apps could open the smaller file on the M5.",
    };
  if (slug === "google-docs" && name === "GenOffice Docs")
    return { source: "word", note: "Google Docs wasn’t in this test." };
  if (slug === "excel" && name === "Univer Sheets")
    return {
      source: "google-sheets",
      note: "We timed pasting, filling and recalculating 25,000 rows against GridCraft in Chrome on Linux. We didn’t use Excel files. The timer could stop up to 0.35 seconds late, enough to change the grade.",
    };
  if (
    slug === "typora" &&
    name === "MarkText" &&
    reviewId !== "marktext" &&
    reviews.some(({ id }) => id === "marktext")
  )
    return {
      source: "marktext",
      href: "/apps/reviews/marktext/#performance",
      replacesSourceNote: true,
      note: "We timed cutting and saving a 1.8 MB book and exporting HTML and PDF against Zettlr on Linux. Typora wasn’t in this test.",
    };
  if (
    (slug === "omnigraffle" && name === "Graphviz Online") ||
    ((slug === "lucidchart" || slug === "miro") &&
      name === "Mermaid Live Editor")
  ) {
    const original =
      slug === "omnigraffle"
        ? "OmniGraffle"
        : slug === "lucidchart"
          ? "Lucidchart"
          : "Miro";
    return {
      source: "omnigraffle",
      replacesSourceNote: true,
      note: `The Linux results compare Graphviz Online with Mermaid Live Editor. ${original} wasn’t in this test.`,
    };
  }
  if (name === "StackEdit" && reviewId === "stackedit")
    return {
      source: "stackedit",
      href: "/apps/reviews/stackedit/#performance",
      note: "StackEdit’s speed grade compares it with Zettlr on a Mac. Typora wasn’t in this test.",
    };
  if (slug === "typora" && reviewId === "marktext") {
    if (name === "MarkText")
      return {
        source: "marktext",
        href: "/apps/reviews/marktext/#performance",
        replacesSourceNote: true,
        note: "MarkText’s speed grade compares it with Zettlr on Linux. Typora wasn't in this test.",
      };
    if (name === "Zettlr")
      return {
        source: "marktext",
        href: "/apps/reviews/marktext/#performance",
        replacesSourceNote: true,
        note: "We timed Zettlr against MarkText on Linux, three rounds each, using the Pandoc it comes with. Typora wasn't in this test.",
      };
    if (name === "Typora")
      return {
        source: "typora",
        replacesSourceNote: true,
        note: "December 26, 2026 · From a separate test against Zettlr. MarkText wasn't in that test, so don't compare the two letters.",
      };
  }
  if (slug === "cursor" && name === "VS Code (OSS)")
    return {
      source: "vs-code",
      note: "VS Code (OSS) has its speed grade from our December 24 test. It wasn’t in the test with Cursor.",
    };
  // Awaiting a job: paste was dropped from the test with Google Docs.
  if (slug === "google-docs" && name === "WordCraft")
    return {
      source: "word",
      note: "This speed letter comes from our test with Microsoft Word, alongside LibreOffice Writer and ONLYOFFICE. In our separate test against Google Docs, WordCraft earned an A.",
    };
  if (slug === "google-docs" && name === "LibreOffice Writer")
    return {
      source: "word",
      note: "LibreOffice Writer got its speed letter in our test with Microsoft Word. Google Docs wasn’t in that test.",
    };
  if (slug === "google-docs" && name === "ONLYOFFICE Document Editor")
    return {
      source: "word",
      note: "ONLYOFFICE Document Editor got its speed letter in our test with Microsoft Word. Google Docs wasn’t in that test.",
    };
  if (slug === "final-cut-pro" && name === "Shotcut")
    return {
      source: "capcut",
      note: `${name} got its speed letter in our test with CapCut. Final Cut Pro wasn’t in that test. The letter covers several jobs, and the export times on this page are a separate measurement.`,
    };
  if (
    slug === "premiere-pro" &&
    reviewId &&
    (name === "Kdenlive" || name === "Shotcut")
  )
    return {
      source: "capcut",
      note: `${name} got its speed letter in our test with CapCut. Premiere Pro wasn’t in that test.`,
    };
  if (slug === "premiere-pro" && reviewId && name === "FilmCraft")
    return {
      source: "capcut",
      note: `FilmCraft got its speed letter in our test with CapCut. Premiere Pro wasn’t in that test. ${filmcraftNote} ${startScreens}`,
      replacesSourceNote: true,
    };
  if (slug === "final-cut-pro" && name === "FilmCraft")
    return {
      source: "capcut",
      note: `FilmCraft got its speed letter in our test with CapCut. Final Cut Pro wasn’t in that test. ${filmcraftNote} That web edition stopped working twice with 4K files while we prepared another test. ${startScreens}`,
      replacesSourceNote: true,
    };
  if (
    slug === "capcut" &&
    reviewId === "concat" &&
    (name === "Concat" || name === "CapCut")
  )
    return {
      source: "capcut",
      note: "This letter comes from our CapCut comparison.",
    };
  if (slug === "lucidchart" && name === "drawDB")
    return {
      source: "dbdiagram-io",
      note: "drawDB got its speed letter in our test with ChartDB. Lucidchart wasn’t in that test.",
    };
  if (slug === "powerpoint" && name === "DeckCraft")
    return {
      source: "pitch",
      note: "This speed letter covers DeckCraft’s web edition, the one Agent-Native installs, against Pitch and Open Slide. In our separate test against PowerPoint, DeckCraft’s Mac app earned a B.",
    };
  if ((slug === "gmail" || slug === "superhuman") && name === "Thunderbird")
    return {
      source: "outlook",
      note: `Thunderbird got its speed letter in our test with MailCraft. ${slug === "gmail" ? "Gmail" : "Superhuman"} wasn’t in that test.`,
    };
  if (slug === "powerpoint" && name === "Open Slide")
    return {
      source: "pitch",
      note: "This speed letter comes from timing Open Slide against Pitch and DeckCraft, not PowerPoint.",
    };
  // GridCraft is awaiting a job: a filter was swapped out of its Sheets test.
  if (
    slug === "google-sheets" &&
    (name === "GridCraft" || name === "LibreOffice Calc")
  )
    return {
      source: "excel",
      note: `${name}’s speed grade comes from our test against Excel. ${name === "GridCraft" ? "In our separate test against Google Sheets, its web edition earned a C." : "Google Sheets wasn’t in that test."}`,
    };
  if (slug === "tableplus" && name === "DbGate")
    return {
      source: "datagrip",
      note: "DbGate’s speed letter comes from its test against DataGrip, not TablePlus.",
    };
}

function seatingChartSpeed(original?: string) {
  const names = seatingChartTrial.runs.map((run) => run.app);
  const result = speedScores(names, seatingChartTrial)[
    names.indexOf("Excalidraw")
  ];
  if (!result) throw new Error("Missing Excalidraw seating-chart grade");
  return {
    performance: result.score,
    ...(result.range && { performanceRange: result.range }),
    performanceHref: seatingChartTrial.source,
    performanceNote:
      "Excalidraw’s speed grade comes from our seating-chart test with tldraw. Both editors ran offline in our own test pages with 3,240 seats per chart. " +
      (original
        ? `${original} wasn’t in that test.`
        : "The tldraw comparison uses a board with 560 pictures."),
  };
}

function speedParticipants(fieldwork: Parameters<typeof trialNames>[0]) {
  return [
    ...new Set([
      ...trialNames(fieldwork),
      ...(fieldwork?.additionalTrials ?? []).flatMap((t) =>
        t.graded && t.fullGroup ? t.runs.map((r) => r.app) : [],
      ),
    ]),
  ];
}

function sourceSpeed(slug: string, name: string) {
  if (!speedGraded.has(slug)) return;
  // Gmail and Superhuman cite the Linux mailbox comparison, not the Mac trial.
  if (slug === "outlook" && name === "Thunderbird") {
    const apps = mailcraftTrial.runs.map((run) => run.app);
    return {
      result: speedScores(apps, mailcraftTrial)[apps.indexOf(name)],
      note: mailcraftTrial.gradeNotes?.[name],
    };
  }
  const source = storeFieldwork("en-US", slug);
  const names = speedParticipants(source);
  const result = speedScores(names, source?.trial, source?.additionalTrials)[
    names.indexOf(name)
  ];
  return { result, note: source?.trial?.gradeNotes?.[name] };
}

// Both editions use the same fieldwork snapshot for scores and observations.
// A review can add an app the guide leaves out.
export function guideScores(guide: Comparison, review?: AppGuide) {
  const reasons =
    gradeReasons[
      review ? "reviews/" + review.id : "alternatives/" + guide.slug
    ];
  const category =
    Object.entries(groups).find(([, slugs]) =>
      slugs.includes(guide.slug),
    )?.[0] ?? "other";
  const { byApp, products, fieldwork, grid, original, originalFeatures } =
    readGuide(guide, review);
  const trial = fieldwork?.trial;
  // Use the complete timed group even on a page comparing only some of it.
  const participants = trial?.fullGroup
    ? speedParticipants(fieldwork)
    : grid.apps;
  const originalTimed =
    trial?.timedAs?.[grid.apps[original] ?? ""] ?? grid.apps[original];
  const speeds =
    speedGraded.has(guide.slug) && !(review && trial?.pairedGradeNotice)
      ? speedScores(
          participants,
          trial,
          fieldwork?.additionalTrials,
          originalTimed,
        )
      : [];
  const hasRun = (test: Trial | undefined, app: string | undefined) =>
    Boolean(test?.runs.some((run) => run.app === app));
  // When the main test lacks the page's product, a separate test with both
  // grades the app, so the note beside the grade comes from that test too.
  const directTest = (app: string) =>
    app === originalTimed || hasRun(trial, originalTimed)
      ? undefined
      : fieldwork?.additionalTrials?.find(
          (test) =>
            test.graded &&
            !test.awaitingJob &&
            hasRun(test, originalTimed) &&
            hasRun(test, app),
        );
  const speed = (index: number) => {
    const name = grid.apps[index] ?? "";
    const timed = trial?.timedAs?.[name] ?? name;
    if (name === "Excalidraw" && ["miro", "lucidchart"].includes(guide.slug))
      return seatingChartSpeed(guide.name);
    const shared = sharedSpeed(guide.slug, name, review?.id);
    const from = shared && sourceSpeed(shared.source, name);
    const result = shared ? from?.result : speeds[participants.indexOf(timed)];
    const sourceNote = shared?.replacesSourceNote ? undefined : from?.note;
    const notes = (directTest(timed) ?? trial)?.gradeNotes;
    const note =
      result &&
      (shared?.note
        ? [shared.note, sourceNote].filter(Boolean).join(" ")
        : index === original && review && !participants.includes(review.name)
          ? (trial?.untimedReviewNote ?? trial?.gradeNotes?.[timed])
          : index === original && review && trial?.originalReviewNote
            ? [
                trial.originalReviewNote,
                trial.originalReviewExtra?.[review.id],
                trial.gradeNotes?.[timed],
              ]
                .filter(Boolean)
                .join(" ")
            : notes?.[timed]);
    return {
      ...(result &&
        shared?.note && {
          performanceHref:
            (shared as { href?: string }).href ??
            alternativesPath + shared.source + "/#performance",
        }),
      performance: result?.score ?? null,
      ...(result?.range && { performanceRange: result.range }),
      ...(note && { performanceNote: note }),
    };
  };
  const rows = byApp.flatMap((row) => {
    const index = products.findIndex((p) => p.product === row.app);
    const app = [
      ...guide.apps,
      ...(review?.features || review?.table ? [review] : []),
    ].find((a) => a.name === row.app || a.name === row.app + " Browser");
    const outside = alternativesGuide(guide.slug)?.outside?.find(
      ({ name }) => name === row.app,
    );
    const id = app?.id ?? outside?.id;
    if (!id || outside?.ungraded) return [];
    const sources = products[index]?.sources ?? [];
    const feedback = benchmarkFeedback(sources);
    return [
      {
        ...row,
        reasons: reasons?.[app?.name ?? row.app] ?? reasons?.[row.app],
        category,
        id,
        outside: Boolean(outside),
        slug: guide.slug,
        original: guide.name,
        ...speed(index),
        feedback: feedback.score,
        feedbackGap: feedback.gap,
        feedbackSource: feedbackSource(row.app, feedback, sources),
        feedbackCount: isOwnApp(row.app)
          ? undefined
          : feedback.total || (isRecounted(row.app) ? 0 : undefined),
        reports: feedback.total,
        whyMissing: {
          Compatibility: noFileTest.get(id),
        },
      },
    ];
  });
  const originalSources = products.at(original)?.sources ?? [];
  const feedback = benchmarkFeedback(originalSources);
  const originalScores = {
    name: guide.name,
    reasons: reasons?.[guide.name],
    features: originalFeatures,
    ...speed(original),
    feedback: feedback.score,
    feedbackGap: feedback.gap,
    feedbackSource: feedbackSource(guide.name, feedback, originalSources),
    feedbackCount: isOwnApp(guide.name)
      ? undefined
      : feedback.total || (isRecounted(guide.name) ? 0 : undefined),
    development: development(guide.name)?.score ?? null,
    compares: comparesFiles(guide.slug),
    compatibility: fileGrade(guide.slug, guide.name),
    native: nativeFor(guide.slug, guide.name),
    discontinued: originalGuide(guide.slug)?.discontinued,
  };
  if (review) return { rows, fieldwork, grid, original, originalScores };
  // These types are written out because RankingRows comes from this function.
  const copy = alternativesGuide(guide.slug);
  const order: string[] = copy?.keepAppOrder
    ? Object.keys(copy.apps)
    : scoreOrder(guide.slug, rows);
  const arranged: Fieldwork | undefined =
    fieldwork && inOrder(fieldwork, rows, order);
  const place = (id: string) => {
    const index = order.indexOf(id);
    return index < 0 ? undefined : index;
  };
  return {
    rows: arrange(rows, ({ id }) => place(id)),
    fieldwork: arranged,
    grid,
    original,
    originalScores,
    order,
  };
}

/**
 * Turn this on when the last tests are done. Apps without an Overall then go
 * after the graded ones. Until then they keep their place.
 */
const ungradedLast = false;

/** Sorts the items that have a place. The others stay exactly where they are. */
function arrange<T>(
  items: readonly T[],
  place: (item: T) => number | undefined,
) {
  const sorted = items
    .filter((item) => place(item) !== undefined)
    .sort((a, b) => (place(a) ?? 0) - (place(b) ?? 0));
  return items.map((item) =>
    place(item) === undefined ? item : (sorted.shift() ?? item),
  );
}

/** A page’s app ids, best Overall first. Equal scores keep the guide’s order. */
export function scoreOrder(
  slug: string,
  rows: RankingRows,
  last = ungradedLast,
): string[] {
  return arrange(Object.keys(alternativesGuide(slug)?.apps ?? {}), (id) => {
    const row = rows.find((item) => item.id === id);
    const overall = row ? appValues(guideScore(row)).overall : null;
    // The score readers see, so two that look the same count as equal.
    if (overall !== null) return -Number(display(overall));
    return last ? 1 : undefined;
  });
}

/** Puts the table columns and the feedback in the page’s order. */
function inOrder(
  fieldwork: Fieldwork,
  rows: { app: string; id: string }[],
  order: readonly string[],
): Fieldwork {
  const place = (name: string) => {
    const row = rows.find(
      ({ app }) => name === app || name === app + " Browser",
    );
    const index = row ? order.indexOf(row.id) : -1;
    return index < 0 ? undefined : index;
  };
  const { grid, feedback } = fieldwork;
  const columns = arrange([...(grid?.apps.keys() ?? [])], (i) =>
    place(grid?.apps[i] ?? ""),
  );
  const move = <T>(cells: T[]) =>
    cells.length === columns.length
      ? columns.flatMap((i) => cells.slice(i, i + 1))
      : cells;
  return {
    ...fieldwork,
    ...(grid && {
      grid: {
        apps: move(grid.apps),
        rows: grid.rows.map((row) => ({
          ...row,
          values: move(row.values),
          sources: move(row.sources),
          ...(row.reasons && { reasons: move(row.reasons) }),
          ...(row.tested && {
            tested: row.tested.map((i) => columns.indexOf(i)),
          }),
        })),
      },
    }),
    ...(feedback && {
      feedback: arrange(feedback, ({ name }) => place(name)),
    }),
  };
}

let orders: PageOrders | undefined;
/** The pages where the scores change the guide’s own order. */
export function pageOrders() {
  orders ??= Object.fromEntries(
    alternatives.flatMap((guide) => {
      const { order = [] } = guideScores(guide);
      const own = Object.keys(alternativesGuide(guide.slug)?.apps ?? {});
      return order.join() === own.join() ? [] : [[guide.slug, order]];
    }),
  );
  return orders;
}

export function localizedSpeed<
  T extends {
    performance: number | null;
    performanceNote?: string;
    performanceHref?: string;
  },
>(row: T, paired = false, translatedNote?: string) {
  const hidden = () => ({
    ...withoutSpeed(row),
    overallPerformance: row.performance,
  });
  if (paired) return hidden();
  if (!row.performanceNote) return row;
  if (!translatedNote || translatedNote === row.performanceNote)
    return hidden();
  return { ...row, performanceNote: translatedNote };
}

export function withoutSpeed<
  T extends {
    performance: number | null;
    performanceHref?: unknown;
    performanceNote?: unknown;
    performanceRange?: unknown;
  },
>(row: T) {
  const {
    performanceHref: _href,
    performanceNote: _note,
    performanceRange: _range,
    ...rest
  } = row;
  return { ...rest, performance: null };
}

/**
 * Choices about the ranking, by app id. "comparedWith" is the original an app
 * is ranked against when we compare it with several: the one whose main job is
 * closest to what the app’s makers say it is, picked by someone who hadn’t seen
 * any scores.
 */
const comparedWith = new Map<string, string>(
  Object.entries(ranking.comparedWith),
);

/**
 * Every open source app we compare, once. An app on several pages is ranked
 * against its fixed original. Without one, that’s the original its review is
 * about, or the first guide that lists it.
 */
/** Each review's category and the overall score its own page shows. */
export function reviewScores() {
  return Object.fromEntries(
    reviews.map((review) => {
      const guide = alternatives.find(({ slug }) => slug === review.original);
      if (!guide) throw new Error("Missing comparison: " + review.original);
      const row = guideScores(guide, review).rows.find(
        ({ id }) => id === review.id,
      );
      if (!row) throw new Error("Missing score for " + review.id);
      return [
        review.id,
        { category: row.category, score: guideScore(row).score },
      ];
    }),
  );
}
export type ReviewScores = ReturnType<typeof reviewScores>;

export function benchmarkRows() {
  const reviewed = reviews.flatMap((review) => {
    const guide = alternatives.find(({ slug }) => slug === review.original);
    if (!guide) throw new Error("Missing comparison: " + review.original);
    return guideScores(guide, review).rows.filter(({ id }) => id === review.id);
  });
  const rows = new Map<string, (typeof reviewed)[number]>();
  for (const row of [
    ...reviewed,
    ...alternatives.flatMap((guide) => guideScores(guide).rows),
  ])
    // Keep the review’s own explanations when it already uses the chosen original.
    if (
      !rows.has(row.id) ||
      (comparedWith.get(row.id) === row.slug &&
        rows.get(row.id)?.slug !== row.slug)
    )
      rows.set(row.id, row);
  return [...rows.values()].flatMap((row) => {
    const listed = storeApps.find((app) => app.id === row.id);
    if (listed ? !listed.source : !openSource.has(row.id)) return [];
    if (ranking.notRanked.some(({ id }) => id === row.id)) return [];
    if (row.slug === "tldraw" && row.id === "excalidraw")
      return [{ ...withoutSpeed(row), ...seatingChartSpeed() }];
    return [row];
  });
}
