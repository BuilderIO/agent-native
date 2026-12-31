import { useOptionalLocale, useT } from "@agent-native/core/client/i18n";

import { TimingChart, TimingSection } from "./store-editor-timing";
import { useEvidenceLabel } from "./store-evidence-labels";
import {
  Grade,
  letterCutoffs,
  letterGrade,
  type ScoreRange,
} from "./store-grade";
import { Highlights } from "./store-highlights";
import {
  geometricMean,
  validSeries,
  medianMs,
  missingTimings,
  performanceReading,
  taskTimes,
} from "./store-performance-reading";
import type { FeatureGrid } from "./store-photo-report-data";
import { PictureCredit } from "./store-picture-credit";
import { type Retiming, retimingFor, retimings } from "./store-scoring";

export type Trial = {
  /** Set while we’re timing this test again, so its speed grades carry a note. */
  retiming?: Retiming;
  /** Keep all participants together even when the page compares a subset. */
  fullGroup?: boolean;
  /** Shown above the grade table. */
  tableNote?: string;
  pairedGradeNotice?: string;
  /** The test details say which computer each app was timed on, so no line goes under the table. */
  noSeparateNote?: boolean;
  separateGradeSources?: {
    shared: string;
    other: string;
    extra: string;
    sentence?: string;
  };
  unranked?: boolean;
  /** On an additional trial: its tasks count, and an app that skipped them isn’t graded. */
  graded?: boolean;
  platform?: "mac" | "linux";
  apart?: boolean;
  scope?: string;
  metric?: string;
  summary: string;
  method: string;
  source: string;
  /** What readers need to know beside an app’s speed grade, by app. */
  gradeNotes?: Partial<Record<string, string>>;
  /** Shown with this test’s times, when the grade above them comes from another test. */
  timesNote?: string;
  detailNotes?: Partial<Record<string, string>>;
  /** Apps timed in another version than the one most checks on the page used. */
  timedVersions?: {
    app: string;
    timed: string;
    checked: string;
    /** Most other checks come from its documentation. English pages say so in gradeNotes. */
    others?: "docs";
  }[];
  /** The edition we timed, for an app the page lists under another name. */
  timedAs?: Partial<Record<string, string>>;
  /**
   * An app that this extra test shares with a test of the page’s product. The
   * test’s other apps are graded on that test’s scale, job by job through this
   * app, so both tests need the same jobs and close times for this app.
   */
  linkThrough?: string;
  /** What translated pages say about the speed grades. English pages say it in gradeNotes. */
  translatedNotes?: readonly string[];
  /** Said about the original’s speed grade in reviews of apps we didn’t time. */
  untimedReviewNote?: string;
  originalReviewNote?: string;
  originalReviewExtra?: Record<string, string>;
  /** Apps whose times we show without a grade. Their times still count as the fastest. */
  timesOnly?: readonly string[];
  /** Jobs whose times we show without a grade, because an app didn’t finish them. */
  ungradedTasks?: readonly string[];
  /** Apps timed in a session of their own, so their rounds have their own numbers. */
  ownSession?: readonly string[];
  plannedRounds?: 5 | 7;
  /** Jobs with additional consecutive rounds for only some apps. */
  extendedTasks?: readonly string[];
  runs: {
    app: string;
    tasks: {
      task: string;
      ms: number[];
      attempts?: number;
      /**
       * The round each time is from. A repeat of one round takes that round’s
       * number, and a new round keeps its own. A speed grade needs all of them.
       */
      rounds?: number[];
      /**
       * Rounds this app lost to something outside the test, such as new mail
       * arriving. They have no time, and the other apps’ times still count.
       */
      voided?: number[];
      /**
       * Rounds where we stopped recording before the result appeared. Their
       * time is how long we watched, so the real one is longer.
       */
      moreThan?: number[];
      /** Number of timed actions in the job. Defaults to one. */
      actions?: 1 | 2 | 3 | 4 | 5 | 7 | 8 | 10 | 20 | 24;
      /**
       * A wait our timer misses in every round, or counts though the app is
       * ready (negative). It counts in the grade, and the page shows the
       * measured times.
       */
      addedMs?: number;
    }[];
  }[];
  images: { app?: string; src: string; alt: string; caption?: string }[];
};
export type Feedback = {
  name: string;
  period: string;
  sources: {
    label: string;
    counts: [number, number, number];
    reviewYears?: string;
    /** Passed the last check, so a page can show its count without a grade. */
    finalCheck?: boolean;
  }[];
  bugReports?: Record<string, number>;
  love?: string;
  miss?: string;
  takeaway?: string;
  quotes?: { text: string; source: string; href: string; emphasis?: string }[];
  href?: string | undefined;
};
export type Fieldwork = {
  grid?: FeatureGrid;
  trial?: Trial | undefined;
  additionalTrials?: Trial[];
  feedback?: Feedback[];
};

// File checks and screenshots can be available without any eligible measurements.
export function hasGuideTimings(trial?: Trial) {
  return Boolean(trial?.runs.length);
}

