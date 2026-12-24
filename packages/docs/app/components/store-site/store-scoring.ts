import type { guideScores } from "../../lib/store-report.server";
import { guideData } from "./guides/comparisons";
import {
  minimumVisibleReports,
  type FeedbackGap,
} from "./store-community-data";
import {
  development,
  releaseGradeNotes,
  tooEarlyForOverall,
} from "./store-development";
import {
  borderline,
  gradeStatusLabel,
  display,
  letterGrade,
  rangeText,
  roundOmitted,
  setsTheStandard,
  type ScoreRange,
} from "./store-grade";
import {
  missingReason,
  type GradeReason,
  type GradeReasons,
} from "./store-grade-reasons";
import { countsTowardFeatures, type Status } from "./store-photo-report-data";

export type RankingRows = ReturnType<typeof guideScores>["rows"];
export type FileResult = {
  passed: number;
  total: number;
  label: string;
  /** What the count leaves out. Always shown with it. */
  detail?: string | undefined;
  /** What the files are. Shown under every table that has the grade. */
  note?: string | undefined;
  /** Shown in place of the count, when there was nothing to count. */
  instead?: string | undefined;
};
type Reasons = Partial<Record<string, string | undefined>>;
export type RankedApp = RankingRows[number] & {
  compatibility?: FileResult | undefined;
};
export const benchmarkFields = [
  "Features",
  "Compatibility",
  "Performance",
  "Development",
  "User feedback",
];
const fieldWeights = [40, 20, 20, 10, 10];
/**
 * These have their own grades beside Overall and don’t count toward it yet.
 * Take a name out of this list to count it again. The other categories keep
 * their weights relative to each other.
 */
export const notCounted: readonly string[] = ["Performance", "User feedback"];

/** One weight per field, adding up to 100. A field that doesn’t count has none. */
export type Weights = readonly (number | undefined)[];
export function overallWeights(left = notCounted): Weights {
  const weights = benchmarkFields.map((field, i) =>
    left.includes(field) ? undefined : (fieldWeights[i] ?? 0),
  );
  const sum = weights.reduce<number>((n, weight) => n + (weight ?? 0), 0);
  return weights.map((weight) =>
    weight === undefined ? undefined : (weight * 100) / sum,
  );
}
export const defaults = overallWeights();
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

const noFiles = new Set([
  "amplitude",
  "arc",
  "chatgpt",
  "claude-code",
  "conductor",
  "datagrip",
  "dropbox",
  "finder",
  "gmail",
  "google-chrome",
  "manus",
  "midjourney",
  "superhuman",
  "tableplus",
  "warp",
]);
const codeEditors = new Set(["vs-code", "cursor"]);
export function comparesFiles(slug: string, hasResult = false) {
  return codeEditors.has(slug)
    ? hasResult && !guideData(slug)
    : !noFiles.has(slug);
}

/**
 * Why an app has no score yet. It’s one of ours and a grade is missing, its
 * file test could still move it a long way, or it has no Features grade.
 */
type Hold = "own" | "testing" | "features";

/**
 * The one rule behind every Overall, on guides, reviews and the ranking. The
 * score is a weighted average of the grades an app has. It’s complete once all
 * counted grades are in and there are at least two. Until then the page says it
 * can change, or it’s held back. A category that doesn’t apply shares its weight
 * among the rest.
 */
