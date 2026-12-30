import enUS from "../../i18n/en-US";
import type { guideScores } from "../../lib/store-report.server";
import { isOwnApp } from "./store-community-data";
import type { benchmarkFeedback, FeedbackGap } from "./store-community-data";
import { development, type DevelopmentReasons } from "./store-development";
import {
  borderline,
  gradeStatusLabel,
  display,
  letterGrade,
  rangeText,
  roundOmitted,
  nativeGrade,
  type ScoreRange,
} from "./store-grade";
import {
  missingReason,
  type GradeReason,
  type GradeReasons,
} from "./store-grade-reasons";
import { countsTowardFeatures, type Status } from "./store-photo-report-data";

export type RankingRows = ReturnType<typeof guideScores>["rows"];
export const filesNeeded = 10;
export type FileResult = {
  passed: number;
  openingOnly?: boolean;
  rawOnly?: boolean;
  bookmarks?: boolean;
  importChecks?: boolean;
  separate?: boolean;
  format?: string;
  sampleLabel?: string;
  /** A separate check that opened other files than the apps beside it. */
  otherFiles?: boolean;
  total: number;
  label: string;
  /** What the count leaves out. Always shown with it. */
  detail?: string | undefined;
  /** What the files are. Shown under every table that has the grade. */
  note?: string | undefined;
  /** Shown in place of the count, when there was nothing to count. */
  instead?: string | undefined;
  insteadKey?: string | undefined;
};
type Reasons = Partial<Record<string, string | undefined>>;
export type RankedApp = RankingRows[number] & {
  overallPerformance?: number | null;
  compatibility?: FileResult | undefined;
};
export const benchmarkFields = [
  "Features",
  "Compatibility",
  "Performance",
  "Development",
  "User feedback",
];
/** One weight per field, adding up to 100. */
export type Weights = readonly number[];
export const defaults: Weights = [35, 15, 20, 10, 20];
export const notGraded = "Not yet graded";
export const discontinued = "No longer available";
type FeatureRow = {
  id?: string;
  values: readonly Status[];
  sources: readonly string[];
  tested?: readonly number[];
};
function share(statuses: readonly Status[]) {
  const points = statuses.reduce(
    (sum, status) =>
      sum +
      (status === "verified"
        ? 1
        : status === "missing" || status === "unknown"
          ? 0
          : 0.5),
    0,
  );
  return (points * 100) / statuses.length;
}
function cautiousShare(statuses: readonly Status[]) {
  const known = statuses.filter((status) => status !== "unknown");
  if (!known.length || (statuses.length - known.length) * 5 > statuses.length)
    return null;
  const worst = share(statuses);
  return letterGrade(share(known)) === letterGrade(worst) ? worst : null;
}
/**
 * The Features grade. A row we couldn’t check can’t raise it, and neither can
 * the extra features we checked for one app only. Source access is part of
 * Customization, so its row isn’t counted here as well.
 */
export function featureScore(
  rows: readonly FeatureRow[],
  index: number,
  extra: readonly Status[] = [],
) {
  const shared = rows
    .filter(countsTowardFeatures)
    .map(({ values, sources, tested }): Status => {
      const status = values.at(index) ?? "unknown";
      const backed = sources.at(index) || tested?.includes(index);
      return status === "verified" && !backed ? "unknown" : status;
    });
  const score = cautiousShare(shared);
  const longer = cautiousShare([...shared, ...extra]);
  return score === null || longer === null ? null : Math.min(score, longer);
}
export const doesNotApply = "Doesn’t apply";

/**
 * Whether readers have anything to bring along when they switch: files,
 * settings, bookmarks, extensions or projects. Shrinking a picture is the only
 * job here that starts from nothing. Anywhere else, a missing Compatibility
 * grade is one we haven’t tested.
 */
export const comparesFiles = (slug: string) => slug !== "tinypng";

/**
 * The one rule behind every Overall, on guides, reviews and the ranking. It’s a
 * weighted average of the grades an app has, and it needs a Features grade. A
 * missing grade shares its weight among the rest, and so does a file count
 * without a letter. `measured` says how much of the weight we’ve tested. A
 * category that doesn’t apply isn’t part of that.
 */