// A guide can use a separate feature matrix with more apps than the timed pair.
export function trialNames(fieldwork?: Fieldwork) {
  if (fieldwork?.trial?.fullGroup)
    return fieldwork.trial.runs.map(({ app }) => app);
  return (
    fieldwork?.grid?.apps ?? fieldwork?.trial?.runs.map((run) => run.app) ?? []
  );
}

export function primaryTimingNames(fieldwork?: Fieldwork) {
  const names = trialNames(fieldwork);
  const extra = fieldwork?.additionalTrials;
  if (!extra?.length) return names;
  return names.filter(
    (name) =>
      performanceReading(name, fieldwork?.trial) ||
      !extra.some((trial) => performanceReading(name, trial)),
  );
}

type Measurement = Trial["runs"][number]["tasks"][number];

/** A wait shorter than this, in every app, is too quick to show or grade. */
const quickMs = 1000;

type Series = Pick<Measurement, "ms" | "rounds">;
/** Without numbers, the times are in the order of their rounds. */
const roundsOf = ({ ms, rounds }: Series) => [
  ...(rounds ?? ms.map((_, i) => i + 1)),
];
const everyRound = (series: readonly Series[]) => [
  ...new Set(series.flatMap(roundsOf)),
];
/** Each app’s median without one round. It needs two times, so shorter ones stay. */
const mediansWithout = (series: readonly Series[], left?: number) =>
  series.map((item) => {
    const rounds = roundsOf(item);
    return medianMs(
      left === undefined || item.ms.length < 3
        ? item.ms
        : item.ms.filter((_, i) => rounds.at(i) !== left),
    );
  });

/** The extra wait an app gets full credit for, for each action. */
const allowanceMs = 100;

/** Whether a task takes at least one app a second, with every round and without each. */
const secondLong = (series: readonly Series[]) =>
  [undefined, ...everyRound(series)].map((left) =>
    mediansWithout(series, left).some((ms) => ms >= quickMs),
  );

/** Whether a task takes at least one app a second, whichever round we leave out. */
const slowEnough = (series: readonly Series[]) =>
  secondLong(series).every(Boolean);

/**
 * Leaves out the tasks that take every app less than a second, or that would if
 * we dropped one round. It’s undefined when that was every task, so a page has
 * nothing left to show.
 */
export function withoutQuickTasks(trial: Trial): Trial | undefined {
  if (!hasGuideTimings(trial)) return trial;
  const all = trial.runs.flatMap(({ tasks }) => tasks.filter(validSeries));
  const runs = trial.runs.flatMap((run) => {
    const tasks = run.tasks.filter(({ task }) =>
      slowEnough(all.filter((entry) => entry.task.trim() === task.trim())),
    );
    return tasks.length ? [{ ...run, tasks }] : [];
  });
  return runs.length ? { ...trial, runs } : undefined;
}

/** The valid rounds of every task that all the named apps ran. */
function matchedSeries(names: readonly string[], trial: Trial) {
  if (names.length < 2 || new Set(names).size !== names.length) return [];
  const tasks = names.map((name) => {
    const runs = trial.runs.filter((run) => run.app === name);
    return runs.length === 1 ? runs[0]?.tasks : undefined;
  });
  return (tasks[0] ?? []).flatMap(({ task, actions = 1 }) => {
    if (!task.trim() || trial.ungradedTasks?.includes(task.trim())) return [];
    const series = tasks.flatMap((list) => {
      const matches = list?.filter(
        (entry) => entry.task.trim() === task.trim(),
      );
      const entry = matches?.length === 1 ? matches[0] : undefined;
      return entry &&
        entry.ms.length >= 3 &&
        validSeries(entry) &&
        (entry.actions ?? 1) === actions
        ? [entry]
        : [];
    });
    return series.length === names.length ? [{ task, actions, series }] : [];
  });
}

export function matchedTasks(names: readonly string[], trial: Trial) {
  return matchedSeries(names, trial).map(({ task, series }) => ({
    task,
    values: mediansWithout(series),
  }));
}

const hasTask = (tasks: readonly Measurement[], task: string) =>
  tasks.some((entry) => entry.task.trim() === task);

/** Every task that counts toward a grade, once each, with the apps that ran it. */
export function gradedTasks(
  names: readonly string[],
  trial: Trial,
  extras: readonly Trial[] = [],
) {
  const rows = gradedTrials(trial, extras).flatMap((item) => {
    const runs = withoutQuickTasks(item)?.runs ?? [];
    const tasks = new Set(
      runs.flatMap((run) => run.tasks.map(({ task }) => task.trim())),
    );
    // A page can list apps we never timed, and an app can skip a task. The ones
    // that ran it still compare.
    return [...tasks].flatMap((task) => {
      const apps = names.filter((name) =>
        runs.some((run) => run.app === name && hasTask(run.tasks, task)),
      );
      return matchedSeries(apps, { ...item, runs })
        .filter((row) => row.task.trim() === task)
        .map((row) => ({
          ...row,
          names: apps,
          values: mediansWithout(row.series),
        }));
    });
  });
  const tasks = rows.map(({ task }) => task.trim());
  return rows.filter((row, i) => tasks.indexOf(row.task.trim()) === i);
}
const gradedTrials = (trial: Trial, extras: readonly Trial[]) => [
  trial,
  ...extras.filter((extra) => extra.graded),
];

