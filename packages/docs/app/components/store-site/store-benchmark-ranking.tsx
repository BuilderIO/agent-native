import { useEffect, useState } from "react";

import type { benchmarkRows } from "../../lib/store-report.server";
import { alternativesPath } from "./store-alternatives-data";
import { storeApps } from "./store-content";
import { development } from "./store-development";
import { useStorePath } from "./store-site-flag";
import { AppIcon } from "./store-tiles";

export type RankingRows = ReturnType<typeof benchmarkRows>;
type RankedApp = RankingRows[number] & {
  compatibility?: { passed: number; total: number; label: string } | undefined;
};
const defaults = [40, 20, 20, 10, 10];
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
  hint: "Select an app to see the tests behind its score.",
  gap: "A dash means we lack comparable data. We redistribute that weight across the available scores.",
  noFeedback: "No eligible source reached 40 reports.",
  noFiles: "No comparable file test.",
  noTiming: "Fewer than two matched tasks.",
  cli: "Scripted client tasks, without AI inference.",
  browser: "Local record, download, search and history tasks.",
  overall: "Score",
  leaderboard: "Rankings",
  original: "Compared with",
  app: "App",
  full: "fully supported",
  partial: "partial",
  missing: "missing",
  unknown: "unverified",
  weeks: "active weeks",
  reports: "reports",
  guide: "Read full comparison",
  checks: "View benchmarks",
};
const colors = ["#168477", "#75bfa4", "#daaa49", "#7197c6", "#aa8acc"];
const muted = "text-[var(--b-text-secondary)]";
const fine = "text-xs " + muted;
const rule = "border-t border-[var(--b-border-subtle)]";
const button = "cursor-pointer underline! underline-offset-4";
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
const display = (v: number | null) =>
  v === null ? "—" : v.toFixed(1).replace(/\.0$/, "");