function overallGrade(
  values: readonly (number | null)[],
  weights: Weights,
  {
    compares,
    early,
    own,
    testing,
  }: {
    compares: boolean;
    /** Its Development grade covers too few months to count yet. */
    early?: boolean;
    /** One of our own apps. */
    own?: boolean;
    /**
     * Its file test has started and could still move its score a long way. The
     * wait ends when its Compatibility grade is in.
     */
    testing?: boolean;
  },
) {
  // A weight of zero still counts, so moving a slider can’t complete an app.
  const missing = benchmarkFields.filter(
    (field, i) =>
      field !== "Development" &&
      weights[i] !== undefined &&
      values[i] == null &&
      (i !== 1 || compares),
  );
  const counts = (value: number | null, i: number) =>
    value !== null && !(early && benchmarkFields[i] === "Development");
  const used = values.map((value, i) =>
    counts(value, i) ? (weights[i] ?? 0) : 0,
  );
  const sum = used.reduce((a, b) => a + b, 0);
  const parts = values.map((value, i) =>
    sum ? ((value ?? 0) * (used[i] ?? 0)) / sum : 0,
  );
  const counted = values.filter(
    (value, i) => counts(value, i) && weights[i] !== undefined,
  ).length;
  const complete = missing.length === 0 && counted >= 2;
  const hold: Hold | undefined = complete
    ? undefined
    : own && missing.length > 0
      ? "own"
      : testing && missing.includes("Compatibility")
        ? "testing"
        : missing.includes("Features")
          ? "features"
          : undefined;
  return {
    waiting: missing,
    complete,
    hold,
    parts,
    score: sum && !hold ? parts.reduce((a, b) => a + b, 0) : null,
  };
}

export function fitScore(row: RankedApp, weights: Weights) {
  const project = development(row.app);
  const early = tooEarlyForOverall(row.app);
  const compares = comparesFiles(row.slug, Boolean(row.compatibility?.total));
  const compatibility = compares ? row.compatibility : undefined;
  const total = row.supported + row.partial + row.missing + row.unknown;
  const values = [
    row.features,
    compatibility?.total
      ? (compatibility.passed * 100) / compatibility.total
      : null,
    row.performance,
    project?.score ?? null,
    row.feedback,
  ];
  return {
    ...row,
    compatibility,
    values,
    ...overallGrade(values, weights, { ...row, compares, early }),
    early,
    project,
    total,
    compares,
  };
}

const shownScore = ({ score }: { score: number | null }) =>
  score === null ? -1 : Number(display(score));

/**
 * Every app has a place unless its score is held back. Equal scores share a
 * rank, with a complete one listed before an unfinished one. An app the weights
 * leave nothing for goes last without one.
 */
export function rankApps(
  rows: readonly RankedApp[],
  weights: Weights = defaults,
) {
  const scored = rows
    .map((row) => fitScore(row, weights))
    .sort((a, b) => a.app.localeCompare(b.app, "en"));
  const held = (reason: Hold) => scored.filter(({ hold }) => hold === reason);
  const ranked = scored
    .filter(({ hold }) => !hold)
    .sort(
      (a, b) =>
        shownScore(b) - shownScore(a) ||
        Number(b.complete) - Number(a.complete) ||
        (b.score ?? 0) - (a.score ?? 0),
    );
  const shown = ranked.map((row) => display(row.score));
  return {
    ranked: ranked.map((row, i) => ({
      ...row,
      rank: row.score === null ? null : shown.indexOf(shown[i] ?? "") + 1,
    })),
    ungraded: held("features").map((row) => row.app),
    // A row on hold shows only the grades that count.
    testing: held("testing").map((row) => ({
      ...row,
      values: row.values.map((value, i) =>
        notCounted.includes(benchmarkFields[i] ?? "") ? null : value,
      ),
    })),
    own: held("own").map((row) => row.app),
  };
}

/** How many listed apps need a speed grade before the ranking shows them. */
export const speedColumnMinimum = 10;

/**
 * A grade that doesn’t count gets its column with the first app that has one.
 * Performance waits until enough apps do.
 */
export const rankingFields = ({
  ranked,
  testing,
}: Pick<ReturnType<typeof rankApps>, "ranked" | "testing">) =>
  benchmarkFields.filter(
    (field, i) =>
      !notCounted.includes(field) ||
      ranked.some(
        ({ feedbackCount = 0 }) =>
          field === "User feedback" && feedbackCount >= minimumVisibleReports,
      ) ||
      [...ranked, ...testing].filter(({ values }) => values[i] != null)
        .length >= (field === "Performance" ? speedColumnMinimum : 1),
  );