export function separateTestExtras(trial: Trial, extras: readonly Trial[]) {
  const main = new Set(trial.runs.map((run) => run.app));
  return extras.filter(
    (extra) =>
      extra.graded &&
      (extra.apart || extra.runs.some((run) => !main.has(run.app))),
  );
}

/** The fewest different shared tasks that earn a grade. Each needs three valid runs. */
const fewestTasks = 3;

type GradedTask = Pick<
  ReturnType<typeof gradedTasks>[number],
  "names" | "actions" | "values" | "series"
>;

function ratiosFor(names: readonly string[], rows: readonly GradedTask[]) {
  return names.map((name) => {
    const ratios = rows.flatMap(({ names: apps, actions, values, series }) => {
      if (!apps.includes(name)) return [];
      const times = values.map((ms, i) => ms + (series.at(i)?.addedMs ?? 0));
      const time = times.at(apps.indexOf(name));
      if (time === undefined) throw new Error("Missing matched time");
      const fullCredit = Math.min(...times) + allowanceMs * actions;
      return [Math.max(1, time / fullCredit)];
    });
    // Apps are compared on the same tasks, so one that skipped any stays ungraded.
    if (ratios.length < Math.max(fewestTasks, rows.length)) return null;
    return geometricMean(ratios);
  });
}

/**
 * How each app’s times compare with full credit, over all the graded tasks. The
 * first tenth of a second behind the fastest app is free.
 */
export function speedRatios(
  names: readonly string[],
  trial?: Trial,
  extras: readonly Trial[] = [],
) {
  if (!trial || trial.unranked) return names.map(() => null);
  const separate = separateTestExtras(trial, extras);
  const pooled = extras.filter(
    (extra) => extra.graded && !separate.includes(extra),
  );
  // The main test scores with its pooled extras. A separate test scores its own
  // apps, and an app takes the first test that grades it.
  const perTrial = [
    gradedTasks(names, trial, pooled),
    ...separate.map((item) => gradedTasks(names, item)),
  ].map((rows) => ratiosFor(names, rows));
  return names.map((name, i) =>
    trial.timesOnly?.includes(name)
      ? null
      : (perTrial.map((ratios) => ratios[i]).find((r) => r !== null) ?? null),
  );
}

// Drops the last few digits, so a score of exactly 88 isn’t 87.99999999999999.
const scoreFor = (ratio: number) => Number((100 / ratio).toFixed(11));

/** A round number is the whole number in the run log, and every time has its own. */
const numbered = ({ ms, rounds = [], voided = [] }: Measurement) =>
  rounds.length === ms.length &&
  new Set([...rounds, ...voided]).size === ms.length + voided.length &&
  [...rounds, ...voided].every((round) => Number.isInteger(round) && round > 0);
const sortedRounds = (entry: Measurement) =>
  [...roundsOf(entry), ...(entry.voided ?? [])].sort((a, b) => a - b).join();

/**
 * Leaving out a round means the same round for every app, so each time has to
 * say which round it’s from. This looks at every recorded task before we choose
 * the ones that count, so a mistake can’t make a task disappear. We never guess.
 */
function checkRounds({
  runs,
  ownSession = [],
  plannedRounds,
  extendedTasks = [],
}: Trial) {
  if (new Set(runs.map(({ app }) => app)).size !== runs.length)
    throw new Error("An app is listed twice");
  const tasks = new Set(
    runs.flatMap((run) => run.tasks.map(({ task }) => task.trim())),
  );
  for (const task of tasks) {
    const entries = runs.map((run) =>
      run.tasks.filter((entry) => entry.task.trim() === task),
    );
    const series = entries.flat();
    const together = runs.flatMap(({ app }, i) =>
      ownSession.includes(app) ? [] : (entries[i] ?? []),
    );
    const same = (of: (entry: Measurement) => unknown) =>
      new Set(series.map(of)).size === 1;
    const extended = !plannedRounds && extendedTasks.includes(task);
    const problem =
      !task || entries.some(({ length }) => length > 1)
        ? "Unclear task name"
        : !series.every(validSeries)
          ? "Invalid times"
          : !series.every(numbered)
            ? "Missing round numbers"
            : (
                  extended
                    ? !series.every(
                        (entry) =>
                          sortedRounds(entry) ===
                          entry.ms.map((_, i) => i + 1).join(),
                      )
                    : new Set(together.map(sortedRounds)).size > 1
                )
              ? "Apps ran different rounds"
              : !series.every(({ ms }) =>
                    plannedRounds
                      ? ms.length === plannedRounds
                      : ms.length >= 3 && ms.length <= (extended ? 7 : 6),
                  )
                ? plannedRounds
                  ? `Needs all ${plannedRounds === 5 ? "five" : "seven"} planned rounds`
                  : extended
                    ? "Needs three to seven rounds"
                    : "Needs three to six rounds"
                : !same(({ actions = 1 }) => actions)
                  ? "Apps repeated a task a different number of times"
                  : new Set(secondLong(series)).size > 1
                    ? "Too close to a second, so time the harder version"
                    : undefined;
    if (problem) throw new Error(problem + ": " + task);
  }
}

