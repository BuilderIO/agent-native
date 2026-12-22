import { PooledBreakdown } from "./store-community";
import {
  benchmarkFeedback,
  benchmarkSources,
  isSupportSource,
} from "./store-community-data";
import { TimingChart, TimingSection } from "./store-editor-timing";
import { Grade } from "./store-grade";
import { Highlights } from "./store-highlights";
import {
  geometricMean,
  studyRatio,
  validSeries,
  medianMs,
  missingTimings,
} from "./store-performance-reading";
import type { FeatureGrid } from "./store-photo-report-data";

export type Trial = {
  unranked?: boolean;
  /** Combine the task ratios with a geometric mean instead of the median. */
  geometric?: boolean;
  /** On an additional trial: its tasks count, and an app that skipped them isn’t graded. */
  graded?: boolean;
  scope?: string;
  metric?: string;
  summary: string;
  method: string;
  source: string;
  runs: {
    app: string;
    tasks: { task: string; ms: number[]; attempts?: number }[];
  }[];
  images: { app?: string; src: string; caption: string }[];
};
export type Feedback = {
  name: string;
  period: string;
  sources: { label: string; counts: [number, number, number] }[];
  takeaway: string;
  href: string;
};
export type Fieldwork = {
  grid?: FeatureGrid;
  trial?: Trial;
  additionalTrials?: Trial[];
  feedback?: Feedback[];
};

// File checks and screenshots can be available without any eligible measurements.
export function hasGuideTimings(trial?: Trial) {
  return Boolean(trial?.runs.length);
}

// A guide can use a separate feature matrix with more apps than the timed pair.
export function trialNames(fieldwork?: Fieldwork) {
  return (
    fieldwork?.grid?.apps ?? fieldwork?.trial?.runs.map((run) => run.app) ?? []
  );
}

type Measurement = Trial["runs"][number]["tasks"][number];

export function matchedTasks(names: readonly string[], trial: Trial) {
  if (names.length < 2 || new Set(names).size !== names.length) return [];
  const tasks = names.map((name) => {
    const runs = trial.runs.filter((run) => run.app === name);
    return runs.length === 1 ? runs[0]?.tasks : undefined;
  });
  return (tasks[0] ?? []).flatMap(({ task }) => {
    if (!task.trim()) return [];
    const values = tasks.flatMap((list) => {
      const matches = list?.filter(
        (entry) => entry.task.trim() === task.trim(),
      );
      const entry = matches?.length === 1 ? matches[0] : undefined;
      return entry && entry.ms.length >= 3 && validSeries(entry)
        ? [medianMs(entry.ms)]
        : [];
    });
    return values.length === names.length ? [{ task, values }] : [];
  });
}

/** Every task that counts toward a grade, with the apps that ran it. */
export function gradedTasks(
  names: readonly string[],
  trial: Trial,
  extras: readonly Trial[] = [],
) {
  return [
    ...matchedTasks(names, trial).map((row) => ({ ...row, names })),
    ...extras
      .filter((extra) => extra.graded)
      .flatMap((extra) => {
        const apps = names.filter((name) =>
          extra.runs.some((run) => run.app === name),
        );
        return matchedTasks(apps, extra).map((row) => ({
          ...row,
          names: apps,
        }));
      }),
  ];
}

export function speedRatios(
  names: readonly string[],
  trial?: Trial,
  slug?: string,
  extras: readonly Trial[] = [],
) {
  if (!trial && slug === "vs-code") return names.map(studyRatio);
  if (trial?.unranked) return names.map(() => null);
  const rows = trial ? gradedTasks(names, trial, extras) : [];
  return names.map((name) => {
    const ratios = rows.flatMap(({ names: apps, values }) => {
      if (!apps.includes(name)) return [];
      const time = values.at(apps.indexOf(name));
      if (time === undefined) throw new Error("Missing matched time");
      return [time / Math.min(...values)];
    });
    // Apps are compared on the same tasks, so one that skipped any stays ungraded.
    if (ratios.length < Math.max(2, rows.length)) return null;
    return trial?.geometric ? geometricMean(ratios) : medianMs(ratios);
  });
}

const milliseconds = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 2,
});