export type OriginalScores = {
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
  feedback: number | null;
  development: number | null;
  compares: boolean;
  /** Includes count-only results, which have no grade. */
  compatibility?: FileResult | undefined;
  /** Why the original gets an A for files in its own format. */
  standard?: string | undefined;
  discontinued?: boolean | undefined;
};
export type GradeValue = {
  performanceHref?: string | undefined;
  reason?: GradeReason | undefined;
  sourceNote?: string | undefined;
  value: number | null | undefined;
  applies?: boolean;
  gap?: FeedbackGap | undefined;
  /** How many reports there are, when they’re too few for a grade. */
  count?: number | undefined;
  gone?: boolean | undefined;
  /** A borderline speed grade’s lowest and highest score. */
  range?: ScoreRange | undefined;
  /** What readers need to know beside this grade. Shown under the table. */
  note?: string | undefined;
  /** The original’s measured result for the panel behind its grade. */
  fileResult?: FileResult | undefined;
  /** Why this is an A by definition. Unset when we measured the grade. */
  standard?: string | undefined;
  /** Shown, but too short a record to count toward Overall yet. */
  early?: boolean | undefined;
  /** A score without every grade that counts, so it can still change. */
  soFar?: boolean | undefined;
  /** Held back until its file test is finished. */
  testing?: boolean | undefined;
};
/** What an unfinished Overall is waiting for. */
export type Pending = {
  waiting: readonly string[];
  why?: Reasons | undefined;
  hold?: Hold | undefined;
};
export type ProductGrades = {
  overallReason?: GradeReason | undefined;
  name?: string | undefined;
  overall: number | null;
  /** Unset once every grade that counts is in. */
  pending?: Pending | undefined;
  cells: GradeValue[];
  /** The app the others are compared with. */
  original?: boolean | undefined;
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
    cells: product.cells.map((cell, i) => {
      const grade = gradeColumns.at(i + 1);
      if (
        grade === "Development" &&
        cell.value != null &&
        product.name &&
        releaseGradeNotes[product.name]
      )
        return { ...cell, sourceNote: releaseGradeNotes[product.name] };
      if (
        grade === "Features" &&
        cell.value != null &&
        product.name &&
        editionNotes[product.name]
      )
        return { ...cell, note: editionNotes[product.name] };
      return grade && cell.value == null
        ? { ...cell, reason: missingReason(grade, cell, product, reasons) }
        : cell;
    }),
  };
}

const pendingFor = (
  { complete, waiting, hold }: ReturnType<typeof overallGrade>,
  why?: Reasons,
): Pending | undefined => (complete ? undefined : { waiting, why, hold });

export function originalValues(
  scores: OriginalScores | undefined,
  weights: Weights = defaults,
): ProductGrades {
  const gone = scores?.discontinued;
  const resultFiles = scores?.compatibility;
  const measured =
    resultFiles && resultFiles.total >= 20 ? resultFiles : undefined;
  const standard = measured ? undefined : scores?.standard;
  const files = measured
    ? (measured.passed * 100) / measured.total
    : standard
      ? 100
      : null;
  const values = [
    gone ? null : (scores?.features ?? null),
    files,
    scores?.performance ?? null,
    gone ? null : (scores?.development ?? null),
    scores?.feedback ?? null,
  ];
  const early = scores?.name ? tooEarlyForOverall(scores.name) : false;
  const result = overallGrade(values, weights, {
    compares: scores?.compares ?? true,
    early,
  });
  return explain(
    {
      name: scores?.name,
      original: true,
      overall: result.score,
      // A product nobody can get any more isn’t waiting for grades.
      pending: gone ? undefined : pendingFor(result),
      cells: [
        { value: values[0], gone },
        {
          value: files,
          applies: scores?.compares ?? true,
          standard,
          note: resultFiles?.note,
          fileResult: measured,
        },
        {
          value: scores?.performance,
          range: scores?.performanceRange,
          note: scores?.performanceNote,
          gone,
        },
        {
          value: scores?.feedback,
          gap: scores?.feedbackGap,
          count: scores?.feedbackCount,
          sourceNote: scores?.feedbackSource,
        },
        { value: values[3], gone, early },
      ],
    },
    scores?.reasons,
  );
}

