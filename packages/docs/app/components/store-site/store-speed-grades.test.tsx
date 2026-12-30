import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { expect, it } from "vitest";

import {
  gradedTasks,
  matchedTasks,
  speedRatios,
  speedScores,
  withoutQuickTasks,
  WorkflowTrial,
  type Trial,
} from "./store-fieldwork";
import { gradePanels } from "./store-grade-preview";
import { borderlineNote, gradeText } from "./store-scoring";

type Rounds = readonly number[];
type Job = {
  /** Which rounds the times are from. In order from the first, if it’s not here. */
  rounds?: number[];
  /** Seconds. One number stands for three steady rounds. */
  times: Partial<Record<string, number | Rounds>>;
  actions?: NonNullable<Tasks[number]["actions"]>;
};
const rounds = (time: number | Rounds) =>
  (typeof time === "number" ? [time, time, time] : time).map((s) => s * 1000);

/** Every number in these trials is made up. */
function trialOf(jobs: readonly Job[]): Trial {
  const apps = [...new Set(jobs.flatMap(({ times }) => Object.keys(times)))];
  return {
    summary: "",
    method: "",
    source: "",
    images: [],
    runs: apps.map((app) => ({
      app,
      tasks: jobs.flatMap(({ times, actions, rounds: from }, i) => {
        const time = times[app];
        return time === undefined
          ? []
          : [
              {
                task: "Job " + i,
                ms: rounds(time),
                rounds: from ?? rounds(time).map((_, n) => n + 1),
                ...(actions && { actions }),
              },
            ];
      }),
    })),
  };
}
const pair = (
  fast: number | Rounds,
  slow: number | Rounds,
  actions?: NonNullable<Tasks[number]["actions"]>,
) =>
  ({ times: { Fast: fast, Slow: slow }, ...(actions && { actions }) }) as Job;
type Tasks = Trial["runs"][number]["tasks"];
const names = ["Fast", "Slow"];
const three = (job: Job) => trialOf([job, job, job]);

it.each([
  { fast: 0.06, slow: 1, credit: 16 },
  { fast: 1, slow: 1.3, credit: 84.62 },
  { fast: 40, slow: 100, credit: 40.1 },
  { fast: 1, slow: 1.1, credit: 100 },
])(
  "gives $slow s against $fast s a credit of $credit",
  ({ fast, slow, credit }) => {
    // Three equal jobs, so the score is the credit for one of them.
    expect(speedScores(names, three(pair(fast, slow)))).toEqual([
      { score: 100 },
      { score: expect.closeTo(credit, 2) },
    ]);
  },
);

it("grades an app from a second graded test without changing the first test's scores", () => {
  const all = ["Fast", "Slow", "Third"];
  const main = three(pair(0.8, 3.6));
  expect(speedScores(all, main)).toEqual([
    { score: 100 },
    { score: expect.closeTo(25, 10) },
    null,
  ]);
  const extra: Trial = {
    ...trialOf([
      { times: { Fast: 0.8, Third: 3.6 } },
      { times: { Fast: 0.8, Third: 3.6 } },
      { times: { Fast: 0.8, Third: 3.6 } },
    ]),
    graded: true,
  };
  expect(speedScores(all, main, [extra])).toEqual([
    { score: 100 },
    { score: expect.closeTo(25, 10) },
    { score: expect.closeTo(25, 10) },
  ]);
  expect(speedRatios(all, main, [extra])).toEqual([
    1,
    expect.closeTo(4, 10),
    expect.closeTo(4, 10),
  ]);
});

it.each([
  [0.05, 0.1],
  [0.4, 0.5],
  [0.999, 0.999],
])("leaves out a job that takes %s s and %s s", (fast, slow) => {
  const trial = three(pair(fast, slow));
  expect(withoutQuickTasks(trial)).toBeUndefined();
  expect(gradedTasks(names, trial)).toEqual([]);
  expect(speedScores(names, trial)).toEqual([null, null]);
});

const mixed = [
  pair(0.05, 0.1),
  pair(0.4, 0.5),
  pair(0.06, 1),
  pair(1, 1.3),
  pair(40, 100),
];

