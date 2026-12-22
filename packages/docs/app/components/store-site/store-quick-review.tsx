import { IconArrowDown, IconChevronDown } from "@tabler/icons-react";
import type { ReactNode } from "react";

import { benchmarkMethodology } from "./benchmark-pages";
import { pairedFeatures } from "./store-additional-features";
import { additionalFeatures } from "./store-additional-features-data";
import type { Comparison } from "./store-alternatives-data";
import {
  communitySample,
  benchmarkFeedback,
  pilotIds,
} from "./store-community-data";
import { options, prices } from "./store-comparison-sources";
import {
  development,
  developmentTitle,
  developmentRule,
} from "./store-development";
import { EditorLabel } from "./store-editor-label";
import { speedRatios, type Fieldwork } from "./store-fieldwork";
import { Grade } from "./store-grade";
import { Highlights } from "./store-highlights";
import { performanceReading } from "./store-performance-reading";
import { type FeatureGrid, type Status } from "./store-photo-report-data";
import { reviews, reviewCopy } from "./store-review-data";

const green = "text-emerald-300 light:text-emerald-800";
const yellow = "text-amber-200 light:text-amber-800";
const red = "text-rose-300 light:text-rose-800";
const muted = "text-[var(--b-text-secondary)]";
const colors = { A: green, B: yellow, C: yellow, D: red, "—": muted };
function customGrade(name: string) {
  switch (options[name]?.level ?? "unknown") {
    case "source":
      return "A";
    case "extensions":
      return "B";
    case "settings":
      return "C";
    default:
      return "—";
  }
}

