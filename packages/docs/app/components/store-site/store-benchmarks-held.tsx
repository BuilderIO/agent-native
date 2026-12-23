import { useState } from "react";
import { Link } from "react-router";

import { GridInner, PageSection } from "../website-redesign/page-grid";
import {
  benchmarkHref,
  benchmarkIndex,
  benchmarkMethodology,
} from "./benchmark-pages";
import {
  heldApps,
  heldFields,
  heldNote,
  heldWeights,
  rankHeld,
  type HeldApp,
} from "./held-ranking";
import { alternatives, alternativesPath } from "./store-alternatives-data";
import { storeApps } from "./store-content";
import { Grade, display } from "./store-grade";
import { StoreDisclaimer } from "./store-parts";
import { doesNotApply, gradeText, notGraded } from "./store-scoring";
import { useStorePath } from "./store-site-flag";
import { AppIcon } from "./store-tiles";

// The benchmark page as published before every app got a place. StoreBenchmarks replaces it.
const text = {
  heading: "Benchmark scores", // i18n-ignore: English research edition.
  adjust: "Score weights",
  reset: "Reset",
  fields: heldFields,
  gap: "Adjust the weights above to match what matters to you.",
  observations: "View timings",
  cli: "Scripted CLI speed",
  overall: "Overall",
  leaderboard: "Rankings",
  original: "Compared with",
  unranked: "Not ranked yet",
  app: "App",
};
const colors = ["#168477", "#75bfa4", "#daaa49", "#7197c6", "#aa8acc"];
const muted = "text-[var(--b-text-secondary)]";
const fine = "text-xs " + muted;
const rule = "border-t border-[var(--b-border-subtle)]";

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
function Ranking({
  rows,
  children,
}: {
  rows: readonly HeldApp[];
  children: React.ReactNode;
}) {
  const [weights, setWeights] = useState(heldWeights);
  const path = useStorePath();
  const result = rankHeld(rows, weights);
  const note = heldNote(result);
  // Weights do nothing while every app is missing a grade.
  const canRank = [...result.ranked, ...result.unranked].some(
    (row) => row.complete,
  );
  const listed = (row: Scored) => {
    const icon = storeApps.find((app) => app.id === row.id);
    if (!icon) throw new Error("Missing benchmark app " + row.id);
    return { ...row, icon, href: benchmarkHref(row, path) };
  };
  const ranked = result.ranked.map(listed);
  const unranked = result.unranked.map(listed);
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
          {note && (
            <p className={"mt-4 mb-0 max-w-[74ch] leading-relaxed " + muted}>
              {note}
            </p>
          )}
          {ranked.length > 0 && (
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
              {ranked.map((r) => (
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
                        style={{
                          flexBasis: p + "%",
                          backgroundColor: colors[i],
                        }}
                      />
                    ))}
                    <strong className="absolute end-0 shrink-0 self-center font-medium md:static md:mb-1">
                      {display(r.score)}
                    </strong>
                  </span>
                </a>
              ))}
            </div>
          )}
        </div>
        {canRank && (
          <div className="lg:border-s lg:border-[var(--b-border-subtle)] lg:ps-7">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="m-0 text-lg font-medium">{text.adjust}</h3>
              <button
                type="button"
                className="cursor-pointer text-xs underline! underline-offset-4"
                onClick={() => setWeights(heldWeights)}
              >
                {text.reset}
              </button>
            </div>
            {text.fields.slice(0, weights.length).map((label, i) => (
              <label key={label} className="mb-3 block text-sm">
                <span className="flex items-center gap-2">
                  <span
                    aria-hidden
                    className="h-2 w-4"
                    style={{ background: colors[i] }}
                  />
                  {label}
                  <span className="ms-auto tabular-nums">
                    {Math.round(weights[i] ?? 0)}%
                  </span>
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
                      redistribute(
                        weights,
                        i,
                        event.currentTarget.valueAsNumber,
                      ),
                    )
                  }
                />
              </label>
            ))}
            <p className={fine + " mt-4 leading-relaxed"}>{text.gap}</p>
          </div>
        )}
      </div>
      {[
        [text.leaderboard, ranked] as const,
        [text.unranked, unranked] as const,
      ].map(
        ([title, items]) =>
          items.length > 0 && (
            <div key={title} className={rule + " mt-7 pt-6"}>
              <h2 className="m-0 text-2xl font-medium tracking-tight">
                {title}
              </h2>
              <div className="mt-5 grid grid-cols-[1fr_1fr_6rem] items-center gap-2 text-sm lg:grid-cols-[1.45fr_1.3fr_6rem_repeat(5,1fr)]">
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
                {items.map((item) => (
                  <Row key={item.id} item={item} />
                ))}
              </div>
            </div>
          ),
      )}
    </section>
  );
}

type Scored = ReturnType<typeof rankHeld>["ranked"][number];
type Listed = Scored & {
  icon: Parameters<typeof AppIcon>[0]["app"];
  href: string;
};