function overallGrade(
  values: readonly (number | null)[],
  weights: Weights,
  { compares, separate }: { compares: boolean; separate?: boolean },
) {
  const applies = (i: number) => i !== 1 || compares;
  const has = (i: number) =>
    applies(i) && !(separate && i === 1) && values[i] != null;
  // Some projects never get a Development grade, so a score doesn’t wait for it.
  const missing = benchmarkFields.filter(
    (field, i) => field !== "Development" && applies(i) && values[i] == null,
  );
  // Without its features graded, we can’t say what an app can do.
  const enough = values[0] != null;
  const used = benchmarkFields.map((_, i) =>
    enough && has(i) ? (weights[i] ?? 0) : 0,
  );
  const sum = used.reduce((a, b) => a + b, 0);
  const parts = benchmarkFields.map((_, i) =>
    sum ? ((values[i] ?? 0) * (used[i] ?? 0)) / sum : 0,
  );
  const share = (included: (i: number) => boolean) =>
    defaults.reduce((n, weight, i) => n + (included(i) ? weight : 0), 0);
  return {
    waiting: missing,
    counted: benchmarkFields.filter((_, i) => enough && has(i)),
    complete: missing.length === 0,
    /** How much of the grade we’ve tested, from 0 to 100. Moving a weight doesn’t change it. */
    measured: (share(has) * 100) / share(applies),
    parts,
    score: sum ? parts.reduce((a, b) => a + b, 0) : null,
  };
}

export function fitScore(row: RankedApp, weights: Weights) {
  const project = development(row.app);
  const compares = comparesFiles(row.slug);
  const compatibility = compares ? row.compatibility : undefined;
  const total = row.supported + row.partial + row.missing + row.unknown;
  const values = [
    row.features,
    compatibility &&
    (compatibility.total >= filesNeeded || compatibility.instead)
      ? (compatibility.passed * 100) / compatibility.total
      : null,
    row.performance,
    project?.score ?? null,
    row.feedback,
  ];
  const countedValues = values.slice();
  if (row.overallPerformance != null) countedValues[2] = row.overallPerformance;
  return {
    ...row,
    compatibility,
    values,
    ...overallGrade(countedValues, weights, {
      compares,
      separate: Boolean(compatibility?.separate),
    }),
    project,
    total,
    compares,
  };
}

const shownScore = ({ score }: { score: number | null }) =>
  score === null ? -1 : Number(display(score));

export const rankedFrom = 80;
export const testingNote = `We’ve tested less than ${rankedFrom}% of the grade for these apps, so they have a score but no rank yet.`;

export function rankApps(
  rows: readonly RankedApp[],
  weights: Weights = defaults,
) {
  const scored = rows
    .map((row) => fitScore(row, weights))
    .sort((a, b) => a.app.localeCompare(b.app, "en"));
  const ranked = scored
    .filter(({ counted }) => counted.length > 0)
    .map((row) => ({ ...row, testing: row.measured < rankedFrom }))
    .sort(
      (a, b) =>
        Number(a.testing) - Number(b.testing) ||
        shownScore(b) - shownScore(a) ||
        b.measured - a.measured ||
        (b.score ?? 0) - (a.score ?? 0),
    );
  const shown = ranked.map((row) => display(row.score));
  return {
    ranked: ranked.map((row, i) => ({
      ...row,
      rank:
        row.testing || row.score === null
          ? null
          : shown.indexOf(shown[i] ?? "") + 1,
    })),
    ungraded: scored
      .filter(({ counted }) => counted.length === 0)
      .map((row) => row.app),
  };
}