/** Points either side of a letter’s cutoff where we check every round’s effect. */
const closeCall = 2;

export type SpeedScore = {
  score: number;
  /** Set when leaving out one round would change the letter. */
  range?: ScoreRange;
};

/** One scale’s scores, and the same scores again without each round in turn. */
type TestScores = {
  now: (number | null)[];
  without: (number | null)[][];
  /** The test each app’s times come from: this one, or one linked to it. */
  from: Trial[];
};

/** A linked test’s apps that join another test’s scale, and its times by job. */
type Join = {
  via: string;
  apps: string[];
  test: Trial;
  jobs: Map<string, ReturnType<typeof matchedSeries>[number]>;
};

/** What each app’s times come to in one job, with anything added to them. */
const jobTimes = (series: GradedTask["series"], left?: number) =>
  mediansWithout(series, left).map(
    (ms, i) => ms + (series.at(i)?.addedMs ?? 0),
  );

/** How far the shared app’s time in a job can differ between linked tests. */
const sharedDrift = 0.15;

/**
 * The linked apps a test adds to another test. Both tests need the same jobs,
 * because each job is moved onto the other test’s scale through the app they
 * share.
 */
function joinFor(
  via: string,
  apps: string[],
  linked: { test: Trial; rows: { task: string }[] },
  anchor: { test: Trial; rows: (GradedTask & { task: string })[] },
): Join {
  const [ours, theirs] = [anchor.test.platform, linked.test.platform];
  if (ours && theirs && ours !== theirs)
    throw new Error("A linked test needs the same kind of computer: " + via);
  const matched = matchedSeries([via, ...apps], linked.test);
  const jobs = new Map(matched.map((job) => [job.task.trim(), job]));
  const wanted = new Set(anchor.rows.map(({ task }) => task.trim()));
  const missing =
    anchor.rows.find(
      ({ task, actions }) => jobs.get(task.trim())?.actions !== actions,
    ) ?? linked.rows.find(({ task }) => !wanted.has(task.trim()));
  if (missing)
    throw new Error("A linked test needs the same jobs: " + missing.task);
  for (const row of anchor.rows) {
    const before = jobTimes(row.series).at(row.names.indexOf(via)) ?? 0;
    const after = jobTimes(jobs.get(row.task.trim())?.series ?? []).at(0) ?? 0;
    if (Math.abs(after / before - 1) > sharedDrift)
      throw new Error("The shared app’s time moved too far: " + row.task);
  }
  return { via, apps, test: linked.test, jobs };
}

/**
 * A test’s jobs with the linked apps added. In each job, an app’s time is scaled
 * by how the shared app’s times in the two tests compare.
 */
function joinedRows(
  rows: (GradedTask & { task: string })[],
  joins: Join[],
  /** A round to leave out, of the test itself (0) or of a linked one. */
  left?: { test: number; round: number },
): GradedTask[] {
  const without = (test: number) =>
    left?.test === test ? left.round : undefined;
  return rows.map((row) => {
    const values = mediansWithout(row.series, without(0));
    const added = joins.flatMap(({ via, apps, jobs }, i) => {
      const job = jobs.get(row.task.trim());
      const here = jobTimes(row.series, without(0)).at(row.names.indexOf(via));
      if (!job || here === undefined) throw new Error("Missing linked time");
      const [shared, ...times] = jobTimes(job.series, without(i + 1));
      return apps.map((app, j) => {
        const series = job.series.at(j + 1);
        const time = times.at(j);
        if (!series || time === undefined || !shared)
          throw new Error("Missing linked time");
        return {
          app,
          ms: (time * here) / shared,
          series: { ...series, addedMs: 0 },
        };
      });
    });
    return {
      actions: row.actions,
      names: [...row.names, ...added.map(({ app }) => app)],
      values: [...values, ...added.map(({ ms }) => ms)],
      series: [...row.series, ...added.map(({ series }) => series)],
    };
  });
}

/**
 * Every unlinked test’s scores, the ones an app takes first at the front. A
 * linked test’s apps join the first unlinked test that grades the app they
 * share, job by job, and all of them are scored together.
 */