it("gives quick jobs no credit beside slower ones", () => {
  const trial = trialOf(mixed);
  expect(speedScores(names, trial)).toEqual([
    { score: 100 },
    { score: expect.closeTo(37.86, 2) },
  ]);
  const shown = withoutQuickTasks(trial);
  expect(shown && matchedTasks(names, shown).map(({ task }) => task)).toEqual([
    "Job 2",
    "Job 3",
    "Job 4",
  ]);
  // Fewer than three jobs left, so there’s no score.
  expect(speedScores(names, trialOf(mixed.slice(0, 4)))).toEqual([null, null]);
});

it("keeps a quick job that takes another app more than a second", () => {
  const job = { times: { Fast: 0.4, Slow: 0.5, Third: 1.2 } };
  const all = ["Fast", "Slow", "Third"];
  expect(speedScores(all, three(job))).toEqual([
    { score: 100 },
    { score: 100 },
    { score: expect.closeTo(41.67, 2) },
  ]);
  // The whole group decides, even on a page that shows only two of the apps.
  expect(gradedTasks(names, three(job))).toHaveLength(3);
});

it("leaves out a job that one round alone keeps over a second", () => {
  const steady = [pair(1, 1.3), pair(2, 2.5)];
  const job = pair(0.5, [0.98, 1, 1.02]);
  expect(withoutQuickTasks(trialOf([job]))).toBeUndefined();
  // oracle-change: A grade needs the job’s planned harder version, so it never just disappears.
  expect(() => speedScores(names, trialOf([job, ...steady]))).toThrow(
    "Too close to a second, so time the harder version: Job 0",
  );
  // Every app loses the same round, so another app can still keep the job.
  const kept = pair([1.2, 1.01, 0.97], [0.97, 1.01, 1.2]);
  expect(gradedTasks(names, trialOf([kept]))).toHaveLength(1);
  // Two runs are too few to leave one out.
  expect(withoutQuickTasks(trialOf([pair(0.5, [0.9, 1.2])]))).toBeDefined();
});

it("grades the timed apps on a page that lists others", () => {
  const trial = trialOf([pair(1, 2.2), pair(2, 4.2), pair(3, 6.2)]);
  expect(speedScores(["Fast", "Untimed", "Slow"], trial)).toEqual([
    { score: 100 },
    null,
    { score: expect.closeTo(50, 10) },
  ]);
  // One that skipped a graded task still gets nothing.
  const extra = trialOf([{ times: { Fast: 1, Slow: 1, Third: 1 } }]);
  const third = {
    ...trial,
    runs: [
      ...trial.runs,
      { app: "Third", tasks: extra.runs[2]?.tasks.slice(0, 1) ?? [] },
    ],
  };
  const all = ["Fast", "Slow", "Third"];
  // oracle-change: The skipped jobs stay for the two apps that ran them, so those keep their grades.
  expect(gradedTasks(all, third)).toHaveLength(3);
  expect(speedScores(all, third)).toEqual([
    { score: 100 },
    { score: expect.closeTo(50, 10) },
    null,
  ]);
});

it("allows a tenth of a second for each repeated action", () => {
  expect(speedScores(names, three(pair(0.8, 6.4, 8)))).toEqual([
    { score: 100 },
    { score: expect.closeTo(25, 10) },
  ]);
  expect(speedScores(names, three(pair(0.8, 1.6, 8)))).toEqual([
    { score: 100 },
    { score: 100 },
  ]);
  expect(withoutQuickTasks(three(pair(0.4, 0.8, 8)))).toBeUndefined();
  // Every repeat count gets the same tenth of a second per action.
  for (const actions of [4, 5, 7, 8, 10, 20, 24] as const) {
    expect(
      speedScores(names, three(pair(0.8, 4 * (0.8 + actions / 10), actions))),
    ).toEqual([{ score: 100 }, { score: expect.closeTo(25, 10) }]);
    expect(
      speedScores(names, three(pair(0.8, 0.8 + actions / 10, actions))),
    ).toEqual([{ score: 100 }, { score: 100 }]);
  }
  // Eight actions in one app can’t be compared with one in another.
  const trial = three(pair(1, 2));
  const uneven = {
    ...trial,
    runs: trial.runs.map((run) => ({
      ...run,
      tasks: run.tasks.map((task) =>
        run.app === "Slow" ? { ...task, actions: 8 as const } : task,
      ),
    })),
  };
  expect(matchedTasks(names, uneven)).toEqual([]);
  expect(() => speedScores(names, uneven)).toThrow("different number of times");
});