export type OriginalScores = {
  overallPerformance?: number | null;
  reasons?: GradeReasons | undefined;
  name?: string | undefined;
  feedbackGap?: FeedbackGap | undefined;
  feedbackSource?: string | undefined;
  feedbackCount?: number | undefined;
  features: number | null;
  performance: number | null;
  /** Set when the speed grade is borderline. */
  performanceRange?: ScoreRange | undefined;
  /** What readers need to know beside the speed grade. */
  performanceNote?: string | undefined;
  /** Set while we’re timing the speed grade’s test again. */
  retiming?: Retiming | undefined;
  feedback: number | null;
  development: number | null;
  compares: boolean;
  /** Includes count-only results, which have no grade. */
  compatibility?: FileResult | undefined;
  /** Why an original’s own page says Native for Compatibility. A measured result wins. */
  native?: string | undefined;
  discontinued?: boolean | undefined;
};
export type GradeValue = {
  hiddenPerformance?: boolean | undefined;
  performanceHref?: string | undefined;
  reason?: GradeReason | undefined;
  sourceNote?: string | undefined;
  value: number | null | undefined;
  applies?: boolean;
  gap?: FeedbackGap | undefined;
  /** Number of firsthand reports. */
  count?: number | undefined;
  gone?: boolean | undefined;
  /** A borderline speed grade’s lowest and highest score. */
  range?: ScoreRange | undefined;
  /** Set on a speed grade while we’re timing its test again. */
  retiming?: Retiming | undefined;
  /** What readers need to know beside this grade. Shown under the table. */
  note?: string | undefined;
  /** The measured result for the panel behind its grade. */
  fileResult?: FileResult | undefined;
  /** The original’s own format, which isn’t graded and isn’t missing. Says why. */
  native?: string | undefined;
  /** A score without every grade that counts, so it can still change. */
  soFar?: boolean | undefined;
  /** How much of an Overall we’ve tested, from 0 to 100. */
  measured?: number | undefined;
};
/** What an unfinished Overall is waiting for. */
export type Pending = {
  waiting: readonly string[];
  /** The grades its score is made of so far. */
  counted?: readonly string[] | undefined;
  why?: Reasons | undefined;
};
export type ProductGrades = {
  overallReason?: GradeReason | undefined;
  name?: string | undefined;
  overall: number | null;
  /** Unset once every grade that counts is in. */
  pending?: Pending | undefined;
  /** How much of its grade we’ve tested, from 0 to 100. Set when it has a score. */
  measured?: number | undefined;
  cells: GradeValue[];
  /** The app the others are compared with. */
  original?: boolean | undefined;
  /** An app we cover without grading it. */
  ungraded?: boolean | undefined;
};
export const gradeColumns: (keyof GradeReasons)[] = [
  "Overall",
  "Features",
  "Compatibility",
  "Performance",
  "User feedback",
  "Development",
];

/** Which edition the Features grade is for, when an app is sold in more than one. */
const editionNotes: Partial<Record<string, string>> = {
  "Pixelmator Pro":
    "We graded version 5.0 of Pixelmator Pro, which comes with Apple’s subscription. We haven’t run the $49.99 one-time app, so it may lack some of these features.", // i18n-ignore: English comparison guides.
};

/** Said beside a file count without a letter when the app has an Overall. */
export const outsideOverall = "This count isn’t part of the Overall grade.";

function explain(
  product: ProductGrades,
  reasons: GradeReasons = {},
): ProductGrades {
  return {
    ...product,
    overallReason: missingReason(
      "Overall",
      overallValue(product),
      product,
      reasons,
    ),
    cells: product.cells.map((item, i) => {
      const grade = gradeColumns.at(i + 1);
      const cell =
        grade === "Compatibility" &&
        item.value == null &&
        item.note &&
        product.overall !== null
          ? { ...item, note: item.note + " " + outsideOverall }
          : item;
      if (
        grade === "Features" &&
        cell.value != null &&
        product.name &&
        editionNotes[product.name]
      )
        return { ...cell, note: editionNotes[product.name] };
      return grade && cell.value == null && !cell.native
        ? { ...cell, reason: missingReason(grade, cell, product, reasons) }
        : cell;
    }),
  };
}

const pendingFor = (
  { complete, waiting, counted }: ReturnType<typeof overallGrade>,
  why?: Reasons,
): Pending | undefined => (complete ? undefined : { waiting, counted, why });