function testScores(
  names: readonly string[],
  trial: Trial,
  extras: readonly Trial[],
  original: string | undefined,
): TestScores[] {
  const separate = separateTestExtras(trial, extras);
  const pooled = extras.filter(
    (extra) => extra.graded && !separate.includes(extra),
  );
  const hasOriginal = (test: Trial) =>
    test.runs.some(({ app }) => app === original);
  const scoresFrom = (ratios: (number | null)[]) =>
    ratios.map((ratio) => (ratio === null ? null : scoreFor(ratio)));
  const all = [
    { test: trial, rows: gradedTasks(names, trial, pooled) },
    ...separate.map((test) => ({ test, rows: gradedTasks(names, test) })),
  ].map((item) => ({ ...item, ratios: ratiosFor(names, item.rows) }));
  const unlinked = all
    .filter(({ test }) => !test.linkThrough)
    .sort((a, b) => Number(hasOriginal(b.test)) - Number(hasOriginal(a.test)));
  const taken = new Set(
    names.filter((_, i) => unlinked.some(({ ratios }) => ratios[i] != null)),
  );
  const joins = unlinked.map((): Join[] => []);
  for (const linked of all) {
    const via = linked.test.linkThrough;
    if (!via) continue;
    const shared = names.indexOf(via);
    const at = unlinked.findIndex(({ ratios }) => ratios[shared] != null);
    if (at < 0) continue;
    const anchor = unlinked.at(at);
    const group = joins.at(at);
    const apps = names.filter(
      (name, i) => !taken.has(name) && linked.ratios[i] != null,
    );
    if (!anchor || !group || linked.ratios[shared] == null || !apps.length)
      continue;
    group.push(joinFor(via, apps, linked, anchor));
    apps.forEach((app) => taken.add(app));
  }
  return unlinked.map(({ test: own, rows }, i) => {
    const linked = joins[i] ?? [];
    const scores = (left?: { test: number; round: number }) =>
      scoresFrom(ratiosFor(names, joinedRows(rows, linked, left)));
    const series = [
      rows.flatMap((row) => row.series),
      ...linked.map(({ jobs }) => [...jobs.values()].flatMap((j) => j.series)),
    ];
    return {
      now: scores(),
      without: series.flatMap((list, test) =>
        everyRound(list).map((round) => scores({ test, round })),
      ),
      from: names.map(
        (name) => linked.find((join) => join.apps.includes(name))?.test ?? own,
      ),
    };
  });
}

/** The test behind each app’s speed grade, chosen the way speedScores does. */
export function gradingTests(
  names: readonly string[],
  trial?: Trial,
  extras: readonly Trial[] = [],
  original?: string,
): (Trial | undefined)[] {
  if (!trial || trial.unranked) return names.map(() => undefined);
  const tests = testScores(names, trial, extras, original);
  return names.map(
    (_, i) => tests.find((item) => item.now[i] != null)?.from[i],
  );
}

/**
 * Apps whose grade comes from a second test that nothing ties to the first, so
 * one column of grades would mix two scales.
 */
export function unlinkedSpeeds(
  names: readonly string[],
  trial?: Trial,
  extras: readonly Trial[] = [],
  original?: string,
): string[] {
  if (!trial || trial.unranked) return [];
  const tests = testScores(names, trial, extras, original);
  const from = names.map((name, i) =>
    trial.timesOnly?.includes(name)
      ? -1
      : tests.findIndex((test) => test.now[i] != null),
  );
  const first = Math.min(...from.filter((index) => index >= 0));
  return names.filter((_, i) => {
    const index = from[i] ?? -1;
    return index > first;
  });
}

/**
 * Each app’s speed score. Near a cutoff, we work it out again without each round
 * in turn, for every app and task at once. The tasks themselves stay the same.
 * An app that skipped a graded task gets no score, and the others keep the task.
 */
export function speedScores(
  names: readonly string[],
  trial?: Trial,
  extras: readonly Trial[] = [],
  /** The product the page is about, by the name its tests use. */
  original?: string,
): (SpeedScore | null)[] {
  if (!trial || trial.unranked) return names.map(() => null);
  gradedTrials(trial, extras).forEach(checkRounds);
  // The main test scores with its pooled extras. A separate test scores its own
  // apps, and an app takes the first test that grades it, so a test against
  // another app never changes the first test's scores. Tests with the page's
  // own product come first: its grade answers the question the page asks.
  const tests = testScores(names, trial, extras, original);
  return names.map((name, i) => {
    if (trial.timesOnly?.includes(name)) return null;
    const test = tests.find((item) => item.now[i] != null);
    const score = test?.now[i];
    if (!test || score == null) return null;
    const near = letterCutoffs.some(
      (cutoff) => Math.abs(score - cutoff) <= closeCall,
    );
    const without = test.without.flatMap((scores) => scores[i] ?? []);
    return near &&
      without.some((other) => letterGrade(other) !== letterGrade(score))
      ? { score, range: [Math.min(...without), Math.max(...without)] }
      : { score };
  });
}

const milliseconds = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 2,
});