export function Customization({
  names,
  modLinks,
  showGrade = true,
}: {
  showGrade?: boolean;
  names: readonly string[];
  modLinks?: ReadonlyMap<
    string,
    { href: "#editor-mods" | "#mods"; onClick?: () => void }
  >;
}) {
  return (
    <section
      id="customization"
      className="scroll-mt-32 border-t border-[var(--b-border-subtle)] pt-8"
    >
      <h2 className="m-0 text-2xl font-medium tracking-tight">
        {article.custom}
      </h2>
      <div className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {names.map((name) => {
          const item = options[name],
            modLink = modLinks?.get(name),
            grade = customGrade(name);
          if (!item) return null;
          return (
            <div key={name} className="flex flex-col items-start">
              <h3 className="m-0 flex w-full items-baseline justify-between text-base font-medium">
                <a href={item.url} className="underline underline-offset-4">
                  <EditorLabel name={name} />
                </a>
                {showGrade && <span className={colors[grade]}>{grade}</span>}
              </h3>
              <p className="mt-2 mb-0 grow leading-relaxed text-[var(--b-text-secondary)]">
                {item.note}
              </p>
              {modLink && (
                <a
                  className="mt-2 inline-flex items-center gap-1 text-sm font-medium underline-offset-4 hover:underline! focus-visible:underline!"
                  href={modLink.href}
                  aria-label={article.mods + " · " + name}
                  onClick={modLink.onClick}
                >
                  {article.mods} <IconArrowDown size={15} aria-hidden />
                </a>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function coverage(values: Status[]) {
  const scored = values.filter((status) => status !== "unknown");
  return scored.length
    ? scored.reduce(
        (n, status) =>
          n + (status === "verified" ? 1 : status === "missing" ? 0 : 0.5),
        0,
      ) / scored.length
    : null;
}

function featureGrade(core: number | null, extra: number | null) {
  if (core === null) return "—";
  const ratio = extra === null ? core : (3 * core + extra) / 4;
  return ratio >= 0.9 ? "A" : ratio >= 0.75 ? "B" : ratio >= 0.5 ? "C" : "D";
}

function Metric({
  label,
  detail,
  href,
  tone = muted,
  children,
}: {
  label: string;
  detail?: string;
  href?: string | undefined;
  tone?: string;
  children: ReactNode;
}) {
  const content = (
    <>
      <span className="text-[var(--b-text-secondary)]">
        {label}
        {detail && <span className="block text-xs leading-4">{detail}</span>}
      </span>
      <span
        className={
          (detail ? "shrink-0 " : "min-w-0 ") +
          "text-right font-semibold tabular-nums " +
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

export function EditorPrices({ names }: { names: readonly string[] }) {
  return (
    <section
      id="prices"
      className="grid gap-4 min-w-0 scroll-mt-32 border-t border-[var(--b-border-subtle)] pt-8"
    >
      <h2 className="m-0 text-2xl font-medium tracking-tight">
        {reviewCopy.cost}
      </h2>
      <p className="m-0 max-w-[74ch] text-base leading-relaxed text-[var(--b-text-secondary)]">
        {reviewCopy.plans}
      </p>
      <dl className="m-0 max-w-3xl">
        {names.map((name) => {
          const price = prices[name];
          return (
            price && (
              <div
                className="grid grid-cols-[1fr_auto] gap-2 border-b border-[var(--b-border-subtle)] py-3"
                key={name}
              >
                <dt>
                  {reviews.some((review) => review.name === name) ? (
                    <a
                      className="hover:underline"
                      href={
                        reviews.find((review) => review.name === name)?.path
                      }
                    >
                      {name}
                    </a>
                  ) : (
                    name
                  )}
                </dt>
                <dd className="m-0">
                  <a
                    className="text-sm font-medium underline! underline-offset-4"
                    href={price.url}
                  >
                    {price.label}
                  </a>
                </dd>
                <dd className="col-span-2 m-0 text-sm text-[var(--b-text-secondary)]">
                  <Highlights text={price.note} />
                </dd>
              </div>
            )
          );
        })}
      </dl>
    </section>
  );
}

export function GroupQuickReview({
  group,
  guide,
  fieldwork,
  slug = guide?.slug,
}: {
  group: FeatureGrid;
  guide?: Comparison | undefined;
  fieldwork?: Fieldwork | undefined;
  slug?: string | undefined;
}) {
  const tracker = slug ? additionalFeatures[slug] : undefined;
  const paired = slug ? pairedFeatures(slug, group.apps) : [];
  const unverified = group.apps.flatMap((name, i) => {
    const count = group.rows.filter(
      (row) => (row.values.at(i) ?? "unknown") === "unknown",
    ).length;
    return count ? [name + " " + count] : [];
  });
  const speed = speedRatios(group.apps, fieldwork?.trial, slug).map((ratio) =>
    ratio === null ? null : 100 / ratio,
  );
  const graded = speed.some((score) => score !== null);
  return (
    <section
      id="prices"
      aria-label={article.coverage}
      className="min-w-0 scroll-mt-32"
    >
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="m-0 text-2xl font-medium tracking-tight">
          {article.overview}
        </h2>
        <details
          id="pricing"
          className="group scroll-mt-36 open:w-full text-sm leading-5 text-[var(--b-text-secondary)]"
        >
          <summary className="flex cursor-pointer text-xs sm:text-sm list-none items-center gap-1 [&::-webkit-details-marker]:hidden">
            {article.grading}
            <IconChevronDown
              size={16}
              aria-hidden
              className="group-open:rotate-180"
            />
          </summary>
          <div className="mt-3 max-w-4xl space-y-2">
            <p className="font-medium text-[var(--b-text-primary)]">
              {article.terms}
            </p>
            {group.apps.map((name) => {
              const price = prices[name];
              return (
                price && (
                  <p key={name} className="my-2 max-w-4xl">
                    <a
                      className="font-medium text-[var(--b-text-primary)] underline underline-offset-4"
                      href={price.url}
                    >
                      {name} · {price.label}
                    </a>{" "}
                    {price.note}
                  </p>
                )
              );
            })}

            <p>
              {article.scale} {article.method}{" "}
              {paired.length ? article.weight : article.coreOnly}{" "}
              {tracker && group.apps.includes(tracker.app) && (
                <a
                  className="underline"
                  href="#additional-features"
                  onClick={() => {
                    const target = document.getElementById(
                      "additional-features",
                    );
                    if (target instanceof HTMLDetailsElement)
                      target.open = true;
                  }}
                >
                  {article.additional}
                </a>
              )}
            </p>
            {unverified.length > 0 && (
              <p>
                {article.unverified} {unverified.join(" · ")}
              </p>
            )}
            {graded && (
              <p>{slug === "vs-code" ? article.editorSpeed : article.speed}</p>
            )}
            <p>{article.sentimentRule}</p>
            <p>{article.customRule}</p>
            <p>
              {developmentTitle} · {developmentRule}
            </p>
            <a
              href={benchmarkMethodology.path + "#limits"}
              className="inline-block underline! underline-offset-4"
            >
              {article.study}
            </a>
          </div>
        </details>
      </div>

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
          const { score } = benchmarkFeedback(
            feedback?.sources ?? sample?.sources ?? [],
          );
          const core = coverage(
            group.rows.map((row) => row.values.at(i) ?? "unknown"),
          );
          const extra = coverage(
            paired.map((row) =>
              tracker?.reference === name ? "verified" : row.status,
            ),
          );
          const grade = featureGrade(core, extra);
          const activity = development(name);
          const custom = customGrade(name),
            timing = speed[i];
          const reading =
            !timing &&
            [fieldwork?.trial, ...(fieldwork?.additionalTrials ?? [])].some(
              (t) => t && performanceReading(name, t),
            );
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
                  tone={
                    price.label === "Unavailable"
                      ? red
                      : price.label === "Free" ||
                          price.label === "Included with Mac"
                        ? green
                        : yellow
                  }
                >
                  {price.label}
                </Metric>
              )}
              <Metric
                label={article.performance}
                href={timing != null || reading ? "#performance" : undefined}
              >
                {timing != null ? (
                  <Grade value={timing} />
                ) : reading ? (
                  article.observations
                ) : (
                  article.untimed
                )}
              </Metric>
              <Metric
                label={article.sentiment}
                href="#reports"
                tone={
                  score === null
                    ? muted
                    : score >= 65
                      ? green
                      : score >= 40
                        ? yellow
                        : red
                }
              >
                {score === null ? "—" : score + "/100"}
              </Metric>
              <Metric
                label={article.custom}
                href="#customization"
                tone={colors[custom]}
              >
                {custom}
              </Metric>
              <Metric
                label={
                  activity?.kind === "releases"
                    ? activity.label
                    : developmentTitle
                }
                href="#development"
                tone={colors[activity?.grade ?? "—"]}
              >
                {activity?.grade ?? "—"}
              </Metric>
            </article>
          );
        })}
      </div>
    </section>
  );
}

// Editorial content for the English comparison edition.
const article = {
  grading: "Grading & pricing",
  study: "How we tested the apps and analyzed feedback",
  overview: "Pricing and feature coverage",
  coverage: "Feature grades",
  grade: "Feature coverage grade",
  scale: "Scoring · A ≥90% · B ≥75% · C ≥50% · D below 50%",
  method:
    "Each supported feature earns one point. Partial support or a required mod earns half a point. Unavailable features earn zero. Unverified features are excluded from both points and possible totals.",
  weight:
    "The feature coverage letters here use 75% core and 25% additional features. Only core features count toward the overall benchmark. The original gets full credit for the documented features used as the baseline. We skip unverified extras for both apps.",
  coreOnly: "Grades cover core features only.",
  unverified: "Unverified core features ·",
  custom: "Customization",
  mods: "Customize with mods",
  additional: "Additional features",
  customRule:
    "Customization · A for editable app source, B for extensions, scripting or APIs, C for documented settings or templates. Mods let you change a workflow without rebuilding the app.",
  sentimentRule:
    "Sentiment · Positive reports earn one point and mixed reports earn half. We exclude support forums and only score sources with at least 40 firsthand reports. A dash means there’s too little evidence to grade.",
  editorSpeed:
    "Performance · We timed two separate tasks in four desktop editors. We measured how soon text appeared after launch and how soon an edit appeared in an already open file. We leave the separate save and extension tests out of the grade.",
  speed:
    "Performance · We grade at least two shared tasks with three or more runs each. We divide 100 by the median slowdown relative to each task’s fastest time.",
  observations: "View timings",
  terms: "US prices · December 2026",
  performance: "Performance",
  untimed: "No timing",
  sentiment: "Sentiment",
  price: "Price",
};