export function originalValues(
  scores: OriginalScores | undefined,
  weights: Weights = defaults,
): ProductGrades {
  const gone = scores?.discontinued;
  const resultFiles = scores?.compatibility;
  const measured =
    resultFiles && resultFiles.total >= filesNeeded ? resultFiles : undefined;
  const compares = scores?.compares ?? true;
  const native = measured || gone || !compares ? undefined : scores?.native;
  const files = measured ? (measured.passed * 100) / measured.total : null;
  const values = [
    gone ? null : (scores?.features ?? null),
    files,
    scores?.performance ?? scores?.overallPerformance ?? null,
    scores?.development ?? null,
    scores?.feedback ?? null,
  ];
  const result = overallGrade(values, weights, {
    compares: compares && !native,
  });
  return explain(
    {
      name: scores?.name,
      original: true,
      overall: gone ? null : result.score,
      // A product nobody can get any more isn’t waiting for grades.
      pending: gone ? undefined : pendingFor(result),
      measured: result.score === null ? undefined : result.measured,
      cells: [
        { value: values[0], gone },
        {
          value: files,
          applies: compares,
          native,
          note: resultFiles?.note,
          fileResult: measured,
        },
        {
          value: scores?.performance,
          ...(scores?.overallPerformance != null && {
            hiddenPerformance: true,
          }),
          range: scores?.performanceRange,
          note: scores?.performanceNote,
          retiming: scores?.retiming,
          gone,
        },
        {
          value: scores?.feedback,
          gap: scores?.feedbackGap,
          count: scores?.feedbackCount,
          sourceNote: scores?.feedbackSource,
        },
        // A shut-down app keeps its release history, but no letter for it.
        // An app that shut down still has its Development grade: an F.
        { value: values[3], gone },
      ],
    },
    scores?.reasons,
  );
}

/** Why these apps have no Development grade, for that section of the page. */
export const developmentReasons = (
  products: readonly (ProductGrades & { listed?: string })[],
): DevelopmentReasons =>
  new Map(
    products.flatMap(({ name, listed, cells }) => {
      const sentence =
        cells[gradeColumns.indexOf("Development") - 1]?.reason?.sentence;
      const project = [name, listed]
        .map((label) => label && development(label))
        .find(Boolean);
      return sentence && project ? [[project.name, sentence] as const] : [];
    }),
  );

/** An app outside the feature table can still have releases and user feedback. */
export function appValues(
  result: ReturnType<typeof fitScore> | undefined,
  releases?: number | null,
  reports?: ReturnType<typeof benchmarkFeedback>,
): ProductGrades {
  const [features, files, speed, project = releases, feedback] =
    result?.values ?? [];
  return explain(
    {
      name: result?.app,
      overall: result?.score ?? null,
      pending: result
        ? pendingFor(result, result.whyMissing)
        : { waiting: ["Features"] },
      measured: result && result.score !== null ? result.measured : undefined,
      cells: [
        { value: features },
        {
          value: files,
          applies: result?.compares ?? true,
          note: result?.compatibility?.note,
          fileResult: result?.compatibility,
        },
        {
          value: speed,
          ...(result?.overallPerformance != null && {
            hiddenPerformance: true,
          }),
          range: result?.performanceRange,
          performanceHref: result?.performanceHref,
          note: result?.performanceNote,
          retiming: result?.retiming,
        },
        {
          value: reports ? reports.score : feedback,
          gap: result?.feedbackGap ?? reports?.gap,
          count: isOwnApp(result?.app)
            ? undefined
            : (result?.feedbackCount ?? reports?.total),
          sourceNote: result?.feedbackSource,
        },
        { value: project },
      ],
    },
    result?.reasons,
  );
}

/** An app we cover without grading it. Nothing we know about it becomes a grade. */
export const ungradedValues = (name: string): ProductGrades => ({
  name,
  ungraded: true,
  overall: null,
  overallReason: {
    status: "Not graded",
    sentence:
      "We haven’t graded this app. It comes after the graded apps and has no rank.", // i18n-ignore: English comparison guides.
  },
  cells: gradeColumns
    .slice(1)
    .map(() => ({ value: null, reason: { status: "Not graded" } })),
});

const listed = (names: readonly string[]) =>
  [names.slice(0, -1).join(", "), names.at(-1)].filter(Boolean).join(" and ");
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const lower = (names: readonly string[]) =>
  names.map((name) => name.toLowerCase());

/** How much of an Overall we’ve tested, wherever that isn’t all of it. */
export const testedText = (measured: number) =>
  Math.round(measured) + "% tested";
export const partlyTested = (measured?: number): measured is number =>
  measured !== undefined && measured < 100;