it("calls a grade borderline when leaving out one round changes its letter", () => {
  const trial = three(pair(1, [1.2, 1.23, 1.25]));
  const range = [expect.closeTo(88.71, 2), expect.closeTo(90.53, 2)];
  expect(speedScores(names, trial)).toEqual([
    { score: 100 },
    { score: expect.closeTo(89.43, 2), range },
  ]);
  // Close to the cutoff, but every check stays below it.
  expect(speedScores(names, three(pair(1, [1.23, 1.24, 1.25])))[1]).toEqual({
    score: expect.closeTo((100 * 1.1) / 1.24, 10),
  });
  // Exactly two points below the cutoff still counts as close.
  expect(speedScores(names, three(pair(2.1, [2.34, 2.5, 2.66])))[1]).toEqual({
    score: 88,
    range: [expect.closeTo(85.27, 2), expect.closeTo(90.91, 2)],
  });
  // More than two points away, so we don’t check, even though a letter changes.
  expect(speedScores(names, three(pair(1, [1.1, 1.26, 1.26])))[1]).toEqual({
    score: expect.closeTo((100 * 1.1) / 1.26, 10),
  });
  // Every job keeps its place in the checks, so a missing round changes nothing.
  const shorter = trialOf([
    pair(1, [1.2, 1.23, 1.25]),
    pair(1, [1.2, 1.23, 1.25]),
    pair(1, 1.3),
    pair(1, [1, 1, 1, 1]),
  ]);
  expect(speedRatios(names, shorter)[1]).toBeCloseTo(
    ((1.23 / 1.1) ** 2 * (1.3 / 1.1)) ** (1 / 4),
    10,
  );
});

it("leaves out the round a repeat replaced, for every app and job", () => {
  const steady = pair(1, 1.23);
  const jobs = (from: number[]) =>
    trialOf([
      pair(1, [1.2, 1.23, 1.25]),
      { ...pair(1, [1.25, 1.2, 1.23]), rounds: from },
      steady,
    ]);
  // The second job’s times came in as rounds 3, 1 and 2, so they match the first job’s.
  const slow = (score: number) => ({ score: expect.closeTo(score, 2) });
  const matched = speedScores(names, jobs([3, 1, 2]))[1];
  const unmatched = speedScores(names, jobs([1, 2, 3]))[1];
  expect(matched).toMatchObject(slow(89.43));
  expect(matched?.range).toEqual([
    expect.closeTo(100 / ((1.24 / 1.1) ** 2 * (1.23 / 1.1)) ** (1 / 3), 2),
    expect.closeTo(100 / ((1.215 / 1.1) ** 2 * (1.23 / 1.1)) ** (1 / 3), 2),
  ]);
  expect(unmatched?.range).not.toEqual(matched?.range);
});

it("leaves out a round only from the jobs that ran in it", () => {
  const jobs = [
    [1, 2, 3],
    [4, 5, 6],
    [7, 8, 9],
  ].map((rounds) => ({ ...pair(7.6, [9, 10, 11]), rounds }));
  expect(speedScores(names, trialOf(jobs))[1]).toEqual({
    score: expect.closeTo(77, 2),
  });
});

it("fails instead of guessing which round a time is from", () => {
  const job = pair(1, 2);
  const score = (rounds: number[]) => () =>
    speedScores(names, trialOf([job, job, { ...job, rounds }]));
  expect(score([1, 2, 5])).not.toThrow();
  for (const unclear of [[], [1, 2], [1, 2, 2]])
    expect(score(unclear)).toThrow("Missing round numbers: Job 2");
  const trial = three(job);
  const mixed = {
    ...trial,
    runs: trial.runs.map((run) => ({
      ...run,
      tasks: run.tasks.map((task) =>
        run.app === "Slow" ? { ...task, rounds: [1, 2, 4] } : task,
      ),
    })),
  };
  expect(() => speedScores(names, mixed)).toThrow("Apps ran different rounds");
  expect(() =>
    speedScores(names, {
      ...mixed,
      extendedTasks: ["Job 0", "Job 1", "Job 2"],
    }),
  ).toThrow("Apps ran different rounds");
});