// Match on the recorded task, never on the shorter display label.
const labels: Partial<Record<string, string>> = {
  "Change C6 and download a workbook copy": "Edit C6 and download a copy",
  "Paste, fill eight totals and verify 54 copied cells":
    "Paste, fill and verify 54 cells",
  "Paste the table and fill eight totals": "Paste and fill eight totals",
  "Edit the heading and export via File menu": "Edit and export via File",
  "Edit the heading and export via menu search":
    "Edit and export via menu search",
  "Edit the heading and download a Word copy": "Edit and download a Word copy",
  "Select slide two and download a PDF copy":
    "Select slide two and download PDF",
  "Create a web presentation and verify the reloaded slide":
    "Create, reload and verify a slide",
  "Open the signed-out timeline and display a memo":
    "Open a memo while signed out",
  "Restart Zen until the sidebar pin returns": "Restore a pin on restart",
  "Export a separate Atomic template to 16-bit PNG":
    "Export Atomic as 16-bit PNG",
  "Import a UV tile, paint one stroke and export maps":
    "Import, paint and export maps",
  "Draw a rectangle and circle, then save DXF": "Draw two shapes and save DXF",
  "Open Sample Plate, save SC and export STL": "Open, save SC and export STL",
};

/** Marks a time that only says how long we watched. */
export const overSign = ({ moreThan, ...series }: Measurement, i: number) =>
  moreThan?.includes(roundsOf(series)[i] ?? 0) ? "> " : "";

function sampleCount({ ms, attempts }: Measurement) {
  return attempts === undefined
    ? ms.length + " " + (ms.length === 1 ? copy.run : copy.runs)
    : [
        ms.length,
        copy.of,
        attempts,
        attempts === 1 ? copy.validatedOne : copy.validated,
      ].join(" ");
}

function joinNames(items: readonly string[]) {
  if (items.length <= 1) return items[0] ?? "";
  return items.slice(0, -1).join(", ") + " and " + items.at(-1);
}

const platformPhrase: Record<
  NonNullable<Trial["platform"]>,
  [string, string]
> = {
  mac: ["on a Mac", "the Mac"],
  linux: ["on Linux", "Linux"],
};

export function separateTests(
  trial: Trial,
  extras: Trial[],
  /** As in speedScores. */
  original?: string,
) {
  const separate = separateTestExtras(trial, extras);
  if (!separate.length || trial.noSeparateNote) return null;
  if (trial.separateGradeSources) {
    const { shared, other, extra, sentence } = trial.separateGradeSources;
    return {
      shared,
      other,
      extra,
      sentence:
        sentence ??
        `We graded ${extra} for speed against ${shared}. ${shared} keeps its grade from the ${other} test. The two grades can’t be compared directly.`,
    };
  }
  const graded = separate.filter(
    (extra) =>
      !extra.apart ||
      extra.runs.some(({ app }) => trial.runs.some((run) => run.app === app)),
  );
  if (!graded.length) return null;
  const mainApps = trial.runs
    .map((r) => r.app)
    .filter((app) => !trial.timesOnly?.includes(app));
  const mainSet = new Set(trial.runs.map((r) => r.app));
  const extraApps = [
    ...new Set(
      graded.flatMap((t) =>
        t.runs
          .map((r) => r.app)
          .filter((app) => !mainSet.has(app) && !t.timesOnly?.includes(app)),
      ),
    ),
  ];
  const first = mainApps.at(0);
  if (!first || !extraApps.length) return null;
  // The separate test with the page's product, when the main one lacks it.
  // speedScores takes the shared apps' grades from there.
  const direct =
    original && !mainSet.has(original)
      ? graded.find((t) => t.runs.some((r) => r.app === original))
      : undefined;
  const sharedApps = mainApps.filter((name) =>
    (direct ? [direct] : graded).some((t) =>
      t.runs.some((r) => r.app === name),
    ),
  );
  const shared = sharedApps.at(0);
  const other = direct
    ? original
    : mainApps.find((name) => !sharedApps.includes(name));
  const count = 1 + graded.length;
  const countWord = count === 2 ? "two" : count === 3 ? "three" : String(count);
  const link = graded.at(0)?.linkThrough;
  const scale = original && mainSet.has(original) ? original : first;
  if (link && graded.every((test) => test.linkThrough === link)) {
    const extra = joinNames(extraApps);
    return {
      shared: link,
      other: scale,
      extra,
      linked: true,
      sentence: `Speed grades here come from ${countWord} tests. ${link} ran in both, and we used it to put ${extra} on the same scale as the ${scale} test. This assumes ${extra} and ${link} would differ by as much on those jobs.`,
    };
  }
  const mainPlatform = trial.platform;
  const extraPlatforms = [
    ...new Set(graded.map((t) => t.platform).filter(Boolean)),
  ];
  const extraPlatform =
    extraPlatforms.length === 1 ? extraPlatforms[0] : undefined;
  const gradedOn = direct ? direct.platform : mainPlatform;
  const verb = extraApps.length === 1 ? "was" : "were";
  let detail: string;
  if (mainPlatform && extraPlatform && mainPlatform !== extraPlatform) {
    const [mainOn] = platformPhrase[mainPlatform];
    const [extraOn] = platformPhrase[extraPlatform];
    const bridge =
      sharedApps.length && gradedOn
        ? ` ${joinNames(sharedApps)} ran in ${count === 2 ? "both" : "more than one test"}, and ${sharedApps.length === 1 ? "its grade comes" : "their grades come"} from ${platformPhrase[gradedOn][1]}.`
        : "";
    detail = `${joinNames(extraApps)} ${verb} tested ${extraOn}, ${joinNames(mainApps)} ${mainOn}.${bridge}`;
  } else if (shared && other) {
    detail = `${shared} appears in ${count === 2 ? "both tests" : "more than one test"}; its grade comes from the one with ${other}.`;
  } else {
    detail = `${joinNames(extraApps)} ${verb} timed separately from ${joinNames(mainApps)}.`;
  }
  return {
    shared: shared ?? first,
    other: other ?? first,
    extra: joinNames(extraApps),
    sentence: `Speed grades here come from ${countWord} separate tests, so they can’t all be compared with each other. ${detail}`,
  };
}