/** How the grades add up, for "How we grade". */
export const weightsText = () =>
  capital(
    listed(
      benchmarkFields.map(
        (field, i) => field.toLowerCase() + " for " + defaults[i] + "%",
      ),
    ),
  ).replace(" for ", " count for ") +
  ". An app needs a features grade to get a score. Missing grades share their weight among the available grades. On its own page, the original app says Native for Compatibility when its files are its own and we haven’t graded them. Overall then leaves Compatibility out. A score can still change when a missing grade comes in. “70% tested” means the grades we have make up 70% of the weight that applies. A file count without a letter doesn’t count. A starts at 90, B at 75 and C at 50. Lower scores get D, and a score of exactly zero gets F.";

/** Why an app's Features score can differ between pages. A review names the app it replaces. */
export const featuresText = (original?: string) =>
  (original
    ? `This page scores the features people need when switching from ${original}`
    : "Each page scores the features people need when switching from that app") +
  ", so an app’s score can differ from page to page.";

const soFarNote =
  "When a grade is missing, the others share its weight, and the overall score can still change.";
/** What to know before reading the ranking, while some scores are unfinished. */
export const rankingNote = ({ ranked }: ReturnType<typeof rankApps>) =>
  ranked.some(
    (row) =>
      row.score !== null &&
      !row.complete &&
      !onlyWaitsForReviews(row.app, row.waiting),
  )
    ? soFarNote
    : undefined;

/** Why an app has no score at all. */
const noGrades = (names: readonly string[]) =>
  names.length > 1
    ? `${listed(names)} don’t have a features grade yet, so they have no overall score.`
    : `${listed(names)} doesn’t have a features grade yet, so it has no overall score.`;
/** The apps without a place yet, by name, and why. */
export const unrankedNote = ({ ungraded }: ReturnType<typeof rankApps>) =>
  ungraded.length ? "Not ranked yet: " + noGrades(ungraded) : undefined;

const isUngraded = (names: readonly string[]) =>
  (names.length > 1 ? " aren’t" : " isn’t") + " graded.";

/** The grades an unfinished score is waiting for, or why one isn’t coming. */
export function waitingFor(
  missing: readonly string[],
  why: Reasons = {},
): string {
  const waiting = missing.filter((name) => !why[name]);
  return [
    ...missing.flatMap((name) =>
      why[name] ? [`${name} isn’t graded. ${why[name]}`] : [],
    ),
    ...(waiting.length
      ? [capital(listed(lower(waiting))) + isUngraded(waiting)]
      : []),
  ].join(" ");
}

/** Says what an unfinished score leaves out, or why there isn’t one. */
const weightedNote = "Overall is a weighted average of the other grades.";
/** One of our apps whose score only leaves out reviews. It isn’t unfinished. */
export const onlyWaitsForReviews = (
  name: string | undefined,
  waiting: readonly string[] | undefined,
) => isOwnApp(name) && waiting?.length === 1 && waiting[0] === "User feedback";

export function pendingText(
  { waiting, counted = [], why }: Pending,
  name: string,
) {
  if (!counted.length) return noGrades([name]);
  if (onlyWaitsForReviews(name, waiting)) return weightedNote;
  return (
    waitingFor(waiting, why) +
    (counted.length > 1
      ? " This score is a weighted average of its other grades."
      : ` This score comes from its ${listed(lower(counted))} grade alone.`)
  );
}

/** The Overall cell. The other cells come as they are. */
export function overallValue({
  name,
  overallReason,
  overall,
  pending,
  measured,
  cells,
}: ProductGrades): GradeValue {
  return {
    value: overall,
    reason: overallReason,
    soFar:
      overall !== null &&
      Boolean(pending) &&
      !onlyWaitsForReviews(name, pending?.waiting),
    measured,
    gone: cells.at(0)?.gone,
  };
}

const everyGrade = (product: ProductGrades): GradeValue[] => [
  overallValue(product),
  ...product.cells,
];

const hasGrade = (cell?: { value?: GradeValue["value"] }) =>
  cell?.value != null;

/** Name the affected apps within each grade, then share the sentence across grades. */
function bySentence(
  products: ProductGrades[],
  read: (
    item: GradeValue,
    product: ProductGrades,
    column: number,
  ) => (string | undefined)[],
) {
  const labels = new Map<string, string[]>();
  gradeColumns.forEach((grade, i) => {
    const groups = new Map<string, string[]>();
    for (const product of products) {
      const item = everyGrade(product).at(i);
      if (!item || !product.name) continue;
      for (const text of read(item, product, i)) {
        const sentence = text?.replaceAll("'", "’");
        if (!sentence) continue;
        const names = groups.get(sentence) ?? [];
        names.push(product.name);
        groups.set(sentence, names);
      }
    }
    for (const [sentence, names] of groups) {
      const grades = labels.get(sentence) ?? [];
      grades.push(
        names.length === products.length
          ? grade
          : grade + " (" + listed(names) + ")",
      );
      labels.set(sentence, grades);
    }
  });
  return [...labels].map(([sentence, grades]) => ({
    label: listed(grades),
    sentence,
  }));
}