it("scores an app from its own session, and shows times without a grade", () => {
  const all = ["Timed", "Fast", "Later"];
  const run = (app: string, ms: number, rounds: number[]) => ({
    app,
    tasks: [0, 1, 2].map((job) => ({
      task: "Job " + job,
      ms: rounds.map(() => ms),
      rounds,
    })),
  });
  const trial: Trial = {
    ...trialOf([]),
    runs: [
      run("Timed", 1900, [1, 2, 3, 4, 5]),
      run("Fast", 4000, [1, 2, 3, 4, 5]),
      run("Later", 8000, [1, 2, 3]),
    ],
  };
  expect(() => speedScores(all, trial)).toThrow("Apps ran different rounds");
  const own = { ...trial, ownSession: ["Later"] };
  expect(speedScores(all, own).map((s) => s?.score)).toEqual([100, 50, 25]);
  // The ungraded app is still the fastest, so the others keep their scores.
  const shown = { ...own, timesOnly: ["Timed"] };
  expect(speedScores(all, shown).map((s) => s?.score)).toEqual([
    undefined,
    50,
    25,
  ]);
  expect(speedRatios(all, shown)).toEqual([null, 2, 4]);
  // A round missing within one session is still a mistake.
  const gap = {
    ...own,
    runs: [run("Timed", 1900, [1, 2, 3]), ...own.runs.slice(1)],
  };
  expect(() => speedScores(all, gap)).toThrow("Apps ran different rounds");
});

// oracle-change: A round one app lost can be marked void instead of dropped for every app.
it("keeps the other apps’ times when one app’s round is void", () => {
  const run = (app: string, rounds: number[], voided?: number[]) => ({
    app,
    tasks: [0, 1, 2].map((job) => ({
      task: "Job " + job,
      ms: rounds.map(() => (app === "Fast" ? 1900 : 4000)),
      rounds,
      ...(voided && { voided }),
    })),
  });
  const names = ["Fast", "Slow"];
  const trial = (voided?: number[]): Trial => ({
    ...trialOf([]),
    runs: [run("Fast", [1, 2, 3, 5], voided), run("Slow", [1, 2, 3, 4, 5])],
  });
  expect(speedScores(names, trial([4])).map((s) => s?.score)).toEqual([
    100, 50,
  ]);
  expect(() => speedScores(names, trial())).toThrow(
    "Apps ran different rounds",
  );
  expect(() => speedScores(names, trial([3, 4]))).toThrow(
    "Missing round numbers",
  );
});

it.each([
  { rounds: [1, 2, 3, 3], problem: "Missing round numbers" },
  { rounds: [1, 2, 3, 3.5], problem: "Missing round numbers" },
  { rounds: [0, 1, 2, 3], problem: "Missing round numbers" },
  { rounds: [1, 2, 3, null], problem: "Missing round numbers" },
  { rounds: [1, 2, 3, "4"], problem: "Missing round numbers" },
  { rounds: [1, 2], problem: "Needs three to six rounds" },
  { rounds: [1, 2, 3, 4, 5, 6, 7], problem: "Needs three to six rounds" },
])("stops at rounds $rounds, even in a quick job", ({ rounds, problem }) => {
  const trial = trialOf([pair(1, 1), pair(1, 1), pair(1, 1), pair(0.3, 0.3)]);
  const broken = JSON.parse(JSON.stringify(trial)) as Trial;
  for (const { tasks } of broken.runs)
    Object.assign(tasks.at(-1) ?? {}, { rounds, ms: rounds.map(() => 300) });
  expect(speedScores(names, trial)).toEqual([{ score: 100 }, { score: 100 }]);
  expect(() => speedScores(names, broken)).toThrow(problem + ": Job 3");
});

