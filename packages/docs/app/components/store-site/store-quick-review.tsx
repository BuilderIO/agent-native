import { IconArrowDownRight, IconArrowLeft } from "@tabler/icons-react";

import saves from "../../../scripts/store-evidence/editors/save/results.json";
import type { Comparison } from "./store-alternatives-data";
import {
  communitySample,
  communityScore,
  pilotIds,
} from "./store-community-data";
import { matchedTasks, type Fieldwork } from "./store-fieldwork";
import { designMatch } from "./store-file-fidelity";
import {
  evidenceUrl,
  featureReport,
  type FeatureGrid,
  type Status,
} from "./store-photo-report-data";

const statuses = {
  verified: "full",
  partial: "partial",
  mod: "with mod",
  unknown: "unverified",
  missing: "unavailable",
} as const;

function coverage(grid: FeatureGrid, index: number) {
  const counts = { verified: 0, partial: 0, mod: 0, unknown: 0, missing: 0 };
  for (const row of grid.rows) counts[row.values.at(index) ?? "unknown"]++;
  const detail = (Object.keys(statuses) as Status[])
    .filter((key) => key !== "verified" && counts[key])
    .map((key) => counts[key] + " " + statuses[key])
    .join(" · ");
  return { full: counts.verified, detail };
}

const marks = [
  ["differences", "Price", "Free", "Open-source editor"],
  ["interface", "Interface", "A−", "Familiar layers and curves"],
  ["matrix", "Features", "B", "Gaps in actions and plug-ins"],
  ["file-compatibility", "PSD fidelity", "B", "12 of 22 exact matches"],
  ["performance", "Performance", "C", "5.59 s to open, edit and export"],
] as const;

type Mark = readonly [string, string, string, string];
export function PhotoQuickReview({ figma = false }: { figma?: boolean }) {
  const app = figma ? "FigCraft" : "PhotoCraft";
  const grid = featureReport(figma ? "figma" : "photoshop");
  const support = grid && coverage(grid, 0);
  const community = communityScore(
    communitySample(figma ? "figcraft" : "photocraft").sources,
  );
  const cards: readonly Mark[] = figma
    ? [
        marks[0],
        ["interface", "Interface", "A−", "Familiar frames and layers"],
        ["matrix", "Features", "B", "More work to share libraries"],
        [
          "file-compatibility",
          ".fig import accuracy",
          "B",
          designMatch("figcraft").match + " median pixel match",
        ],
        ["performance", "Performance", "A−", "56–116 ms median exports"],
      ]
    : marks;
  return (
    <section aria-label={app + " at a glance"} className="min-w-0">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="m-0 text-xl font-medium tracking-tight">
          {app} at a glance
        </h2>
        <a
          href={
            evidenceUrl +
            (figma ? "#how-we-grade-figcraft" : "#how-we-grade-photocraft")
          }
          className="text-sm text-[var(--b-text-secondary)] underline underline-offset-4 hover:text-white"
        >
          {article.grading}
        </a>
      </div>
      <div className="grid grid-cols-2 gap-x-5 gap-y-4 md:grid-cols-3 lg:grid-cols-6">
        {[
          ...cards,
          [
            "reports",
            "User sentiment",
            community.score == null ? "—" : community.score + "/100",
            community.total + " reports",
          ] as const,
        ].map(([id, label, grade, note]) => (
          <a
            key={id}
            href={
              figma && id === "differences"
                ? "https://github.com/storytold/figcraft#readme"
                : "#" + id
            }
            className="group border-t border-[var(--b-border-default)] pt-3 hover:border-white"
          >
            <span className="flex items-center justify-between gap-1 text-sm">
              {label}
              <IconArrowDownRight
                size={15}
                aria-hidden
                className="text-[var(--b-text-secondary)] group-hover:text-white"
              />
            </span>
            <span
              className={
                "my-1.5 block text-3xl tracking-tight " +
                (grade === "—"
                  ? "text-[var(--b-text-secondary)]"
                  : grade === "A−" || grade === "Free"
                    ? "text-emerald-300"
                    : grade === "B"
                      ? "text-sky-300"
                      : "text-amber-200")
              }
            >
              {grade}
            </span>
            <span className="block text-sm text-[var(--b-text-secondary)]">
              {note}
            </span>
            {id === "matrix" && grid && support && (
              <span className="mt-1 block text-xs text-[var(--b-text-secondary)]">
                {support.full +
                  "/" +
                  grid.rows.length +
                  " full" +
                  (support.detail ? " · " + support.detail : "")}
              </span>
            )}
          </a>
        ))}
      </div>
    </section>
  );
}

