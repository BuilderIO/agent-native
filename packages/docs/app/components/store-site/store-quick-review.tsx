import { IconChevronDown } from "@tabler/icons-react";
import type { ReactNode } from "react";

import typing from "../../../scripts/store-evidence/editors/m2/medians.json";
import exportsData from "../../../scripts/store-evidence/figexports/chart-input.json";
import pricing from "../../../scripts/store-evidence/prices.json";
import workflow from "../../../scripts/store-evidence/psd-import/workflow/summary.json";
import { additionalFeatures } from "./store-additional-features-data";
import type { Comparison } from "./store-alternatives-data";
import {
  communitySample,
  communityScore,
  pilotIds,
} from "./store-community-data";
import { matchedTasks, medianMs, type Fieldwork } from "./store-fieldwork";
import { designMatch } from "./store-file-fidelity";
import {
  featureReport,
  type FeatureGrid,
  type Status,
} from "./store-photo-report-data";

const prices: Partial<
  Record<string, { label: string; note: string; url: string }>
> = pricing;
const colors = {
  A: "text-emerald-300",
  B: "text-sky-300",
  C: "text-amber-200",
  D: "text-rose-300",
  "—": "text-[var(--b-text-secondary)]",
};
type Captures = ReadonlyMap<string, readonly unknown[]>;
const statuses = {
  verified: "full",
  partial: "partial",
  mod: "with mod",
  unknown: "unverified",
  missing: "unavailable",
} as const;

function coverage(values: Status[]) {
  const counts = { verified: 0, partial: 0, mod: 0, unknown: 0, missing: 0 };
  for (const status of values) counts[status]++;
  const detail = (Object.keys(statuses) as Status[])
    .filter((key) => key !== "verified" && counts[key])
    .map((key) => counts[key] + " " + statuses[key])
    .join(" · ");
  const scored = values.length - counts.unknown;
  const points = counts.verified + (counts.partial + counts.mod) / 2;
  return {
    ratio: scored ? points / scored : null,
    points: scored ? points + "/" + scored : "—",
    detail:
      article.full +
      " " +
      counts.verified +
      "/" +
      values.length +
      (detail ? " · " + detail : ""),
  };
}

function featureGrade(core: number | null, extra: number | null) {
  if (core === null) return "—";
  const ratio = extra === null ? core : (3 * core + extra) / 4;
  return ratio >= 0.9 ? "A" : ratio >= 0.75 ? "B" : ratio >= 0.5 ? "C" : "D";
}

function elapsedTime(ms: number) {
  return ms >= 1000
    ? Number((ms / 1000).toFixed(2)) + " s"
    : Number(ms.toFixed(2)) + " ms";
}

function pilotTiming(slug: string | undefined, name: string) {
  if (slug === "figma") {
    const times = exportsData.series
      .filter((row) => row.app === name)
      .map((row) => Math.round(row.medianMs));
    if (times.length)
      return (
        Math.min(...times) + "–" + Math.max(...times) + " ms median exports"
      );
  }
  if (slug === "photoshop") {
    const timing =
      name === "PhotoCraft"
        ? workflow.photocraft
        : name === "Photoshop"
          ? workflow.photoshop
          : undefined;
    if (timing)
      return elapsedTime(timing.medianMs) + " to open, edit and export";
  }
  if (slug === "vs-code") {
    const byName: Partial<Record<string, number>> = {
      "VS Code": typing.VS,
      "VS Code (OSS)": typing.OSS,
      Lapce: typing.Lapce,
      CodeEdit: typing.CodeEdit,
      Zed: typing.Zed,
    };
    const time = byName[name];
    if (time !== undefined) return elapsedTime(time) + " to first character";
  }
}

function Metric({
  label,
  href,
  tone = "text-sky-300",
  children,
}: {
  label: string;
  href?: string | undefined;
  tone?: string;
  children: ReactNode;
}) {
  const content = (
    <>
      <span className="text-[var(--b-text-secondary)]">{label}</span>
      <span
        className={
          "min-w-0 text-right font-semibold tabular-nums " +
          (href
            ? "decoration-current/40 underline underline-offset-4 group-hover:decoration-current "
            : "") +
          tone
        }
      >
        {children}
      </span>
    </>
  );
  const layout =
    "group flex items-baseline justify-between gap-3 py-1.5 text-sm leading-5";
  return href ? (
    <a
      href={href}
      onClick={() => {
        const target = document.getElementById(href.slice(1));
        if (target instanceof HTMLDetailsElement) target.open = true;
      }}
      className={layout + " focus-visible:underline"}
    >
      {content}
    </a>
  ) : (
    <div className={layout}>{content}</div>
  );
}

export function PhotoQuickReview({
  figma = false,
  captures,
}: {
  figma?: boolean;
  captures?: Captures;
}) {
  const slug = figma ? "figma" : "photoshop";
  const group = featureReport(slug);
  if (!group) throw new Error("Missing feature report for " + slug);
  return <Scorecard captures={captures} group={group} slug={slug} />;
}