const gradeReasons = (products: ProductGrades[]) =>
  bySentence(products, ({ value, reason }) =>
    value == null ? [reason?.sentence] : [],
  );

export const borderlineNote = (range: ScoreRange) =>
  `This grade is ${borderline}. The score runs from ${rangeText(range)} ${roundOmitted}.`;

/** What the table leaves out about the grades it shows. The text edition says it beside each grade. */
const gradeDetails = (products: ProductGrades[], shown: boolean[]) =>
  bySentence(products, (item, { cells, name, pending }, i) => {
    if (!shown[i]) return [];
    if (item.native) return [item.native];
    if (item.value == null) return [];
    const counted = gradeColumns.filter(
      (_, at) =>
        at > 0 &&
        cells[at - 1]?.value != null &&
        !cells[at - 1]?.fileResult?.separate,
    );
    return [
      // The reasons after this say why the other grades are missing.
      i === 0 && onlyWaitsForReviews(name, pending?.waiting)
        ? weightedNote
        : undefined,
      item.soFar
        ? `Only ${listed(lower(counted))} ${counted.length > 1 || counted[0] === "Features" ? "count" : "counts"} for now, so the score can still change. ${testedText(item.measured ?? 0)}.`
        : undefined,
      item.sourceNote,
      item.range && borderlineNote(item.range),
    ];
  });

/**
 * What the files behind these letters are, or an app’s count without a letter.
 * Apps with the same note share a line. The original’s own count shows only when
 * no alternative has a note, because their counts already name it.
 */
export function fileNotes(products: ProductGrades[]) {
  const apps = products.filter(({ original }) => !original);
  const lead = products.find(({ original }) => original);
  const own = lead?.cells.at(1);
  if (
    lead?.name &&
    own?.value == null &&
    own?.note &&
    !apps.some(({ cells }) => cells.at(1)?.note)
  )
    return [lead.name + ": " + own.note];
  const notes = new Map<string, string[]>();
  for (const { name, cells } of apps) {
    const { note } = cells.at(1) ?? {};
    if (!note || !name) continue;
    notes.set(note, [...(notes.get(note) ?? []), name]);
  }
  return [...notes].map(([note, names]) =>
    (apps.length > 1 || (lead && fileTally({ value: null, note }))) &&
    !note.startsWith(listed(names) + " ")
      ? listed(names) + ": " + note
      : note,
  );
}

/**
 * Tests we’re timing again, so their speed grades may move. A test says which
 * one it is, and the note goes beside its grades for the apps named here.
 */