// Use the first shared task in the published order, never the fastest result.
function sharedTask(names: string[], fieldwork?: Fieldwork) {
  if (!fieldwork?.trial && names.includes("VS Code (OSS)")) {
    const { VS, OSS, Lapce, CodeEdit, Zed } = saves.medians;
    const byName: Record<string, number> = {
      "VS Code": VS,
      "VS Code (OSS)": OSS,
      Lapce,
      CodeEdit,
      Zed,
    };
    const times = names.flatMap((name) => byName[name] ?? []);
    if (times.length === names.length) return { label: article.save, times };
  }
  if (!fieldwork?.trial) return;
  const first = matchedTasks(names, fieldwork.trial).at(0);
  if (first) return { label: first.task, times: first.values };
}

function elapsedTime(ms: number) {
  return ms >= 1000
    ? Number((ms / 1000).toFixed(2)) + " s"
    : Number(ms.toFixed(2)) + " ms";
}

function FeedbackMetric({
  sentiment,
}: {
  sentiment: ReturnType<typeof communityScore>;
}) {
  if (!sentiment.total)
    return (
      <span className="block text-sm text-[var(--b-text-secondary)]">
        {article.none}
      </span>
    );
  const { total, score, issues } = sentiment;
  const sample = total + (total === 1 ? " report" : " reports");
  const reason =
    issues === total
      ? article.issues
      : issues * 2 > total
        ? article.mostly
        : article.small;
  return (
    <a href="#reports" className="group block text-sm">
      <span className="flex flex-wrap items-baseline justify-between gap-x-2">
        <span className="text-[var(--b-text-secondary)] group-hover:text-white">
          {article.sentiment}
        </span>
        <span className="tabular-nums">
          {score === null ? sample : score + "/100"}
        </span>
      </span>
      {score !== null && (
        <span
          aria-hidden
          className="mt-1.5 block h-1.5 overflow-hidden rounded-sm bg-white/10"
        >
          <span
            className="block h-full bg-emerald-300"
            style={{ width: score + "%" }}
          />
        </span>
      )}
      <span className="mt-1 block text-sm text-[var(--b-text-secondary)]">
        {score === null ? reason : sample}
      </span>
    </a>
  );
}

