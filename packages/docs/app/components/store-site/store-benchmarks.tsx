import { useState } from "react";
import { Link } from "react-router";

import { GridInner, PageSection } from "../website-redesign/page-grid";
import {
  benchmarkIndex,
  benchmarkMethodology,
  codingStudy,
} from "./benchmark-pages";
import { alternatives, alternativesPath } from "./store-alternatives-data";
import { fileResult } from "./store-benchmark-compatibility";
import { Ranking, type RankingRows } from "./store-benchmark-ranking";
import { StoreDisclaimer } from "./store-parts";
import { useStorePath } from "./store-site-flag";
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

export function StoreBenchmarks({ rows }: { rows: RankingRows }) {
  const path = useStorePath();
  const [category, setCategory] = useState<CategoryId>("all");
  const ranked = rows
    .filter((r) => category === "all" || category === r.category)
    .map((row) => ({ ...row, compatibility: fileResult(row.app) }));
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
              {(category === "all" || category === "editors") && (
                <Link to={path(codingStudy.path) + codingStudy.hash}>
                  {codingStudy.title}
                </Link>
              )}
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