it("stops when one app is missing a round or lists a job twice", () => {
  const change = (tasks: (all: Tasks) => Tasks) => () => {
    const trial = three(pair(1, 2));
    return speedScores(names, {
      ...trial,
      runs: trial.runs.map((run) =>
        run.app === "Slow" ? { ...run, tasks: tasks(run.tasks) } : run,
      ),
    });
  };
  const short = { ms: [2000, 2000], rounds: [1, 2] };
  expect(
    change((all) => all.map((task, i) => (i ? task : { ...task, ...short }))),
  ).toThrow("Apps ran different rounds: Job 0");
  expect(change((all) => [...all, ...all.slice(0, 1)])).toThrow(
    "Unclear task name: Job 0",
  );
});

it("accepts six rounds, and stops at seven", () => {
  const six = pair([1, 1, 1, 1, 1, 1], [1.1, 1.2, 1.25, 1.3, 1.35, 1.4]);
  const graded = speedScores(names, trialOf([six, six, six]));
  expect(graded[1]?.score).toBeGreaterThan(0);
  const seven = pair(
    [1, 1, 1, 1, 1, 1, 1],
    [1.1, 1.2, 1.25, 1.3, 1.35, 1.4, 1.5],
  );
  expect(() => speedScores(names, trialOf([seven, seven, seven]))).toThrow(
    "Needs three to six rounds: Job 0",
  );
});

it("accepts four rounds, and averages the middle two times", () => {
  const four = pair([1, 1, 1, 1], [1.1, 1.2, 1.25, 1.4]);
  expect(speedScores(names, trialOf([four, four, four]))[1]).toEqual({
    score: expect.closeTo(89.8, 2),
    range: [expect.closeTo(88, 2), expect.closeTo(91.67, 2)],
  });
});

it("gives an app that skipped a graded job no grade, and keeps the job", () => {
  const all = [...names, "Third"];
  const job = { times: { Fast: 1, Slow: 2.2, Third: 1 } };
  const extra = { ...trialOf([pair(1, 4.4)]), graded: true };
  const trial = three(job);
  const last = {
    ...extra,
    runs: extra.runs.map((run) => ({
      ...run,
      tasks: run.tasks.map((task) => ({ ...task, task: "Extra" })),
    })),
  };
  expect(gradedTasks(all, trial, [last])).toHaveLength(4);
  // The same job gives the same scores inside the main trial.
  const inside = {
    ...trial,
    runs: trial.runs.map((run) => ({
      ...run,
      tasks: [
        ...run.tasks,
        ...last.runs.flatMap(({ app, tasks }) =>
          app === run.app ? tasks : [],
        ),
      ],
    })),
  };
  expect(speedScores(all, inside)).toEqual(speedScores(all, trial, [last]));
  expect(speedScores(all, trial, [last])).toEqual([
    { score: 100 },
    { score: expect.closeTo(100 / (2 ** 3 * 4) ** (1 / 4), 5) },
    null,
  ]);
});

it("shows a borderline grade with its range", () => {
  const range = [88.71, 90.53] as const;
  expect(gradeText({ value: 89.43, range })).toBe(
    "B · 89.4/100, borderline (88.7 to 90.5 with one round left out)",
  );
  // oracle-change: The range is in the grade’s panel and under the table, not beside every letter.
  expect(borderlineNote(range)).toBe(
    "This grade is borderline. The score runs from 88.7 to 90.5 with one round left out.",
  );
  const product = {
    name: "Fast",
    listed: "Fast",
    icon: null,
    overall: null,
    cells: [null, null, 89.43, null, null].map((value) => ({
      value,
      href: "performance",
      ...(value && { range }),
    })),
  };
  const panel = gradePanels({ product, products: [product] }).find(
    ({ label }) => label === "Performance",
  )?.panel;
  expect(renderToStaticMarkup(<MemoryRouter>{panel}</MemoryRouter>)).toContain(
    borderlineNote(range),
  );
  const [, details] = renderToStaticMarkup(
    <WorkflowTrial
      trial={three(pair(1, 2))}
      names={names}
      score={89.43}
      range={range}
    />,
  ).split("<details");
  expect(details).toContain(borderlineNote(range));
});