function Row({ item: r }: { item: Listed }) {
  const cells = text.fields.map((field, i) => {
    const value = r.values[i] ?? null;
    return {
      label: r.id === "opencode" && i === 2 ? text.cli : field,
      value,
      text:
        i === 2 && r.timed
          ? text.observations
          : gradeText({ value, applies: i !== 1 || r.compares }),
    };
  });
  const overall = r.complete ? doesNotApply : notGraded;
  return (
    <a
      href={r.href}
      aria-label={[
        r.app,
        r.original,
        text.overall + " " + (r.score === null ? overall : display(r.score)),
        ...cells.map((cell) => cell.label + " " + cell.text),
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
        {r.score === null ? (
          <span className={fine + " whitespace-nowrap"}>{overall}</span>
        ) : (
          <Grade value={r.score} />
        )}
      </span>
      {cells.map(({ value, text: words }, i) => (
        <span key={i} className="hidden text-end lg:block">
          {value === null ? (
            <span className={fine}>{words}</span>
          ) : (
            <Grade value={value} />
          )}
          {r.id === "opencode" && i === 2 && (
            <span className={"block " + fine} title={text.cli}>
              CLI
            </span>
          )}
        </span>
      ))}
      {r.score === null && (
        <span className="col-span-full flex flex-wrap gap-x-5 gap-y-1 lg:hidden">
          {cells.map(
            ({ label, value }) =>
              value !== null && (
                <span
                  key={label}
                  className={"flex items-baseline gap-1.5 " + fine}
                >
                  {label}
                  <Grade value={value} />
                </span>
              ),
          )}
        </span>
      )}
    </a>
  );
}

type CategoryId = "all" | "creative" | "editors" | "office" | "data";
const copy = {
  pageTitle: benchmarkIndex.title,
  intro:
    "Compare each open-source app with the product it could replace. Choose a row to see the feature checks, file tests and measurements behind its score.",
  methodology: "How we score apps",
  resources: "Further reading",
  guides: "All comparison guides",
  methods: "Test files and scoring criteria",
  filterCategoryGroup: "Filter benchmarks by category",
  catAll: "All",
  catCreative: "Creative",
  catEditors: "Coding tools",
  catOffice: "Office",
  catData: "Data, diagrams & web",
};
const categoryOptions: { id: CategoryId; textKey: keyof typeof copy }[] = [
  { id: "all", textKey: "catAll" },
  { id: "creative", textKey: "catCreative" },
  { id: "editors", textKey: "catEditors" },
  { id: "office", textKey: "catOffice" },
  { id: "data", textKey: "catData" },
];

const guides = [...alternatives].sort((a, b) =>
  a.name.localeCompare(b.name, "en"),
);

const pillBase =
  "cursor-pointer border-b-2 border-transparent py-2 text-sm font-medium text-[var(--b-text-secondary)] hover:text-[var(--b-text-primary)] aria-pressed:border-current aria-pressed:text-[var(--b-text-primary)]";

export function HeldBenchmarks() {
  const path = useStorePath();
  const [category, setCategory] = useState<CategoryId>("all");
  const ranked = heldApps.filter(
    (app) => category === "all" || category === app.category,
  );
  return (
    <div className="builder-brand-tokens font-[family-name:var(--b-font-sans)] text-[var(--b-text-primary)]">
      <PageSection gridLines="edges" className="overflow-clip!">
        <GridInner className="flex flex-col gap-12 px-[var(--b-hero-px)] py-10 md:gap-16 md:py-12">
          <header className="flex flex-wrap items-baseline justify-between gap-3">
            <h1 className="m-0 text-balance text-[clamp(2.25rem,4.6vw,4.25rem)] font-medium leading-[1.03] tracking-[-0.045em]">
              {copy.pageTitle}
            </h1>
            <Link
              to={path(benchmarkMethodology.path)}
              className="inline-flex items-center gap-2 text-sm font-medium underline! underline-offset-4"
            >
              {copy.methodology}
            </Link>
            <p className="m-0 w-full max-w-[74ch] text-base leading-relaxed text-[var(--b-text-secondary)] sm:text-lg">
              {copy.intro}
            </p>
          </header>
          <Ranking rows={ranked}>
            <div
              role="group"
              aria-label={copy.filterCategoryGroup}
              className="flex flex-wrap gap-x-4"
            >
              {categoryOptions.map((opt) => (
                <button
                  type="button"
                  key={opt.id}
                  aria-pressed={category === opt.id}
                  onClick={() => setCategory(opt.id)}
                  className={pillBase}
                >
                  {copy[opt.textKey]}
                </button>
              ))}
            </div>
          </Ranking>

          <section className="border-t border-[var(--b-border-subtle)] pt-6">
            <h2 className="m-0 text-xl font-medium">{copy.resources}</h2>
            <nav className="mt-4 flex flex-wrap gap-x-6 gap-y-3 text-sm [&_a]:underline! [&_a]:underline-offset-4">
              <Link to={path(benchmarkMethodology.path) + "#evidence"}>
                {copy.methods}
              </Link>
            </nav>
          </section>
          <section className="border-t border-[var(--b-border-subtle)] pt-6">
            <h2 className="m-0 text-xl font-medium">
              <Link to={path(alternativesPath)} className="hover:underline">
                {copy.guides}
              </Link>
            </h2>
            <nav
              aria-label={copy.guides}
              className="mt-5 columns-2 gap-x-6 text-sm sm:columns-3 lg:columns-4"
            >
              {guides.map((guide) => (
                <Link
                  key={guide.slug}
                  to={path(guide.path)}
                  className="block break-inside-avoid py-2 [overflow-wrap:anywhere] hover:underline"
                >
                  {guide.name}
                </Link>
              ))}
            </nav>
          </section>
          <StoreDisclaimer />
        </GridInner>
      </PageSection>
    </div>
  );
}