export const retimings = {
  export: {
    apps: ["Lucidchart", "draw.io"],
    textKey: "speed.retimingExport",
    note: "We’re retiming how these two apps export, so these speed grades may change.",
  },
  spreadsheet: {
    apps: ["Google Sheets", "LibreOffice Calc", "Univer Sheets"],
    textKey: "speed.retimingSpreadsheets",
    note: "We’re retiming how these spreadsheets recalculate, paste and sort, so these speed grades may change.",
  },
  photos: {
    apps: ["Google Photos", "Immich"],
    textKey: "speed.retimingPhotos",
    note: "We’re retiming how these two photo apps upload and make albums, so these speed grades may change.",
  },
  open: {
    apps: ["Microsoft PowerPoint", "DeckCraft", "Open Slide"],
    textKey: "speed.retimingOpen",
    note: "We’re retiming how these apps open, so these speed grades may change.",
  },
  retest: {
    apps: [
      "FilmCraft",
      "Final Cut Pro",
      "Premiere Pro",
      "CapCut",
      "Concat",
      "Kdenlive",
      "Shotcut",
      "Agent-Native Calendar",
      "Google Calendar",
      "Squoosh",
      "TinyPNG",
      "MAZANOKE",
      "Microsoft Excel",
      "LibreOffice Calc",
      "GridCraft",
      "GenOffice Sheets",
      "Google Slides",
      "DeckCraft",
    ],
    textKey: "speed.retimingTest",
    note: "We’re retiming this test, so these speed grades may change.",
  },
  copies: {
    apps: ["Finder", "RustyFiles", "muCommander"],
    textKey: "speed.retimingCopies",
    note: "We’re retiming this test, so these speed grades may change. The copy times are being redone because we can’t confirm they were all copies.",
  },
  month: {
    apps: ["Google Calendar", "Thunderbird"],
    textKey: "speed.retimingMonth",
    note: "We’re retiming how these two calendars change months. The speed grades haven’t changed.",
  },
  painting: {
    apps: ["ArmorPaint", "TextureCraft (Linux)", "TextureCraft"],
    textKey: "speed.retimingPainting",
    note: "We’re retiming ArmorPaint against TextureCraft, so the speed grades from that test may change.",
  },
  viewing: {
    apps: ["Figma", "FigCraft"],
    textKey: "speed.retimingViewing",
    note: "We’re retiming how these two apps show a design, so these speed grades may change.",
  },
  slides: {
    apps: ["Pitch", "Open Slide", "DeckCraft"],
    textKey: "speed.retimingSlides",
    note: "We’re retiming how these three slide apps open decks, replace pictures and export PDFs, so these speed grades may change.",
  },
} as const;
export type Retiming = keyof typeof retimings;

/** The note a test puts beside this app’s speed grade, if it has one. */
export function retimingFor(
  test: { retiming?: Retiming | undefined } | undefined,
  app: string,
): Retiming | undefined {
  const apps: readonly string[] | undefined =
    test?.retiming && retimings[test.retiming].apps;
  return apps?.includes(app) ? test?.retiming : undefined;
}

export function gradeNotesMarkdown({
  retiming,
  files,
  reasons,
  note,
  unfinished,
}: ReturnType<typeof gradeCoverage>) {
  return [
    ...retiming.map((key) => retimings[key].note),
    ...files,
    ...reasons.map(({ label, sentence }) => `**${label}:** ${sentence}`),
    [note, unfinished].filter(Boolean).join(" "),
  ]
    .filter(Boolean)
    .join("\n\n");
}

export const fileSample = ({
  passed,
  total,
  openingOnly,
  bookmarks,
  importChecks,
  format,
  sampleLabel,
  separate,
  instead,
  otherFiles,
}: FileResult) => {
  if (bookmarks) return `${passed} of ${total} bookmarks`;
  if (importChecks) return `${passed} of ${total} import checks`;
  if (otherFiles)
    return `${passed} of ${total} different ${format ? `${format} ` : ""}files, opening only`;
  if (sampleLabel) return `${passed} of ${total} ${sampleLabel}`;
  return instead
    ? openingOnly
      ? "Opening only · no import"
      : undefined
    : format
      ? `${passed} of ${total} · opening ${format} files only`
      : separate
        ? `${passed} of ${total} ${openingOnly ? "files, opening files only" : "projects, save fidelity only"}`
        : `${passed} of ${total} files${openingOnly ? ", opening only" : ""}`;
};

export function gradeSample({ value, fileResult, count }: GradeValue) {
  if (count != null) {
    const labels = enUS.feedback;
    if (count < 3)
      return [labels.noPublic, labels.onlyOne, labels.onlyTwo][count];
    return (
      labels.reportsCount.replace("{{total}}", String(count)) +
      (count < 10 ? " · " + labels.smallSample : "")
    );
  }
  if (value != null && fileResult?.total) return fileSample(fileResult);
  return undefined;
}

/** A file count without a letter, such as “9 of 12” or “None of the 19”. Its note opens with it. */
export const fileTally = ({ value, note }: GradeValue) =>
  value == null
    ? /^(None|\d+) of (?:the )?(\d+)(?= )/
        .exec(note ?? "")
        ?.slice(1)
        .join(" of ")
        .replace("None", "0")
    : undefined;