/** An app outside the feature table has no result, but can have a release history. */
export function appValues(
  result: ReturnType<typeof fitScore> | undefined,
  releases?: number | null,
): ProductGrades {
  const [features, files, speed, project = releases, feedback] =
    result?.values ?? [];
  return explain(
    {
      name: result?.app,
      overall: result?.score ?? null,
      pending: result
        ? pendingFor(result, result.whyMissing)
        : { waiting: ["Features"], hold: "features" },
      cells: [
        { value: features },
        {
          value: files,
          applies: result?.compares ?? true,
          note: result?.compatibility?.note,
        },
        {
          value: speed,
          range: result?.performanceRange,
          performanceHref: result?.performanceHref,
          note: result?.performanceNote,
        },
        {
          value: feedback,
          gap: result?.feedbackGap,
          count: result?.feedbackCount,
          sourceNote: result?.feedbackSource,
        },
        { value: project, early: result?.early },
      ],
    },
    result?.reasons,
  );
}

const listed = (names: readonly string[]) =>
  [names.slice(0, -1).join(", "), names.at(-1)].filter(Boolean).join(" and ");
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const lower = (names: readonly string[]) =>
  names.map((name) => name.toLowerCase());

/** Says which of these categories Overall leaves out for now. */
export function notCountedText(names: readonly string[], left = notCounted) {
  const apart = names.filter((name) => left.includes(name));
  return apart.length
    ? capital(listed(lower(apart))) +
        (apart.length > 1 ? " don’t" : " doesn’t") +
        " count toward the overall grade yet."
    : undefined;
}

/** How the grades add up, for "How we grade". */
export function weightsText(left = notCounted) {
  const weights = overallWeights(left);
  const counted = benchmarkFields.flatMap((field, i) => {
    const weight = weights[i];
    const name = i === 1 ? "file compatibility" : field;
    return weight === undefined
      ? []
      : [name.toLowerCase() + " for " + Math.round(weight) + "%"];
  });
  return [
    capital(listed(counted)).replace(" for ", " count for ") + ".",
    notCountedText(benchmarkFields, left),
    left.includes("Performance")
      ? "Too few apps have a speed grade to count it."
      : undefined,
    `An app needs a features grade to get a score. When we can’t grade development, or an app has fewer than six full months on record, the other grades share its weight in the same proportions. When another grade that counts is missing, the score leaves it out in the same way and can still change. We hold back the score of an app we make until every counted grade is in, and of an app whose file test could still change it a lot. A score of 90 earns an A, 75 a B and 50 a C. Anything lower is a D.`,
  ]
    .filter(Boolean)
    .join(" ");
}

/** Why an app's Features score can differ between pages. A review names the app it replaces. */
export const featuresText = (original?: string) =>
  (original
    ? `This page scores the features people need when switching from ${original}`
    : "Each page scores the features people need when switching from that app") +
  ", so an app’s score can differ from page to page.";

const soFarNote =
  "When a grade that counts is missing, the overall score can still change.";
/** What to know before reading the ranking, while some scores are unfinished. */
export const rankingNote = ({ ranked }: ReturnType<typeof rankApps>) =>
  ranked.some((row) => row.rank !== null && !row.complete)
    ? soFarNote
    : undefined;

const ours = "Agent-Native ";
// "Agent-Native Clips and Design" reads better than the full name twice.
const ourNames = (names: readonly string[]) =>
  listed(names.map((name, i) => (i ? name.replace(ours, "") : name)));
/** The apps without a place yet, by name, and why. */
export function unrankedNote({ ungraded, own }: ReturnType<typeof rankApps>) {
  return [
    ungraded.length
      ? `Not ranked yet: ${listed(ungraded)}. We haven’t checked enough of ${ungraded.length > 1 ? "their" : "its"} features.`
      : undefined,
    own.length
      ? `We make ${ourNames(own)}, so we rank ${own.length > 1 ? "them" : "it"} only once every counted grade is in.`
      : undefined,
  ]
    .filter(Boolean)
    .join(" ");
}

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

