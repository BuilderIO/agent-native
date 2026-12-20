import { PooledBreakdown } from "./store-community";
import { DataDate } from "./store-data-date";
import { TimingChart, TimingSection } from "./store-editor-timing";
import { Highlights } from "./store-highlights";
import type { FeatureGrid } from "./store-photo-report-data";

export type Trial = {
  summary: string;
  method: string;
  source: string;
  runs: {
    app: string;
    tasks: { task: string; ms: number[]; attempts?: number }[];
  }[];
  images: { src: string; caption: string }[];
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

export function medianMs(ms: number[]) {
  const times = [...ms].sort((a, b) => a - b);
  const low = times.at(Math.floor((times.length - 1) / 2)),
    high = times.at(Math.floor(times.length / 2));
  if (
    low === undefined ||
    high === undefined ||
    times.some((t) => !Number.isFinite(t) || t <= 0)
  )
    throw new Error("Invalid task measurement");
  return (low + high) / 2;
}

export function matchedTasks(names: readonly string[], trial: Trial) {
  if (names.length < 2) return [];
  const tasks = names.map(
    (name) => trial.runs.find((run) => run.app === name)?.tasks,
  );
  return (tasks[0] ?? []).flatMap(({ task }) => {
    const values = tasks.flatMap((list) => {
      const samples = list?.find((entry) => entry.task === task)?.ms;
      return samples && samples.length >= 3 ? [medianMs(samples)] : [];
    });
    return values.length === names.length ? [{ task, values }] : [];
  });
}
function OfficeTaskTimes({ runs }: Pick<Trial, "runs">) {
  return (
    <div className="my-5">
      <p className="text-sm leading-relaxed text-[var(--b-text-secondary)]">
        {copy.officeScope}
      </p>
      <dl className="m-0">
        {runs.flatMap(({ app, tasks }) =>
          tasks.map(({ task, ms, attempts }) => (
            <div
              key={app + task}
              className="flex flex-col gap-1 border-t border-[var(--b-border-subtle)] py-3 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-4"
            >
              <dt>
                <span className="block font-medium">{app}</span>
                <span className="text-[var(--b-text-secondary)]">{task}</span>
              </dt>
              <dd className="m-0 shrink-0 tabular-nums sm:text-right">
                <span>
                  {medianMs(ms).toLocaleString("en-US")} {copy.median}
                </span>
                <span className="ml-2 text-[var(--b-text-secondary)] sm:ml-0 sm:block">
                  {ms.length} {copy.of} {attempts} {copy.validated}
                </span>
              </dd>
            </div>
          )),
        )}
      </dl>
    </div>
  );
}

export function WorkflowTrial({
  trial,
  names,
}: {
  trial: Trial;
  names: readonly string[];
}) {
  const rows = matchedTasks(names, trial);
  return (
    <TimingSection
      heading={rows.length ? copy.timing : copy.workflow}
      summary={trial.summary}
      method={trial.source}
      more={<p>{trial.method}</p>}
    >
      {rows.length > 0 && <TimingChart names={[...names]} rows={rows} />}
      {!rows.length &&
        trial.runs.length > 1 &&
        trial.runs.every(({ tasks }) =>
          tasks.every(({ attempts }) => attempts !== undefined),
        ) && <OfficeTaskTimes runs={trial.runs} />}
      {trial.images.length > 0 && (
        <div
          className={
            trial.images.length === 1
              ? "mt-6 max-w-3xl"
              : "mt-6 grid gap-6 md:grid-cols-2"
          }
        >
          {trial.images.map(({ src, caption }) => (
            <figure className="m-0" key={src}>
              <a href={src}>
                <img
                  decoding="async"
                  className="w-full rounded-lg"
                  src={src}
                  alt={caption}
                  loading="lazy"
                />
              </a>
              <figcaption className="mt-2 text-sm text-[var(--b-text-secondary)]">
                {caption}
              </figcaption>
            </figure>
          ))}
        </div>
      )}
    </TimingSection>
  );
}

const copy = {
  heading: "What people reported", // i18n-ignore: English editorial edition only.
  context:
    "These are firsthand accounts from public discussions. The mix depends on which threads we found. It doesn’t measure satisfaction across all users.",
  workflow: "What we tried",
  timing: "Performance comparison",
  officeScope:
    "We timed different steps on different Macs, so these results can’t tell you which app is faster. Medians include only runs where we could verify the result. Automation failures also count toward total attempts.",
  median: "ms median",
  of: "of",
  validated: "attempts verified",
  evidence: "Read the reports",
};

export function FieldFeedback({ feedback }: { feedback: Feedback[] }) {
  return (
    <section
      id="reports"
      className="scroll-mt-32 border-t border-[var(--b-border-subtle)] pt-8"
    >
      <h2 className="m-0 text-2xl font-medium tracking-tight">
        {copy.heading}
      </h2>
      <p className="my-4 lg:max-w-[75%] text-[var(--b-text-secondary)]">
        {copy.context}
      </p>
      <div className="mt-5 grid gap-7 md:grid-cols-2">
        {feedback.map(({ name, href, sources, takeaway, period }) => (
          <article
            key={name}
            className="min-w-0 border-t border-[var(--b-border-subtle)] pt-4"
          >
            <h3 className="mt-0 text-lg font-medium">{name}</h3>
            <p className="text-sm text-[var(--b-text-secondary)]">{period}</p>
            <PooledBreakdown name={name} href={href} sources={sources} />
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