/** These columns stay while they’re empty, wherever they apply. */
const alwaysShown = ["Features", "Compatibility", "Development"];
export function gradeCoverage(products: ProductGrades[]) {
  const comparable = products.filter(({ ungraded }) => !ungraded);
  const shown = gradeColumns.map((label, i) => {
    const items = comparable.map((product) => ({
      ...everyGrade(product)[i],
      original: product.original,
    }));
    const compared = items.some((item) => !item.original);
    const applies = items.some(
      (item) =>
        item.applies !== false &&
        !(label === "Compatibility" && compared && item.original),
    );
    return (
      applies &&
      (items.some(hasGrade) ||
        (label === "User feedback" &&
          items.some((item) => item.count != null)) ||
        alwaysShown.includes(label))
    );
  });
  const notes = [
    ...products.flatMap(({ cells }) =>
      cells.flatMap(({ value, note }, i) =>
        i !== 1 && value != null && note ? [note] : [],
      ),
    ),
    ...[
      products.flatMap(({ name, overall, pending, overallReason }) =>
        name && overall === null && pending && !overallReason?.sentence
          ? [name]
          : [],
      ),
    ].flatMap((names) => (names.length ? [noGrades(names)] : [])),
  ];
  return {
    shown,
    /** Whether an original’s Native is on show. */
    native: products.some((product) =>
      everyGrade(product).some(({ native }, i) => shown[i] && native),
    ),
    /** The notes owed by the speed grades on show. */
    retiming: shown[3]
      ? [
          ...new Set(
            products.flatMap(({ cells }) =>
              cells[2]?.value != null && cells[2].retiming
                ? [cells[2].retiming]
                : [],
            ),
          ),
        ]
      : [],
    files: fileNotes(products),
    details: gradeDetails(products, shown),
    reasons: gradeReasons(products),
    notes,
    note: [...new Set(notes.filter(Boolean))].join(" ") || undefined,
    unfinished: products.some((product) => overallValue(product).soFar)
      ? soFarNote
      : undefined,
  };
}

export const missingFileNote =
  "Under Compatibility, “Can’t test yet” and “Not tested” mean we don’t have a file result to show for that app. Its page explains why.";
/** Localized wording for grade cells. Omitted, every string stays English. */
export type GradeTextCopy = {
  notGraded: string;
  notYetGraded?: string;
  discontinued: string;
  doesNotApply: string;
  native: string;
  borderline: string;
  roundOmitted: string;
  rangeJoiner: string;
  statusLabel: (status: string) => string;
};

export function gradeText(
  item: GradeValue,
  copy?: GradeTextCopy,
  field?: string,
) {
  if (item.hiddenPerformance) return "–";
  const { reason, value, applies, gone, native, range } = item;
  if (value == null && reason) {
    const status = copy
      ? copy.statusLabel(reason.status)
      : gradeStatusLabel(reason.status);
    const tally = fileTally(item);
    if (!tally) return status;
    return (copy ? tally.replace(" of ", "/") : tally) + " · " + status;
  }
  if (native) return copy?.native ?? nativeGrade;
  return value == null
    ? gone
      ? (copy?.discontinued ?? discontinued)
      : applies === false
        ? (copy?.doesNotApply ?? doesNotApply)
        : (copy?.notYetGraded ?? notGraded)
    : letterGrade(value, field) +
        " · " +
        display(value) +
        "/100" +
        (range
          ? ", " +
            (copy?.borderline ?? borderline) +
            " (" +
            rangeText(range, copy?.rangeJoiner ?? "to") +
            " " +
            (copy?.roundOmitted ?? roundOmitted) +
            ")"
          : "");
}

export function gradesMarkdown(product: ProductGrades, shown: boolean[]) {
  const { pending, name = "" } = product;
  return everyGrade(product).flatMap((item, i) => {
    const sample =
      (item.fileResult || (item.count && item.value != null)) &&
      gradeSample(item);
    const reason =
      item.sourceNote ??
      item.native ??
      (item.soFar && pending ? pendingText(pending, name) : undefined) ??
      (i === 0 && onlyWaitsForReviews(name, pending?.waiting)
        ? weightedNote
        : undefined);
    return shown[i]
      ? [
          "- " +
            gradeColumns[i] +
            " · " +
            gradeText(item, undefined, gradeColumns[i]) +
            (sample ? " · " + sample : "") +
            (partlyTested(item.measured)
              ? " · " + testedText(item.measured)
              : "") +
            (reason ? ". " + reason : ""),
        ]
      : [];
  });
}