/** Why these apps have no score, by what’s holding it back. */
const holdNotes: Record<Hold, (names: readonly string[]) => string> = {
  own: (names) =>
    `We make ${ourNames(names)}, so ${names.length > 1 ? "they get scores" : "it gets a score"} only once every counted grade is in.`,
  testing: (names) =>
    names.length > 1
      ? `The file tests for ${listed(names)} could still change their scores a lot, so they have no overall score yet.`
      : `The file test for ${listed(names)} could still change its score a lot, so it has no overall score yet.`,
  features: (names) =>
    `We haven’t checked enough ${names.length > 1 ? "features of " + listed(names) : `of ${listed(names)}’s features`} for an overall score.`,
};

/** Says what an unfinished score leaves out, or why there isn’t one. */
export function pendingText({ waiting, why, hold }: Pending, name: string) {
  if (!hold && !waiting.length)
    return "Only one grade counts here, so this score can still change.";
  return hold
    ? holdNotes[hold]([name])
    : waitingFor(waiting, why) +
        " This score is a weighted average of its other grades that count.";
}

/** The Overall cell. The other cells come as they are. */
export function overallValue({
  overallReason,
  overall,
  pending,
  cells,
}: ProductGrades): GradeValue {
  return {
    value: overall,
    reason: overallReason,
    soFar: overall !== null && Boolean(pending),
    testing: pending?.hold === "testing",
    gone: cells.at(0)?.gone,
  };
}

const everyGrade = (product: ProductGrades): GradeValue[] => [
  overallValue(product),
  ...product.cells,
];

