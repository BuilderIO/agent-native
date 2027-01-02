import ranking from "../../scripts/store-evidence/ranking.json";
import {
  alternativesGuide,
  originalGuide,
  type PageOrders,
  reviews,
} from "../components/store-site/guides";
import { startScreens } from "../components/store-site/guides/capcut-performance";
import { sharedEntry } from "../components/store-site/guides/comparisons";
import { nativeFor } from "../components/store-site/guides/formats";
import {
  compositorPhotocraftTrial,
  pixelmatorTrial,
} from "../components/store-site/guides/pixelmator-performance";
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
  gradingTests,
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
  retimingFor,
  type OriginalScores,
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

/** PhotoCraft’s speed score on the Pixelmator page before December 31, 2026. */
const photocraftBefore = 31.56637475298;

// PhotoCraft takes the lower of its score in the December 31 test with
// Compositor and that test linked to the Pixelmator Pro one. When Compositor’s
// time moved too far to link them, the new test can lower the earlier letter but
// not raise it. A test with PhotoCraft beside Pixelmator Pro replaces all this.
function photocraftBesidePixelmator() {
  if (pixelmatorTrial.runs.some(({ app }) => app === "PhotoCraft")) return;
  const names = ["Pixelmator Pro", "Compositor", "PhotoCraft"];
  const newest = speedScores(
    ["Compositor", "PhotoCraft"],
    compositorPhotocraftTrial,
  )[1];
  if (!newest) return;
  let linked: number | undefined;
  try {
    linked = speedScores(names, pixelmatorTrial, [
      { ...compositorPhotocraftTrial, apart: false, linkThrough: "Compositor" },
    ])[2]?.score;
  } catch (error) {
    // Any other failure is a mistake in the data, not a refused link.
    if (!(error instanceof Error) || !error.message.includes("moved too far"))
      throw error;
  }
  return {
    held: Math.min(newest.score, linked ?? photocraftBefore),
    replacesSourceNote: true,
    note:
      linked === undefined
        ? "This is the speed letter PhotoCraft had before the December 31 test, not a new result. It comes from a December 30 test of PhotoCraft’s web edition against Compositor with a 604 MB file. On December 31, PhotoCraft 0.24.6 got a C against Compositor alone with the larger file. That C can’t go on this page’s scale, because Compositor’s opening and PNG times moved more than 15% from the Pixelmator Pro test. The new test can lower this letter but not raise it. Pixelmator Pro wasn’t in either PhotoCraft test."
        : "PhotoCraft gets the lower of two results with Compositor: on their own, and linked to the Pixelmator Pro test.",
  };
}