const sectionFor: Record<string, string> = {
  photoshop: "photoshop-psd",
  figma: "figma-fidelity",
  "vs-code": "editors-open",
  datagrip: "sql-csv-export",
  miro: "diagrams-svg",
};
export function Ranking({
  rows,
  children,
}: {
  rows: RankedApp[];
  children: React.ReactNode;
}) {
  const [weights, setWeights] = useState(defaults);
  const [selected, setSelected] = useState("");
  useEffect(() => {
    const syncRow = () => {
      const hash = window.location.hash;
      if (hash.startsWith("#fit-")) setSelected(hash.slice(5));
      else if (!hash) setSelected("");
    };
    syncRow();
    window.addEventListener("hashchange", syncRow);
    return () => window.removeEventListener("hashchange", syncRow);
  }, []);
  function toggleRow(id: string) {
    const next = selected === id ? "" : id;
    setSelected(next);
    window.history.replaceState(
      window.history.state,
      "",
      window.location.pathname +
        window.location.search +
        (next ? "#fit-" + next : ""),
    );
  }
  const path = useStorePath();
  const sorted = rows
    .map((row) => fitScore(row, weights))
    .sort(
      (a, b) => (b.score ?? -1) - (a.score ?? -1) || (a.app < b.app ? -1 : 1),
    );
  const items = sorted.map((r) => {
    const icon = storeApps.find((app) => app.id === r.id);
    if (!icon) throw new Error("Missing benchmark app " + r.id);
    return { ...r, icon };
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
          <div className="mt-6 overflow-x-auto pb-1">
            <div
              className="relative flex gap-1 pl-7 text-xs tabular-nums"
              style={{ minWidth: items.length * 54 + 28 }}
            >
              {[0, 25, 50, 75, 100].map((n) => (
                <div
                  key={n}
                  aria-hidden
                  className={
                    "absolute inset-x-0 ms-7 border-b border-[var(--b-border-subtle)] " +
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
                  href={"#fit-" + r.id}
                  aria-label={r.app + " · " + display(r.score)}
                  onClick={() => setSelected(r.id)}
                  className="relative flex min-w-0 max-w-32 flex-1 flex-col items-center text-center hover:opacity-80"
                >
                  <div className="flex h-[214px] w-full max-w-11 flex-col justify-end">
                    <strong className="mb-1 font-medium">
                      {display(r.score)}
                    </strong>
                    {r.parts.map((p, i) => (
                      <span
                        key={i}
                        style={{
                          height: p * 1.9,
                          backgroundColor: colors[i],
                          order: colors.length - i,
                        }}
                      />
                    ))}
                  </div>
                  <div className="mt-3">
                    <AppIcon app={r.icon} size={22} />
                  </div>
                  <span
                    className="mt-1 max-w-full truncate text-[11px] leading-tight"
                    title={r.app}
                  >
                    {r.app}
                  </span>
                </a>
              ))}
            </div>
          </div>
        </div>
        <div className="lg:border-s lg:border-[var(--b-border-subtle)] lg:ps-7">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="m-0 text-lg font-medium">{text.adjust}</h3>
            <button
              type="button"
              className={button + " text-xs"}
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
        <p className={muted + " mt-2 mb-5 text-sm"}>{text.hint}</p>
        <div className="grid grid-cols-[1fr_1fr_4rem] items-center gap-2 text-sm lg:grid-cols-[1.45fr_1.3fr_0.6fr_repeat(5,1fr)]">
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
            <div key={r.id} className="col-span-full grid grid-cols-subgrid">
              <button
                type="button"
                id={"fit-" + r.id}
                aria-label={[
                  r.app,
                  r.original,
                  text.overall + " " + display(r.score),
                  ...text.fields.map(
                    (field, i) => field + " " + display(r.values[i] ?? null),
                  ),
                ].join(", ")}
                aria-expanded={selected === r.id}
                onClick={() => toggleRow(r.id)}
                className={
                  "col-span-full grid cursor-pointer scroll-mt-28 grid-cols-subgrid items-center py-3 text-start tabular-nums hover:bg-black/5 " +
                  rule
                }
              >
                <span className="flex min-w-0 items-center gap-2 font-medium">
                  <AppIcon app={r.icon} size={22} />
                  <span className="[overflow-wrap:anywhere]">{r.app}</span>
                </span>
                <span className={muted}>{r.original}</span>
                <strong className="text-end text-base text-teal-300 light:text-teal-800">
                  {display(r.score)}
                </strong>
                {r.values.map((value, i) => (
                  <span key={i} className="hidden text-end lg:block">
                    {display(value)}
                  </span>
                ))}
              </button>
              {selected === r.id && (
                <div className="col-span-full grid gap-4 pb-6 pt-2 sm:grid-cols-2 lg:grid-cols-5">
                  {[
                    r.supported +
                      "/" +
                      r.total +
                      " " +
                      text.full +
                      " · " +
                      r.partial +
                      " " +
                      text.partial +
                      " · " +
                      r.missing +
                      " " +
                      text.missing +
                      " · " +
                      r.unknown +
                      " " +
                      text.unknown,
                    r.compatibility
                      ? r.compatibility.passed +
                        "/" +
                        r.compatibility.total +
                        " " +
                        r.compatibility.label
                      : text.noFiles,
                    r.performance === null
                      ? text.noTiming
                      : r.slug === "claude-code"
                        ? text.cli
                        : text.browser,
                    r.project ? r.project.active + "/12 " + text.weeks : "—",
                    r.reports
                      ? r.reports + " " + text.reports
                      : text.noFeedback,
                  ].map((note, i) => (
                    <div key={i}>
                      <div className="font-medium">
                        {text.fields[i]} · {display(r.values[i] ?? null)}
                      </div>
                      <div className={muted + " mt-1"}>{note}</div>
                    </div>
                  ))}
                  <div className="flex flex-wrap gap-5 sm:col-span-full">
                    <a
                      className={button}
                      href={
                        r.performance !== null
                          ? path(alternativesPath + r.slug + "/") +
                            "#performance"
                          : "#" + (sectionFor[r.slug] ?? "office-fidelity")
                      }
                    >
                      {text.checks}
                    </a>
                    <a
                      className={button}
                      href={path(alternativesPath + r.slug + "/")}
                    >
                      {text.guide}
                    </a>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