/** A letter, or enough reports to read without one. */
const hasResult = (cell?: {
  value?: GradeValue["value"];
  count?: GradeValue["count"];
}) => cell?.value != null || (cell?.count ?? 0) >= minimumVisibleReports;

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
const gradeDetails = (
  products: ProductGrades[],
  shown: boolean[],
  left: readonly string[],
) =>
  bySentence(products, (item, { cells }, i) => {
    if (!shown[i]) return [];
    if (item.value == null) return [];
    const counted = gradeColumns.filter(
      (label, at) =>
        at > 0 &&
        cells[at - 1]?.value != null &&
        !cells[at - 1]?.early &&
        !left.includes(label),
    );
    return [
      // The reasons after this say why the other grades are missing.
      item.soFar
        ? `Only ${listed(lower(counted))} count for now, so the score can still change.`
        : undefined,
      item.sourceNote,
      item.standard,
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
    apps.length > 1
      ? listed(names) + ": " + note.charAt(0).toLowerCase() + note.slice(1)
      : note,
  );
}

export function gradeNotesMarkdown({
  files,
  reasons,
  note,
  unfinished,
}: ReturnType<typeof gradeCoverage>) {
  return [
    ...files,
    ...reasons.map(({ label, sentence }) => `**${label}:** ${sentence}`),
    [note, unfinished].filter(Boolean).join(" "),
  ]
    .filter(Boolean)
    .join("\n\n");
}

/**
 * Names the grades only the original has. A hidden compatibility grade still
 * counts toward the original’s Overall, so the note says by how much.
 */
function leadOnlyNote(
  { name, overall, pending, cells }: ProductGrades,
  alone: readonly string[],
) {
  const note = `Only ${name} has ${alone.length > 1 ? "" : "a "}${listed(lower(alone))} ${alone.length > 1 ? "grades" : "grade"}.`;
  const files = cells.at(1);
  if (!alone.includes("Compatibility") || files?.value == null) return note;
  const letter = overall !== null && !pending;
  const points = files.standard ? "100" : display(files.value);
  if (alone.length > 1)
    return letter
      ? `${note} Its compatibility counts as ${points} toward its overall grade.`
      : note;
  if (files.standard)
    return letter
      ? `${note} It sets the standard, so it counts as ${points} toward its overall grade.`
      : `Only ${name} has a compatibility grade, because it sets the standard for its own files.`;
  return letter
    ? `${note} Its ${points} out of 100 counts toward its overall grade.`
    : note;
}

/** These columns stay while they’re empty. Every app is due both grades. */
const alwaysShown = ["Features", "Development"];
/** The original’s own grade is enough to show these. */
const withOriginal = ["Overall", "User feedback"];

/**
 * Which grades a page shows. Overall comes with the first app that has a score,
 * the original included, and so does User feedback. Any other column comes with
 * the first alternative that has a grade in it. There the original’s own grade
 * isn’t enough, because there’s nothing to compare it with. The note names it
 * instead, since it can still count toward the original’s Overall.
 */
export function gradeCoverage(products: ProductGrades[], left = notCounted) {
  const lead = products.find(({ original }) => original);
  const columns = gradeColumns.map((label, i) => {
    const items = products.map((product) => ({
      ...everyGrade(product)[i],
      original: product.original,
    }));
    const graded = items.some(
      (item) =>
        hasResult(item) && (!item.original || withOriginal.includes(label)),
    );
    const applies = items.some((item) => item.applies !== false);
    const shown = applies && (graded || alwaysShown.includes(label));
    const some = items.some(hasResult);
    return {
      label,
      shown,
      leadOnly: Boolean(lead?.name) && some,
      // A column on show with the original’s grade in it isn’t ungraded.
      ungraded: i > 0 && applies && !graded && !(shown && some),
    };
  });
  const alone = columns
    .filter((column) => column.ungraded && column.leadOnly)
    .map((column) => column.label);
  const shown = columns.map((column) => column.shown);
  const notes = [
    lead && alone.length ? leadOnlyNote(lead, alone) : undefined,
    ...products.flatMap(({ cells }) =>
      cells.flatMap(({ value, note }, i) =>
        i !== 1 && value != null && note ? [note] : [],
      ),
    ),
    shown[0]
      ? notCountedText(
          columns.flatMap((column) => (column.shown ? [column.label] : [])),
          left,
        )
      : undefined,
    ...(["features", "testing", "own"] as const).flatMap((hold) => {
      const names = products.flatMap(({ name, pending, overallReason }) =>
        name && pending?.hold === hold && !overallReason?.sentence
          ? [name]
          : [],
      );
      return names.length ? [holdNotes[hold](names)] : [];
    }),
  ];
  return {
    shown,
    files: fileNotes(products),
    details: gradeDetails(products, shown, left),
    reasons: gradeReasons(products),
    note: [...new Set(notes.filter(Boolean))].join(" ") || undefined,
    unfinished: products.some((product) => overallValue(product).soFar)
      ? soFarNote
      : undefined,
  };
}

export const inTest = "Waiting for a file grade";
export const missingFileNote =
  "Under Compatibility, “Can’t test yet” and “Not tested” mean we don’t have a file result to show for that app. Its page explains why.";
/** Localized wording for grade cells. Omitted, every string stays English. */
export type GradeTextCopy = {
  notGraded: string;
  notYetGraded?: string;
  discontinued: string;
  doesNotApply: string;
  inTest: string;
  setsTheStandard: string;
  borderline: string;
  roundOmitted: string;
  rangeJoiner: string;
  statusLabel: (status: string) => string;
};

export function gradeText(
  { reason, value, applies, gone, standard, testing, range }: GradeValue,
  copy?: GradeTextCopy,
) {
  if (value == null && reason)
    return copy
      ? copy.statusLabel(reason.status)
      : gradeStatusLabel(reason.status);
  return value == null
    ? gone
      ? (copy?.discontinued ?? discontinued)
      : applies === false
        ? (copy?.doesNotApply ?? doesNotApply)
        : testing
          ? (copy?.inTest ?? inTest)
          : (copy?.notYetGraded ?? notGraded)
    : letterGrade(value) +
        " · " +
        (standard
          ? (copy?.setsTheStandard ?? setsTheStandard)
          : display(value) + "/100") +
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
    const reason =
      item.sourceNote ??
      item.standard ??
      (item.soFar && pending ? pendingText(pending, name) : undefined);
    return shown[i]
      ? [
          "- " +
            gradeColumns[i] +
            " · " +
            gradeText(item) +
            (reason ? ". " + reason : ""),
        ]
      : [];
  });
}