export function MeasurementsDownload({
  fieldwork,
  slug,
}: {
  fieldwork: Fieldwork;
  slug: string;
}) {
  const t = useT();
  const severalTests =
    !!fieldwork.trial &&
    separateTestExtras(fieldwork.trial, fieldwork.additionalTrials ?? [])
      .length > 0;
  const data = [fieldwork.trial, ...(fieldwork.additionalTrials ?? [])].flatMap(
    (trial) =>
      trial?.runs.flatMap((run) =>
        run.tasks
          .filter(validSeries)
          .flatMap((entry) =>
            entry.ms.map((time, i) => [
              severalTests
                ? trial.runs.map((r) => r.app).join(" and ")
                : (trial.metric ?? copy.timing),
              run.app,
              entry.task,
              i + 1,
              overSign(entry, i) + time,
            ]),
          ),
      ) ?? [],
  );
  if (!data.length) return null;
  const csv = [["Study", "App", "Task", "Observation", "Milliseconds"], ...data]
    .map((row) =>
      row
        .map((value) => '"' + String(value).replaceAll('"', '""') + '"')
        .join(","),
    )
    .join("\r\n");
  return (
    <a
      download={slug + "-measurements.csv"}
      href={"data:text/csv;charset=utf-8," + encodeURIComponent(csv)}
    >
      {t("guideSections.downloadMeasurements", { count: data.length })}
    </a>
  );
}

export function timingNotes(trial: Trial, summary: string) {
  const notes = trial.runs.flatMap(({ app }) => [
    trial.gradeNotes?.[app],
    trial.detailNotes?.[app],
  ]);
  return [...new Set(notes)].filter(
    (note): note is string => !!note && !summary.includes(note),
  );
}

export function ApartGrades({ trial }: { trial: Trial }) {
  const apps = trial.runs.map((r) => r.app);
  const scores = speedScores(apps, trial);
  const t = useT();
  const list = (
    <ul className="m-0 mb-4 flex list-none flex-wrap gap-x-6 gap-y-2 p-0 text-sm">
      {apps.map((app, i) => (
        <li key={app} className="flex items-baseline gap-2">
          {app}
          <Grade value={scores[i]?.score ?? null} />
        </li>
      ))}
    </ul>
  );
  const retiming = apps.map((app) => retimingFor(trial, app)).find(Boolean);
  return retiming ? (
    <div>
      {list}
      <p className="mt-0 mb-4 text-sm text-[var(--b-text-secondary)]">
        {t(retimings[retiming].textKey)}
      </p>
    </div>
  ) : (
    list
  );
}