// Match on the recorded task, never on the shorter display label.
const labels: Record<string, string> = {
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

function sampleCount({ ms, attempts }: Measurement) {
  return attempts === undefined
    ? ms.length + " " + (ms.length === 1 ? copy.run : copy.runs)
    : [ms.length, copy.of, attempts, copy.validated].join(" ");
}

export function MeasurementsDownload({
  fieldwork,
  slug,
}: {
  fieldwork: Fieldwork;
  slug: string;
}) {
  const data = [fieldwork.trial, ...(fieldwork.additionalTrials ?? [])].flatMap(
    (trial) =>
      trial?.runs.flatMap((run) =>
        run.tasks
          .filter(validSeries)
          .flatMap(({ task, ms }) =>
            ms.map((time, i) => [
              trial.metric ?? copy.timing,
              run.app,
              task,
              i + 1,
              time,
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
      {copy.download} {data.length} {copy.csv}
    </a>
  );
}

export function WorkflowTrial({
  id = "performance",
  score,
  trial,
  names,
}: {
  id?: string;
  trial: Trial;
  score?: number | null;
  names: readonly string[];
}) {
  if (!hasGuideTimings(trial))
    return (
      <div className="lg:max-w-[75%] leading-relaxed">
        <p>
          <Highlights text={trial.summary} />
        </p>
        <p className="text-sm text-[var(--b-text-secondary)]">
          {trial.method}{" "}
          <a className="underline underline-offset-4" href={trial.source}>
            {copy.details}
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
  const missing = missingTimings(names, trial);
  const singleApp = trial.runs.length === 1;
  const scope = missing.length
    ? copy.missing +
      new Intl.ListFormat("en").format(missing) +
      "." +
      (!singleApp && separate.length > 1 ? " " + copy.independent : "")
    : copy.separate;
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
              {labels[measurement.task] ?? measurement.task}
            </span>
          </dt>
          <dd className="m-0 flex flex-wrap items-baseline gap-x-3 tabular-nums md:flex-col md:items-end">
            <span>
              {milliseconds.format(
                Number(medianMs(measurement.ms).toPrecision(15)),
              )}{" "}
              {copy.median}
            </span>
            <span className="text-sm text-[var(--b-text-secondary)]">
              {sampleCount(measurement)}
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
      heading={trial.metric ?? copy.timing}
      summary={
        singleApp
          ? trial.summary
          : rows.length
            ? (trial.scope ?? copy.matched)
            : separate.length
              ? scope
              : copy.untimed
      }
      method={trial.source}
      more={
        <div className="text-sm leading-relaxed text-[var(--b-text-secondary)] lg:max-w-[75%]">
          {!singleApp && (
            <p>
              <Highlights text={trial.summary} />
            </p>
          )}
          <p>{trial.method}</p>
          {samples.map(({ app, measurement }) => (
            <p key={app + measurement.task}>
              <strong>{app}</strong> · {measurement.task} (
              {sampleCount(measurement)})<br />
              {measurement.ms
                .map((t) => milliseconds.format(t) + " ms")
                .join(" · ")}
            </p>
          ))}
        </div>
      }
    >
      {rows.length > 0 && <TimingChart names={[...names]} rows={rows} />}
      {rows.length > 0 && separate.length > 0 && (
        <p className="text-sm text-[var(--b-text-secondary)]">{copy.extra}</p>
      )}
      {observations}
      {singleApp && missing.length > 0 && (
        <p className="text-sm text-[var(--b-text-secondary)]">{scope}</p>
      )}
    </TimingSection>
  );
}

const copy = {
  context:
    "The totals include support requests. We exclude them from scores because support forums attract more complaints.",
  timing: "Performance comparison",
  details: "Test details",
  download: "Download",
  csv: "measurements (CSV)",
  matched:
    "These times cover only the steps shown. Small differences may reflect background activity.",
  extra: "These additional tasks lack matching runs across all apps.",
  separate:
    "No task has three valid runs in every app. These medians cover separate tests.",
  independent:
    "Each median covers a separate test. Times can’t be compared across apps.",
  missing: "No comparable timing for ",
  untimed: "No reliable timings are available for this comparison.",
  run: "run",
  runs: "runs",
  median: "ms median",
  of: "of",
  validated: "attempts verified",
  evidence: "Read the reports",
};

export function feedbackFor(
  fieldwork: Fieldwork | undefined,
  ...names: string[]
) {
  return fieldwork?.feedback?.find((item) => names.includes(item.name));
}

export function FieldFeedbackGrade({
  sources,
}: {
  sources: Feedback["sources"];
}) {
  return <Grade value={benchmarkFeedback(sources).score} />;
}

/** One product's reports from a guide's own fieldwork. */
export function FieldFeedback({ item }: { item: Feedback }) {
  const { href, sources, takeaway } = item;
  // The chart counts the sources the grade counts, or every source if none qualify.
  const graded = benchmarkSources(sources);
  return (
    <>
      <p className="m-0 leading-relaxed text-[var(--b-text-secondary)]">
        <Highlights text={takeaway} />
      </p>
      <div>
        <PooledBreakdown sources={graded.length ? graded : sources} />
        <a
          href={href}
          className="mt-3 inline-block text-sm underline underline-offset-4"
        >
          {copy.evidence}
        </a>
        {sources.some(({ label }) => isSupportSource(label)) && (
          <p className="mt-3 mb-0 text-sm text-[var(--b-text-secondary)]">
            {copy.context}
          </p>
        )}
      </div>
    </>
  );
}