type GroupProps = {
  captures?: Captures | undefined;
  group: FeatureGrid;
  guide?: Comparison | undefined;
  fieldwork?: Fieldwork | undefined;
};

export function GroupQuickReview(props: GroupProps) {
  return <Scorecard {...props} slug={props.guide?.slug} />;
}

function Scorecard({
  group,
  guide,
  fieldwork,
  captures,
  slug,
}: GroupProps & { slug: string | undefined }) {
  const task =
    fieldwork?.trial && matchedTasks(group.apps, fieldwork.trial).at(0);
  // A single measured product can stand alone when its task is named.
  // Never put medians for different tasks side by side.
  const runs = fieldwork?.trial?.runs ?? [];
  const firstRun = runs.at(0);
  const solo =
    runs.length === 1 && firstRun && group.apps.includes(firstRun.app)
      ? firstRun
      : undefined;
  const measured = solo?.tasks.find(
    (entry) =>
      entry.ms.length >= 3 &&
      (entry.attempts === undefined ||
        (Number.isInteger(entry.attempts) &&
          entry.attempts >= entry.ms.length)) &&
      entry.ms.every((ms) => Number.isFinite(ms) && ms > 0),
  );
  const local = fieldwork?.trial?.local;
  const caption =
    local?.task ??
    task?.task ??
    (measured && solo && solo.app + " · " + measured.task);
  const pilot = slug === "figma" || slug === "photoshop";
  const tracker = slug ? additionalFeatures[slug] : undefined;
  const performance =
    fieldwork?.trial || pilot || slug === "miro" || slug === "vs-code";
  return (
    <section aria-label={article.overview} className="min-w-0">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="m-0 text-xl font-medium tracking-tight">
          {article.overview}
        </h2>
      </div>
      <details className="group mb-4 text-sm leading-5 text-[var(--b-text-secondary)]">
        <summary className="flex cursor-pointer list-none items-center gap-2 [&::-webkit-details-marker]:hidden">
          {article.grading}
          <IconChevronDown
            size={16}
            aria-hidden
            className="transition-transform group-open:rotate-180"
          />
        </summary>
        <p className="mt-2">{article.scale}</p>
        <p className="mt-2 max-w-prose">
          {article.method}{" "}
          {tracker && group.apps.includes(tracker.app)
            ? tracker.app + article.weight
            : article.coreOnly}
        </p>
      </details>
      <div
        className={
          "grid gap-x-6 gap-y-4 sm:grid-cols-2 " +
          (group.apps.length === 2
            ? ""
            : group.apps.length === 4
              ? "xl:grid-cols-4"
              : "lg:grid-cols-3")
        }
      >
        {group.apps.map((name, i) => {
          const app = guide?.apps.find(
            (item) => item.name === name || item.name === name + " Browser",
          );
          const price = prices[name];
          const views = captures?.get(name)?.length ?? 0;
          const id = pilotIds[name];
          const sample = id && communitySample(id);
          const icon =
            sample?.icon ??
            (app
              ? "icons/" + app.icon
              : i === 0 && guide
                ? "brands/" + guide.slug + ".png"
                : undefined);
          const feedback = fieldwork?.feedback?.find(
            (item) => item.name === name || item.name === app?.name,
          );
          const { total, score, issues } = communityScore(
            feedback?.sources ?? sample?.sources ?? [],
          );
          const reason =
            issues === total
              ? article.issues
              : issues * 2 > total
                ? article.mostly
                : article.small;
          const core = coverage(
            group.rows.map((row) => row.values.at(i) ?? "unknown"),
          );
          const extra =
            tracker?.app === name
              ? coverage(tracker.rows.map((row) => row.status))
              : undefined;
          const grade = featureGrade(core.ratio, extra?.ratio ?? null);
          const localRun = local?.runs.find((run) => run.app === name);
          const elapsed = localRun
            ? medianMs(localRun.ms)
            : (task?.values.at(i) ??
              (measured && solo?.app === name
                ? medianMs(measured.ms)
                : undefined));
          const separate =
            runs
              .find((run) => run.app === name)
              ?.tasks.filter((entry) => entry.ms.length > 0).length ?? 0;
          const indirect = slug === "miro" && name !== "Miro";
          const time =
            elapsed === undefined
              ? pilotTiming(slug, name)
              : elapsedTime(elapsed);
          const reviewed =
            pilot && (name === "FigCraft" || name === "PhotoCraft");
          return (
            <article
              key={name}
              className="min-w-0 border-t border-[var(--b-border-default)] pt-3"
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="m-0 flex min-w-0 items-center gap-2 text-base font-medium leading-tight">
                  {icon && (
                    <img
                      loading="lazy"
                      alt=""
                      width={30}
                      height={30}
                      decoding="async"
                      className="size-[30px] shrink-0 object-contain"
                      src={"/store-preview/" + icon}
                    />
                  )}
                  {name}
                </h3>
                <a
                  href="#matrix"
                  aria-label={article.grade}
                  className={
                    "shrink-0 text-4xl font-semibold tracking-tight hover:underline " +
                    colors[grade]
                  }
                >
                  {grade}
                </a>
              </div>
              {price && (
                <Metric
                  label={article.price}
                  href="#pricing"
                  tone={price.label.startsWith("Free") ? colors.A : colors.B}
                >
                  {price.label}
                </Metric>
              )}
              <Metric
                label={article.features}
                href="#matrix"
                tone={colors[featureGrade(core.ratio, null)]}
              >
                {core.points}
                <span className="sr-only">{" · " + core.detail}</span>
              </Metric>
              <Metric label={article.interface} href="#interface">
                {reviewed
                  ? "A−"
                  : views
                    ? views + (views === 1 ? article.screen : article.screens)
                    : "—"}
              </Metric>
              <Metric
                label={article.performance}
                tone={time ? colors.B : colors["—"]}
                href={performance ? "#performance" : undefined}
              >
                {reviewed && (
                  <span className="mr-1">{slug === "figma" ? "A−" : "C"}</span>
                )}
                <span>
                  {time ??
                    (local
                      ? "—"
                      : separate
                        ? separate +
                          (separate === 1 ? article.task : article.tasks)
                        : indirect
                          ? article.library
                          : article.untimed)}
                </span>
                {elapsed !== undefined && (
                  <span className="sr-only">{article.speed}</span>
                )}
              </Metric>
              <Metric
                label={article.sentiment}
                href="#reports"
                tone={
                  score === null
                    ? colors["—"]
                    : score >= 65
                      ? colors.A
                      : score >= 40
                        ? colors.C
                        : colors.D
                }
              >
                {score !== null && (
                  <span className="mr-1">{score + "/100"}</span>
                )}
                <span
                  className={
                    score === null
                      ? ""
                      : "font-normal text-xs text-[var(--b-text-secondary)]"
                  }
                >
                  {score !== null && issues
                    ? " · " + (total - issues) + article.scored
                    : total
                      ? total + (total === 1 ? " report" : " reports")
                      : article.none}
                </span>
                {total > 0 && score === null && (
                  <span className="sr-only">{reason}</span>
                )}
              </Metric>
              {pilot && (reviewed || name === "OpenPencil") && (
                <Metric
                  label={slug === "figma" ? article.fig : article.psd}
                  href="#file-compatibility"
                >
                  {reviewed && <span className="mr-1">B</span>}
                  <span>
                    {slug === "figma"
                      ? designMatch(reviewed ? "figcraft" : "pencil").match +
                        " median pixel match"
                      : article.exact}
                  </span>
                </Metric>
              )}
              {extra && (
                <Metric
                  label={article.additional}
                  href="#additional-features"
                  tone={colors[featureGrade(extra.ratio, null)]}
                >
                  {extra.points}
                  <span className="sr-only">{" · " + extra.detail}</span>
                </Metric>
              )}
            </article>
          );
        })}
      </div>
      {slug && (
        <details
          id="pricing"
          className="group scroll-mt-36 mt-3 text-sm text-[var(--b-text-secondary)]"
        >
          <summary className="flex items-center gap-2 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
            {article.terms}
            <IconChevronDown
              size={15}
              aria-hidden
              className="group-open:rotate-180"
            />
          </summary>
          {group.apps.map((name) => {
            const price = prices[name];
            return (
              price && (
                <p key={name} className="my-2 max-w-4xl">
                  <a
                    className="font-medium text-white underline underline-offset-4"
                    href={price.url}
                  >
                    {name} · {price.label}
                  </a>{" "}
                  {price.note}
                </p>
              )
            );
          })}
        </details>
      )}
      {caption && (
        <p className="mt-2 text-xs text-[var(--b-text-secondary)]">
          {article.median}{" "}
          <a className="underline underline-offset-4" href="#performance">
            {caption}
          </a>
        </p>
      )}
    </section>
  );
}