export function GroupQuickReview({
  group,
  guide,
  fieldwork,
}: {
  group: FeatureGrid;
  guide?: Comparison | undefined;
  fieldwork?: Fieldwork | undefined;
}) {
  const task = sharedTask(group.apps, fieldwork);
  const products = group.apps.map((name, i) => {
    const app =
      i > 0
        ? guide?.apps.find(
            (item) => item.name === name || item.name === name + " Browser",
          )
        : undefined;
    const id = pilotIds[name];
    const sources = id
      ? communitySample(id).sources
      : (fieldwork?.feedback?.find(
          (item) => item.name === name || item.name === app?.name,
        )?.sources ?? []);
    return {
      name,
      app,
      ...coverage(group, i),
      sentiment: communityScore(sources),
    };
  });
  const showFeedback = products.some((item) => item.sentiment.total);
  const longest = task && Math.max(...task.times);
  const step = longest && 10 ** Math.floor(Math.log10(longest));
  const scale = longest && step && Math.ceil(longest / step) * step;
  return (
    <section aria-label={article.overview}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="m-0 text-xl font-medium tracking-tight">
          {article.overview}
        </h2>
        <a
          className="text-sm text-[var(--b-text-secondary)] underline underline-offset-4 hover:text-white"
          href={evidenceUrl + "#reading-the-alternatives-scorecards"}
        >
          {article.grading}
        </a>
      </div>
      {task && (
        <a
          href="#performance"
          className="mb-4 flex flex-wrap items-baseline gap-x-2 text-sm text-[var(--b-text-secondary)] hover:underline underline-offset-4"
        >
          <span className="text-[var(--b-text-primary)]">{task.label}</span>
          <span className="inline-flex items-center gap-1">
            <IconArrowLeft size={14} aria-hidden className="text-amber-200" />
            {article.speed}
          </span>
        </a>
      )}
      <div
        className={
          "grid gap-x-5 gap-y-6 min-[375px]:grid-cols-2 " +
          (products.length === 2
            ? ""
            : products.length === 3
              ? "lg:grid-cols-3"
              : products.length === 4
                ? "lg:grid-cols-4"
                : "md:grid-cols-3 xl:grid-cols-5")
        }
      >
        {products.map(({ name, app, full, detail, sentiment }, i) => {
          const icon = app
            ? "/store-preview/icons/" + app.icon
            : i === 0 && guide
              ? "/store-preview/brands/" + guide.slug + ".png"
              : undefined;
          const elapsed = task?.times[i];
          return (
            <article
              key={name}
              className={
                "grid min-w-0 grid-rows-subgrid gap-3 border-t border-[var(--b-border-default)] pt-4 " +
                (task && showFeedback
                  ? "row-span-4"
                  : task || showFeedback
                    ? "row-span-3"
                    : "row-span-2")
              }
            >
              <h3 className="m-0 flex min-h-8 items-center gap-2 text-base font-medium">
                {icon && (
                  <img
                    alt=""
                    width={30}
                    height={30}
                    decoding="async"
                    loading="lazy"
                    className="size-[30px] shrink-0 object-contain"
                    src={icon}
                  />
                )}
                {name}
              </h3>
              <a className="group block text-sm" href="#matrix">
                <span className="flex flex-wrap items-baseline justify-between gap-x-2">
                  <span className="text-[var(--b-text-secondary)] group-hover:text-white">
                    {article.features}
                  </span>
                  <span className="tabular-nums">
                    {full + "/" + group.rows.length}
                  </span>
                </span>
                <span
                  className="mt-1.5 flex gap-0.5 overflow-hidden rounded-sm"
                  aria-hidden
                >
                  {group.rows.map(({ id }, index) => (
                    <span
                      key={id}
                      className={
                        "h-1.5 flex-1 " +
                        (index < full ? "bg-sky-300" : "bg-white/10")
                      }
                    />
                  ))}
                </span>
                {detail && (
                  <span className="mt-1 block text-sm text-[var(--b-text-secondary)]">
                    {detail}
                  </span>
                )}
              </a>
              {task && elapsed !== undefined && scale && (
                <a className="group block text-sm" href="#performance">
                  <span className="flex flex-wrap items-baseline justify-between gap-x-2">
                    <span className="text-[var(--b-text-secondary)] group-hover:text-white">
                      {article.performance}
                    </span>
                    <span className="tabular-nums">{elapsedTime(elapsed)}</span>
                  </span>
                  <span className="sr-only">
                    {article.speed + " · " + task.label}
                  </span>
                  <span
                    aria-hidden
                    className="mt-2.5 mx-1 block relative h-px bg-white/20"
                  >
                    <span
                      className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-200"
                      style={{ left: (100 * elapsed) / scale + "%" }}
                    />
                  </span>
                  <span
                    aria-hidden
                    className="mt-1.5 flex justify-between text-xs text-[var(--b-text-secondary)]"
                  >
                    <span>0</span>
                    <span>{elapsedTime(scale)}</span>
                  </span>
                </a>
              )}
              {showFeedback && <FeedbackMetric sentiment={sentiment} />}
            </article>
          );
        })}
      </div>
      <p className="mt-4 text-sm text-[var(--b-text-secondary)]">
        {article.supported}{" "}
        {task?.label === article.save && article.saveNote + " "}
        {showFeedback && article.sample}
      </p>
    </section>
  );
}

// Editorial content for the English comparison edition.
const article = {
  grading: "How we graded it",
  overview: "At a glance",
  features: "Full support",
  performance: "Median time",
  sentiment: "Sentiment",
  none: "No reports collected",
  small: "Too few reports to score",
  issues: "Issue reports only",
  mostly: "Mostly issue reports",
  supported:
    "Each blue segment is one feature fully supported without a mod. This guide counts every row. The overall report counts only tasks the original app fully supports.",
  speed: "Lower is faster.",
  save: "Edit and save a 10 MiB file",
  saveNote:
    "After a warm-up, we timed commands in both VS Code editions and keyboard shortcuts in the other editors. Compare within each group.",
  sample: "Sentiment describes the selected reports.",
};
