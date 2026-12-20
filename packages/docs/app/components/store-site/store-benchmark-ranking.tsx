import { useState } from "react";

import type { benchmarkRows } from "../../lib/store-report.server";
import { benchmarkPath } from "./benchmark-pages";
import { storeApps } from "./store-content";
import { development } from "./store-development";
import { useStorePath } from "./store-site-flag";
import { AppIcon } from "./store-tiles";

export type RankingRows = ReturnType<typeof benchmarkRows>;
type RankedApp = RankingRows[number] & {
  compatibility?: { passed: number; total: number; label: string } | undefined;
};
export const defaults = [40, 20, 20, 10, 10];
const text = {
  heading: "Benchmark scores", // i18n-ignore: English research edition.
  adjust: "Score weights",
  reset: "Reset",
  fields: [
    "Core features",
    "Compatibility",
    "Performance",
    "Active development",
    "User sentiment",
  ],
  gap: "Times with units show a measured task. Only scores out of 100 count toward the ranking. We redistribute the weight of any missing score.",
  cli: "Scripted CLI speed",
  overall: "Score",
  leaderboard: "Rankings",
  original: "Compared with",
  app: "App",
};
export const benchmarkFields = text.fields;
const colors = ["#168477", "#75bfa4", "#daaa49", "#7197c6", "#aa8acc"];
const muted = "text-[var(--b-text-secondary)]";
const fine = "text-xs " + muted;
const rule = "border-t border-[var(--b-border-subtle)]";

export function fitScore(row: RankedApp, weights: number[]) {
  const project = development(row.app);
  const total = row.supported + row.partial + row.missing + row.unknown;
  const values = [
    total ? ((row.supported + row.partial / 2) * 100) / total : null,
    row.compatibility?.total
      ? (row.compatibility.passed * 100) / row.compatibility.total
      : null,
    row.performance,
    project ? (project.archived ? 0 : (project.active * 100) / 12) : null,
    row.feedback,
  ];
  const sum = weights.reduce((n, w, i) => n + (values[i] === null ? 0 : w), 0);
  const parts = values.map((v, i) =>
    sum ? ((v ?? 0) * (weights[i] ?? 0)) / sum : 0,
  );
  return {
    ...row,
    values,
    parts,
    score: sum ? parts.reduce((a, b) => a + b, 0) : null,
    project,
    total,
  };
}

function redistribute(weights: number[], index: number, next: number) {
  const remaining = 100 - (weights[index] ?? 0);
  const nextWeights = weights.map((w, i) =>
    i === index
      ? next
      : Math.round(
          (100 - next) * (remaining ? w / remaining : 1 / (weights.length - 1)),
        ),
  );
  const largest = nextWeights.reduce(
    (best, w, i) =>
      i !== index && (best === index || w > (nextWeights[best] ?? 0))
        ? i
        : best,
    0,
  );
  nextWeights[largest] =
    (nextWeights[largest] ?? 0) + 100 - nextWeights.reduce((a, b) => a + b, 0);
  return nextWeights;
}
export const display = (v: number | null) =>
  v === null ? "—" : v.toFixed(1).replace(/\.0$/, "");