// Editorial content for the English comparison edition.
const article = {
  grading: "How we graded it",
  overview: "Feature grades",
  grade: "Feature coverage grade",
  scale: "Scoring · A ≥90% · B ≥75% · C ≥50% · D below 50%",
  method:
    "Scores show points earned out of possible points. Each supported feature earns one point. Partial support or a required mod earns half a point. Unavailable features earn zero. Unverified features are excluded from both points and possible totals.",
  weight:
    "’s grade combines 75% core and 25% additional coverage. Other grades use core features alone.",
  coreOnly: "Grades cover the core features in this comparison.",
  features: "Core features",
  full: "Full support",
  additional: "Additional features",
  interface: "Interface",
  screen: " screenshot",
  screens: " screenshots",
  terms: "US pricing and plan details · December 2026",
  performance: "Performance",
  task: " timing",
  tasks: " timings",
  library: "Library timings",
  untimed: "—",
  sentiment: "Sentiment",
  none: "No reports collected",
  scored: " scored",
  small: "Too few reports to score",
  issues: "Issue reports only",
  mostly: "Mostly issue reports",
  speed: "Lower is faster.",
  median: "Median time ·",
  fig: ".fig accuracy",
  psd: "PSD fidelity",
  exact: "12 of 22 exact matches",
  price: "Price",
};
