import { PooledBreakdown } from "./store-community";
import { isSupportSource } from "./store-community-data";
import { DataDate } from "./store-data-date";
import { EditorLabel } from "./store-editor-label";
import { TimingChart, TimingSection } from "./store-editor-timing";
import { Highlights } from "./store-highlights";
import type { FeatureGrid } from "./store-photo-report-data";

export type Trial = {
  scope?: string;
  metric?: string;
  local?: {
    task: string;
    scope: string;
    runs: { app: string; ms: number[] }[];
  };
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
  feedback?: Feedback[];
};

type Measurement = Trial["runs"][number]["tasks"][number];

function validSeries({ ms, attempts }: Pick<Measurement, "ms" | "attempts">) {
  return (
    ms.length > 0 &&
    ms.every((t) => Number.isFinite(t) && t > 0) &&
    (attempts === undefined ||
      (Number.isInteger(attempts) && attempts >= ms.length))
  );
}

export function medianMs(ms: number[]) {
  if (!validSeries({ ms })) throw new Error("Invalid task measurement");
  const times = [...ms].sort((a, b) => a - b);
  const mid = Math.floor(times.length / 2);
  const low = times.at(Math.floor((times.length - 1) / 2)),
    high = times.at(mid);
  if (low === undefined || high === undefined)
    throw new Error("Missing median");
  return (low + high) / 2;
}

export function matchedTasks(names: readonly string[], trial: Trial) {
  if (names.length < 2) return [];
  const tasks = names.map(
    (name) => trial.runs.find((run) => run.app === name)?.tasks,
  );
  return (tasks[0] ?? []).flatMap(({ task }) => {
    const values = tasks.flatMap((list) => {
      const samples = list?.find(
        (entry) => entry.task === task && validSeries(entry),
      )?.ms;
      return samples && samples.length >= 3 ? [medianMs(samples)] : [];
    });
    return values.length === names.length ? [{ task, values }] : [];
  });
}

export function speedRatios(names: readonly string[], trial?: Trial) {
  const rows = trial ? matchedTasks(names, trial) : [];
  return names.map((_, i) => {
    if (rows.length < 2) return null;
    const ratios = rows.map(({ values }) => {
      const time = values.at(i);
      if (time === undefined) throw new Error("Missing matched time");
      return time / Math.min(...values);
    });
    return medianMs(ratios);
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

export function WorkflowTrial({
  trial,
  names,
}: {
  trial: Trial;
  names: readonly string[];
}) {
  const local = trial.local;
  const rows = matchedTasks(names, trial);
  const samples = trial.runs.flatMap(({ app, tasks }) =>
    tasks.filter(validSeries).map((measurement) => ({ app, measurement })),
  );
  const separate = samples.filter(
    ({ app, measurement }) =>
      !names.includes(app) ||
      !rows.some((row) => row.task === measurement.task),
  );
  const missing = names.filter(
    (name) => !samples.some(({ app }) => app === name),
  );
  const scope = missing.length
    ? copy.missing +
      new Intl.ListFormat("en").format(missing) +
      "." +
      (separate.length > 1 ? " " + copy.independent : "")
    : copy.separate;
  const observations = separate.length > 0 && (
    <dl className="m-0">
      {separate.map(({ app, measurement }) => (
        <div
          key={app + measurement.task}
          className="grid items-center gap-1 border-t border-[var(--b-border-subtle)] py-3 md:grid-cols-[1fr_auto] md:gap-4"
        >
          <dt>
            <span className="block font-medium">{app}</span>
            <span className="text-sm text-[var(--b-text-secondary)]">
              {labels[measurement.task] ?? measurement.task}
            </span>
          </dt>
          <dd className="m-0 flex flex-wrap items-baseline gap-x-3 tabular-nums md:flex-col md:items-end">
            <span>
              {milliseconds.format(medianMs(measurement.ms))} {copy.median}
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
      heading={trial.metric ?? copy.timing}
      summary={
        local
          ? copy.local + " " + local.scope
          : rows.length
            ? (trial.scope ?? copy.matched)
            : separate.length
              ? scope
              : copy.untimed
      }
      method={trial.source}
      more={
        <div className="text-sm leading-relaxed text-[var(--b-text-secondary)] lg:max-w-[75%]">
          <p>
            <Highlights text={trial.summary} />
          </p>
          {local?.runs.map((run) => (
            <p key={run.app}>
              {run.app} · {local.task} · {run.ms.join(" · ")} ms
            </p>
          ))}
          {local && (
            <>
              <p>{copy.web}</p>
              {observations}
            </>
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
      {local && (
        <TimingChart
          names={local.runs.map((run) => run.app)}
          rows={[
            {
              task: local.task,
              values: local.runs.map((run) => medianMs(run.ms)),
            },
          ]}
        />
      )}
      {rows.length > 0 && <TimingChart names={[...names]} rows={rows} />}
      {rows.length > 0 && separate.length > 0 && (
        <p className="text-sm text-[var(--b-text-secondary)]">{copy.extra}</p>
      )}
      {!local && observations}
    </TimingSection>
  );
}

const copy = {
  heading: "User feedback", // i18n-ignore: English editorial edition only.
  context:
    "The totals include support requests. We exclude them from scores because support forums attract more complaints.",
  timing: "Performance comparison",
  local:
    "Five saves or exports per app on the same M4 Max. We timed the final action through file validation. **Office ran natively on Mac** and the Craft app ran locally in headless Chrome. Different automation and download steps affect the times.",
  web: "Earlier web tests included different steps and machines. Compare each result only with a repeat of that task.",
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

export function FieldFeedback({ feedback }: { feedback: Feedback[] }) {
  const hasSupport = feedback.some((item) =>
    item.sources.some((source) => isSupportSource(source.label)),
  );
  return (
    <section
      id="reports"
      className="scroll-mt-32 border-t border-[var(--b-border-subtle)] pt-8"
    >
      <h2
        id="sentiment"
        className="m-0 scroll-mt-32 text-2xl font-medium tracking-tight"
      >
        {copy.heading}
      </h2>
      {hasSupport && (
        <p className="my-4 lg:max-w-[75%] text-[var(--b-text-secondary)]">
          {copy.context}
        </p>
      )}
      <div className="mt-5 grid gap-7 md:grid-cols-2">
        {feedback.map(({ name, href, sources, takeaway }) => (
          <article
            key={name}
            className="min-w-0 border-t border-[var(--b-border-subtle)] pt-4"
          >
            <h3 className="mt-0 mb-3 text-lg font-medium">
              <EditorLabel name={name} />
            </h3>
            <PooledBreakdown sources={sources} />
            <p className="leading-relaxed text-[var(--b-text-secondary)]">
              <Highlights text={takeaway} />
            </p>
            <a href={href} className="text-sm underline underline-offset-4">
              {copy.evidence}
            </a>
          </article>
        ))}
      </div>
      <DataDate section="sentiment" />
    </section>
  );
}