export function Ranking({
  rows,
  children,
}: {
  rows: RankedApp[];
  children: React.ReactNode;
}) {
  const [weights, setWeights] = useState(defaults);
  const path = useStorePath();
  const sorted = rows
    .map((row) => fitScore(row, weights))
    .sort(
      (a, b) => (b.score ?? -1) - (a.score ?? -1) || (a.app < b.app ? -1 : 1),
    );
  const items = sorted.map((r) => {
    const icon = storeApps.find((app) => app.id === r.id);
    if (!icon) throw new Error("Missing benchmark app " + r.id);
    return { ...r, icon, href: path(benchmarkPath(r.id)) };
  });
  return (
    <section className={rule + " pt-6"}>
      <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_16rem] lg:gap-8">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="m-0 text-2xl font-medium tracking-tight">
              {text.heading}
            </h2>
            {children}
          </div>
          <div className="relative mt-6 text-xs tabular-nums md:flex md:gap-1 md:ps-7">
            {[0, 25, 50, 75, 100].map((n) => (
              <div
                key={n}
                aria-hidden
                className={
                  "absolute inset-x-0 ms-7 hidden border-b border-[var(--b-border-subtle)] md:block " +
                  muted
                }
                style={{ top: 24 + (100 - n) * 1.9 }}
              >
                <span className="absolute end-full me-2 -translate-y-1/2">
                  {n}
                </span>
              </div>
            ))}
            {items.map((r) => (
              <a
                key={r.id}
                href={r.href}
                title={r.app + " · " + display(r.score)}
                aria-label={r.app + " · " + display(r.score)}
                className="group relative flex min-w-0 items-center gap-2 py-2 pe-10 hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 md:max-w-32 md:flex-1 md:flex-col md:gap-0 md:p-0 md:pt-6"
              >
                <span className="flex w-28 shrink-0 items-center gap-2 md:order-last md:mt-3 md:w-full md:flex-col md:gap-1">
                  <AppIcon app={r.icon} size={22} />
                  <span
                    className="max-w-full truncate leading-tight group-hover:underline md:text-[11px]"
                    title={r.app}
                  >
                    {r.app}
                  </span>
                </span>
                <span className="flex h-3 w-full md:h-[190px] md:max-w-11 md:flex-col-reverse">
                  {r.parts.map((p, i) => (
                    <span
                      key={i}
                      className="shrink-0"
                      style={{ flexBasis: p + "%", backgroundColor: colors[i] }}
                    />
                  ))}
                  <strong className="absolute end-0 shrink-0 self-center font-medium md:static md:mb-1">
                    {display(r.score)}
                  </strong>
                </span>
              </a>
            ))}
          </div>
        </div>
        <div className="lg:border-s lg:border-[var(--b-border-subtle)] lg:ps-7">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="m-0 text-lg font-medium">{text.adjust}</h3>
            <button
              type="button"
              className="cursor-pointer text-xs underline! underline-offset-4"
              onClick={() => setWeights(defaults)}
            >
              {text.reset}
            </button>
          </div>
          {text.fields.map((label, i) => (
            <label key={label} className="mb-3 block text-sm">
              <span className="flex items-center gap-2">
                <span
                  aria-hidden
                  className="h-2 w-4"
                  style={{ background: colors[i] }}
                />
                {label}
                <span className="ms-auto tabular-nums">{weights[i]}%</span>
              </span>
              <input
                className="mt-1 block w-full cursor-pointer"
                type="range"
                min="0"
                max="100"
                step="1"
                aria-label={label}
                value={weights[i]}
                style={{ accentColor: colors[i] }}
                onChange={(event) =>
                  setWeights(
                    redistribute(weights, i, event.currentTarget.valueAsNumber),
                  )
                }
              />
            </label>
          ))}
          <p className={fine + " mt-4 leading-relaxed"}>{text.gap}</p>
        </div>
      </div>
      <div className={rule + " mt-7 pt-6"}>
        <h2 className="m-0 text-2xl font-medium tracking-tight">
          {text.leaderboard}
        </h2>
        <div className="mt-5 grid grid-cols-[1fr_1fr_5rem] items-center gap-2 text-sm lg:grid-cols-[1.45fr_1.3fr_5rem_repeat(5,1fr)]">
          {[text.app, text.original, text.overall, ...text.fields].map(
            (field, i) => (
              <span
                className={
                  fine +
                  (i > 1 ? " text-end" : "") +
                  (i > 2 ? " hidden lg:block" : "")
                }
                key={field}
              >
                {field}
              </span>
            ),
          )}
          {items.map((r) => (
            <a
              key={r.id}
              href={r.href}
              aria-label={[
                r.app,
                r.original,
                text.overall + " " + display(r.score),
                ...text.fields.map(
                  (field, i) =>
                    (r.id === "opencode" && i === 2 ? text.cli : field) +
                    " " +
                    (i === 2 && r.reading
                      ? r.reading.task + " " + r.reading.time
                      : display(r.values[i] ?? null)),
                ),
              ].join(", ")}
              className={
                "group col-span-full grid grid-cols-subgrid items-center py-3 tabular-nums hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-offset-2 " +
                rule
              }
            >
              <span className="flex min-w-0 items-center gap-2 font-medium">
                <AppIcon app={r.icon} size={22} />
                <span className="[overflow-wrap:anywhere] group-hover:underline">
                  {r.app}
                </span>
              </span>
              <span className={muted}>{r.original}</span>
              <span className="text-end">
                <strong className="block text-base text-teal-300 light:text-teal-800">
                  {display(r.score)}
                </strong>
              </span>
              {r.values.map((value, i) => (
                <span key={i} className="hidden text-end lg:block">
                  {i === 2 && r.reading ? (
                    <>
                      {r.reading.time}
                      <span className={"block text-balance " + fine}>
                        {r.reading.task}
                      </span>
                    </>
                  ) : (
                    display(value)
                  )}
                  {r.id === "opencode" && i === 2 && (
                    <span className={"block " + fine} title={text.cli}>
                      CLI
                    </span>
                  )}
                </span>
              ))}
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