// App-specific pictures already appear in the app galleries.
export function TrialPictures({ trial }: { trial: Trial }) {
  const translate = useEvidenceLabel();
  return trial.images
    .filter((image) => !image.app && image.caption)
    .map((image) => (
      <figure key={image.src} className="m-0 space-y-2">
        <a href={image.src}>
          <img
            loading="lazy"
            decoding="async"
            className="w-full rounded-lg"
            src={image.src}
            alt={image.alt}
          />
        </a>
        <figcaption className="text-sm text-[var(--b-text-secondary)]">
          {translate(image.caption ?? "")} <PictureCredit src={image.src} />
        </figcaption>
      </figure>
    ));
}
export function WorkflowTrial({
  id = "performance",
  score,
  range,
  trial,
  names,
  taskLabels,
}: {
  taskLabels?: Record<string, string> | undefined;
  id?: string;
  trial: Trial;
  score?: number | null;
  range?: ScoreRange | undefined;
  names: readonly string[];
}) {
  const t = useT();
  const locale = useOptionalLocale()?.locale ?? "en-US";
  const english = locale === "en-US";
  const countText = (m: Measurement) =>
    english || m.attempts !== undefined
      ? sampleCount(m)
      : m.ms.length === 1
        ? t("guideSections.roundOne", { count: 1 })
        : t("guideSections.roundOther", { count: m.ms.length });
  if (!hasGuideTimings(trial))
    return (
      <div className="grid max-w-[68ch] gap-3 leading-relaxed">
        {trial.summary
          .split("\n\n")
          .filter(Boolean)
          .map((paragraph, index) => (
            <p key={index} className="m-0">
              <Highlights text={paragraph} />
            </p>
          ))}
        <p className="m-0 text-sm text-[var(--b-text-secondary)]">
          {trial.method}{" "}
          <a className="underline underline-offset-4" href={trial.source}>
            {t("guideSections.testDetails")}
          </a>
        </p>
      </div>
    );
  const rows = matchedTasks(names, trial);
  const samples = trial.runs.flatMap(({ app, tasks }) =>
    tasks.filter(validSeries).map((measurement) => ({ app, measurement })),
  );
  const separate = samples.filter(
    ({ app, measurement }) =>
      !names.includes(app) ||
      !rows.some((row) => row.task === measurement.task),
  );
  // The summary already explains the jobs we show without a grade.
  const extraTimes = separate.some(
    ({ measurement }) => !trial.ungradedTasks?.includes(measurement.task),
  );
  const missing = missingTimings(names, trial);
  const singleApp = trial.runs.length === 1;
  const scope = missing.length
    ? copy.missing +
      new Intl.ListFormat("en").format(missing) +
      "." +
      (!singleApp && separate.length > 1 ? " " + copy.independent : "")
    : copy.separate;
  const separateTime = (app: string, task: string) => {
    const same = separate.filter((item) => item.measurement.task === task);
    const times = taskTimes(
      same.map(({ measurement }) => medianMs(measurement.ms)),
      locale,
    );
    return times[same.findIndex((item) => item.app === app)];
  };
  const observations = separate.length > 0 && (
    <dl className="m-0">
      {separate.map(({ app, measurement }) => (
        <div
          key={app + measurement.task}
          className="grid items-center gap-1 border-t border-[var(--b-border-subtle)] py-3 md:grid-cols-[1fr_auto] md:gap-4"
        >
          <dt>
            {!singleApp && <span className="block font-medium">{app}</span>}
            <span
              className={
                singleApp
                  ? "font-medium"
                  : "text-sm text-[var(--b-text-secondary)]"
              }
            >
              {taskLabels?.[measurement.task] ??
                labels[measurement.task] ??
                measurement.task}
            </span>
          </dt>
          <dd className="m-0 flex flex-wrap items-baseline gap-x-3 tabular-nums md:flex-col md:items-end">
            <span>
              {separateTime(app, measurement.task)} {copy.median}
            </span>
            <span className="text-sm text-[var(--b-text-secondary)]">
              {countText(measurement)}
            </span>
          </dd>
        </div>
      ))}
    </dl>
  );
  return (
    <TimingSection
      id={id}
      score={score}
      range={range}
      heading={trial.metric}
      summary={
        singleApp || rows.length
          ? trial.summary
          : separate.length
            ? scope
            : copy.untimed
      }
      method={trial.source}
      more={
        <div className="text-sm leading-relaxed text-[var(--b-text-secondary)] lg:max-w-[75%]">
          {!singleApp &&
            (rows.length ? (
              <p>
                {trial.scope ?? (english ? copy.matched : t("speed.stepsOnly"))}
              </p>
            ) : (
              trial.summary
                .split("\n\n")
                .filter(Boolean)
                .map((paragraph, index) => (
                  <p key={index}>
                    <Highlights text={paragraph} />
                  </p>
                ))
            ))}
          {timingNotes(trial, trial.summary).map((note) => (
            <p key={note}>{note}</p>
          ))}
          <p>{trial.method}</p>
          {samples.map(({ app, measurement }) => (
            <p key={app + measurement.task}>
              <strong>{app}</strong> ·{" "}
              {taskLabels?.[measurement.task] ?? measurement.task} (
              {countText(measurement)})<br />
              {measurement.ms
                .map(
                  (t, i) =>
                    overSign(measurement, i) + milliseconds.format(t) + " ms",
                )
                .join(" · ")}
            </p>
          ))}
        </div>
      }
    >
      {trial.apart && <ApartGrades trial={trial} />}
      {rows.length > 0 && (
        <TimingChart names={[...names]} rows={rows} taskLabels={taskLabels} />
      )}
      {rows.length > 0 && extraTimes && (
        <p className="text-sm text-[var(--b-text-secondary)]">{copy.extra}</p>
      )}
      {observations}
      <TrialPictures trial={trial} />
      {singleApp && missing.length > 0 && (
        <p className="text-sm text-[var(--b-text-secondary)]">{scope}</p>
      )}
    </TimingSection>
  );
}

const copy = {
  timing: "Performance comparison",
  matched:
    "These times cover only the steps shown. Small differences may reflect background activity.",
  extra:
    "These extra tasks weren’t timed under matching conditions in every app.",
  separate:
    "No task has three valid runs in every app. The medians below come from separate tests.",
  independent:
    "Each median covers a separate test. Times can’t be compared across apps.",
  missing: "No comparable timing for ",
  untimed: "No reliable timings are available for this comparison.",
  run: "run",
  runs: "runs",
  median: "median",
  of: "of",
  validated: "attempts verified",
  validatedOne: "attempt verified",
};