// Recompute from the complete source test, including its other participants.
function sharedSpeed(slug: string, name: string, reviewId?: string) {
  if (slug === "pixelmator" && name === "PhotoCraft") {
    const held = photocraftBesidePixelmator();
    if (held) return held;
  }
  if (slug === "excel" && name === "Univer Sheets")
    return {
      source: "google-sheets",
      note: "Univer Sheets got its speed letter in our test with GridCraft on a Mac. Excel wasn’t in that test.",
    };
  if (
    (slug === "lucidchart" || slug === "miro") &&
    name === "Mermaid Live Editor"
  ) {
    const original = slug === "lucidchart" ? "Lucidchart" : "Miro";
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
  if (
    slug === "premiere-pro" &&
    reviewId &&
    (name === "Kdenlive" || name === "Shotcut")
  )
    return {
      source: "capcut",
      note: `${name} got its speed letter in our test with CapCut. Premiere Pro wasn’t in that test.`,
    };
  if (slug === "premiere-pro" && name === "FilmCraft")
    return {
      source: "capcut",
      note: `FilmCraft got its speed letter in our test with CapCut. Premiere Pro wasn’t in that test. ${startScreens}`,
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
  if ((slug === "gmail" || slug === "superhuman") && name === "Thunderbird")
    return {
      source: "outlook",
      replacesSourceNote: true,
      note: `Thunderbird got its speed letter in our Mac test with Outlook and MailCraft, using an inbox of about 6,000 messages. ${slug === "gmail" ? "Gmail" : "Superhuman"} wasn’t in that test.`,
    };
  if (slug === "google-sheets" && name === "GridCraft")
    return {
      source: "excel",
      replacesSourceNote: true,
      note: "GridCraft’s speed grade compares it with Excel, not Google Sheets. It covers opening, pasting and saving in GridCraft’s web edition, and leaves out recalculating, filtering, sorting and PivotTables. The GridCraft times below are from a different test and don’t change that grade.",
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
  const source = storeFieldwork("en-US", slug);
  const names = speedParticipants(source);
  const index = names.indexOf(name);
  const result = speedScores(names, source?.trial, source?.additionalTrials)[
    index
  ];
  const test = gradingTests(names, source?.trial, source?.additionalTrials)[
    index
  ];
  return { result, test, note: source?.trial?.gradeNotes?.[name] };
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
  const tests = speeds.length
    ? gradingTests(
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
            test.graded && hasRun(test, originalTimed) && hasRun(test, app),
        );
  const speed = (
    index: number,
  ): Pick<
    OriginalScores,
    "performance" | "performanceRange" | "performanceNote" | "retiming"
  > & { performanceHref?: string } => {
    const name = grid.apps[index] ?? "";
    // The comparison can time a different edition from the one Get installs.
    const reviewedEdition =
      review?.name === name &&
      trial?.timedAs?.[name] &&
      fieldwork?.additionalTrials?.some(
        (test) => test.graded && test.apart && hasRun(test, name),
      );
    const timed = reviewedEdition ? name : (trial?.timedAs?.[name] ?? name);
    if (name === "Excalidraw" && guide.slug === "lucidchart")
      return seatingChartSpeed(guide.name);
    const shared = sharedSpeed(guide.slug, name, review?.id);
    const held = shared && "held" in shared ? shared.held : undefined;
    const source = shared && "source" in shared ? shared.source : undefined;
    const from = source ? sourceSpeed(source, name) : undefined;
    const result =
      held !== undefined
        ? { score: held, range: undefined }
        : shared
          ? from?.result
          : speeds[participants.indexOf(timed)];
    const sourceNote = shared?.replacesSourceNote ? undefined : from?.note;
    const notes = (directTest(timed) ?? trial)?.gradeNotes;
    const note =
      result &&
      (shared?.note
        ? [shared.note, sourceNote].filter(Boolean).join(" ")
        : index === original &&
            review &&
            !participants.includes(trial?.timedAs?.[review.name] ?? review.name)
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
    const retiming =
      result &&
      retimingFor(
        shared ? from?.test : tests[participants.indexOf(timed)],
        shared ? name : timed,
      );
    return {
      ...(retiming && { retiming }),
      ...(result &&
        source &&
        shared?.note && {
          performanceHref:
            (shared as { href?: string }).href ??
            alternativesPath + source + "/#performance",
        }),
      performance: result?.score ?? null,
      ...(result?.range && { performanceRange: result.range }),
      ...(note && { performanceNote: note }),
    };
  };
  const originalSources = products.at(original)?.sources ?? [];
  const feedback = benchmarkFeedback(originalSources);
  const originalFeedback = { score: feedback.score, reports: feedback.total };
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
        originalFeedback,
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

/** A page’s app ids, best Overall first. Equal scores keep the guide’s tie order. */
export function scoreOrder(
  slug: string,
  rows: RankingRows,
  last = ungradedLast,
): string[] {
  const guide = alternativesGuide(slug);
  return arrange(guide?.tieOrder ?? Object.keys(guide?.apps ?? {}), (id) => {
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
    retiming?: unknown;
  },
>(row: T) {
  const {
    performanceHref: _href,
    performanceNote: _note,
    performanceRange: _range,
    retiming: _retiming,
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
