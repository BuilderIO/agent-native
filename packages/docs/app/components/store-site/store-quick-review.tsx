import { IconArrowDown, IconChevronDown } from "@tabler/icons-react";
import type { ReactNode } from "react";

import typing from "../../../scripts/store-evidence/editors/m2/medians.json";
import saves from "../../../scripts/store-evidence/editors/save/results.json";
import exportsData from "../../../scripts/store-evidence/figexports/chart-input.json";
import large from "../../../scripts/store-evidence/psd-import/large.json";
import { additionalFeatures } from "./store-additional-features-data";
import type { Comparison } from "./store-alternatives-data";
import {
  communitySample,
  communityScore,
  pilotIds,
} from "./store-community-data";
import { options, prices } from "./store-comparison-sources";
import { matchedTasks, medianMs, type Fieldwork } from "./store-fieldwork";
import { type FeatureGrid, type Status } from "./store-photo-report-data";
import { reportPath } from "./store-report-shared";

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
  modHosts,
  selectHost,
}: {
  names: readonly string[];
  modHosts: ReadonlyMap<string, string>;
  selectHost: (id: string) => void;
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
            host = modHosts.get(name),
            grade = customGrade(name);
          if (!item) return null;
          return (
            <div key={name} className="flex flex-col items-start">
              <h3 className="m-0 flex w-full items-baseline justify-between text-base font-medium">
                <a href={item.url} className="underline underline-offset-4">
                  {name}
                </a>
                <span className={colors[grade]}>{grade}</span>
              </h3>
              <p className="mt-2 mb-0 grow leading-relaxed text-[var(--b-text-secondary)]">
                {item.note}
              </p>
              {host && (
                <a
                  className="mt-2 inline-flex items-center gap-1 text-sm font-medium underline-offset-4 hover:underline! focus-visible:underline!"
                  href="#editor-mods"
                  aria-label={article.mods + " · " + name}
                  onClick={() => selectHost(host)}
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

// Keep formats and workloads equally weighted, regardless of how long each takes.
function speedGrades(
  slug: string | undefined,
  names: readonly string[],
  trial?: Fieldwork["trial"],
) {
  let rows: (number | undefined)[][] = trial
    ? matchedTasks(names, trial).map((row) => row.values)
    : [];
  if (slug === "figma") {
    rows = ["PNG", "SVG", "PDF", "JPEG"].map((format) =>
      names.map(
        (name) =>
          exportsData.series.find((r) => r.app === name && r.format === format)
            ?.medianMs,
      ),
    );
  }
  if (slug === "vs-code") {
    const keys: Partial<Record<string, keyof typeof typing>> = {
      "VS Code": "VS",
      "VS Code (OSS)": "OSS",
      Lapce: "Lapce",
      CodeEdit: "CodeEdit",
      Zed: "Zed",
    };
    rows = [typing, saves.medians].map((data) =>
      names.map((name) => {
        const key = keys[name];
        return key && data[key];
      }),
    );
  }
  if (slug === "photoshop") {
    rows = (["openMs", "invertMs", "pngMs", "jpegMs"] as const).map((key) =>
      names.map((name) =>
        name === "PhotoCraft"
          ? large.photocraft[key]
          : name === "Photoshop"
            ? large.photoshop[key]
            : undefined,
      ),
    );
  }
  return names.map((_, i) => {
    const ratios = rows.flatMap((row) => {
      const time = row[i];
      const valid = row.filter(
        (ms): ms is number => ms !== undefined && ms > 0,
      );
      return time && valid.length >= 2 ? [time / Math.min(...valid)] : [];
    });
    if (ratios.length < 2) return "—";
    const ratio = medianMs(ratios);
    return ratio <= 1.25 ? "A" : ratio <= 2 ? "B" : ratio <= 4 ? "C" : "D";
  });
}

function Metric({
  label,
  href,
  tone = muted,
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
  const weighted =
    tracker &&
    group.apps.includes(tracker.app) &&
    tracker.rows.some((row) => row.status !== "unknown");
  const speed = speedGrades(slug, group.apps, fieldwork?.trial);
  const performance =
    fieldwork?.trial ||
    slug === "photoshop" ||
    slug === "figma" ||
    slug === "miro" ||
    slug === "vs-code";
  return (
    <section aria-label={article.overview} className="min-w-0">
      <div className="mb-4 relative">
        <h2 className="m-0 text-lg font-medium tracking-tight sm:text-xl">
          {article.overview}
        </h2>
        <details
          id="pricing"
          className="group scroll-mt-36 text-sm leading-5 text-[var(--b-text-secondary)]"
        >
          <summary className="absolute end-0 top-1 flex cursor-pointer text-xs sm:text-sm list-none items-center gap-1 [&::-webkit-details-marker]:hidden">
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
              {weighted ? (
                <>
                  {tracker.app + article.weight}{" "}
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
                </>
              ) : (
                article.coreOnly
              )}
            </p>
            <p>{article.speed}</p>
            <p>{article.sentimentRule}</p>
            <p>{article.customRule}</p>
            <a
              href={reportPath + "#method"}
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
          const { score } = communityScore(
            feedback?.sources ?? sample?.sources ?? [],
          );
          const core = coverage(
            group.rows.map((row) => row.values.at(i) ?? "unknown"),
          );
          const extra =
            tracker?.app === name
              ? coverage(tracker.rows.map((row) => row.status))
              : undefined;
          const grade = featureGrade(core, extra ?? null);
          const custom = customGrade(name),
            timing = speed[i] ?? "—";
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
                tone={colors[timing]}
                href={performance ? "#performance" : undefined}
              >
                {timing}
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
  overview: "Feature grades",
  grade: "Feature coverage grade",
  scale: "Scoring · A ≥90% · B ≥75% · C ≥50% · D below 50%",
  method:
    "Each supported feature earns one point. Partial support or a required mod earns half a point. Unavailable features earn zero. Unverified features are excluded from both points and possible totals.",
  weight:
    "’s grade combines 75% core and 25% additional coverage. Other grades use core features alone.",
  coreOnly: "Grades cover the core features in this comparison.",
  custom: "Customization",
  mods: "Customize with mods",
  additional: "Additional features",
  customRule:
    "Customization · A for editable app source, B for extensions, scripting or APIs, C for documented settings or templates. Mods let you change a workflow without rebuilding the app.",
  sentimentRule:
    "Sentiment · Positive reports earn one point and mixed reports earn half. We exclude support forums and require at least 20 other reports and at least half the sample from outside support forums. A dash means there’s too little evidence to grade.",
  speed:
    "Performance · We compare at least two shared tasks with three or more runs each. Divide each median time by the fastest median for that task, then take the median ratio. A up to 1.25×, B up to 2×, C up to 4×, D above 4×. These grades cover the tested setups only.",
  terms: "US prices · December 2026",
  performance: "Performance",
  sentiment: "Sentiment",
  price: "Price",
};
