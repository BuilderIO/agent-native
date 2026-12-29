import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";

import choices from "../../../scripts/store-evidence/ranking.json";
import { GridInner, PageSection } from "../website-redesign/page-grid";
import { benchmarkIndex, benchmarkMethodology } from "./benchmark-pages";
import { reviewsDirectory } from "./reviews-directory";
import { alternatives, alternativesPath } from "./store-alternatives-data";
import { FeedbackComparison } from "./store-benchmark-feedback";
import { Ranking, type RankingRows } from "./store-benchmark-ranking";
import { guideScore } from "./store-file-results";
import { StoreDisclaimer } from "./store-parts";
import { defaults, rankApps } from "./store-scoring";
import { useStorePath } from "./store-site-flag";
const copy = {
  overall: "Overall rankings",
  all: "Show all",
  pageTitle: benchmarkIndex.title,
  intro:
    "Compare open source apps on everyday tasks. Select Edit weights to change how much each grade counts.",
  methodology: "How we review",
  resources: "Further reading",
  guides: "All comparison guides",
  methods: "Test files and scoring criteria",
};
const categories = {
  creative: "Creative tools",
  editors: "Developer tools",
  office: "Office tools",
  data: "Data, diagrams & web",
} as const;
const guides = [...alternatives].sort((a, b) =>
  a.name.localeCompare(b.name, "en"),
);

export function StoreBenchmarks({ rows }: { rows: RankingRows }) {
  const path = useStorePath();
  const [params] = useSearchParams();
  const [tables, setTables] = useState(false);
  const [weights, setWeights] = useState(defaults);
  const everyone = rows.map(guideScore);
  const ranked = rankApps(everyone).ranked.filter((r) => r.rank != null);
  const places = new Map(
    rankApps(everyone, weights).ranked.map(
      ({ id, rank }) => [id, rank] as const,
    ),
  );
  const category = params.get("category");
  const original = params.get("original");
  useEffect(() => {
    if (category && Object.hasOwn(categories, category))
      document.getElementById(category)?.scrollIntoView();
  }, [category]);
  function group(id: keyof typeof categories) {
    const apps = everyone.filter((r) => r.category === id);
    if (!apps.length) return null;
    const selected =
      id === category && original
        ? apps.filter((r) => r.slug === original)
        : [];
    return (
      <div id={id} className="scroll-mt-24">
        {selected.length > 0 && (
          <Link
            to={path(benchmarkIndex.path) + "#" + id}
            className="underline!"
          >
            {copy.all} {categories[id]}
          </Link>
        )}
        <Ranking
          title={
            selected.length
              ? "Alternatives to " + selected[0]?.original
              : categories[id]
          }
          rows={selected.length ? selected : apps}
          places={places}
          notes={[]}
          tables={tables}
          weights={weights}
          setWeights={setWeights}
        />
      </div>
    );
  }
  return (
    <div className="builder-brand-tokens font-[family-name:var(--b-font-sans)] text-[var(--b-text-primary)]">
      <PageSection gridLines="edges" className="overflow-clip!">
        <GridInner className="flex flex-col gap-7 px-[var(--b-hero-px)] py-8 md:gap-10 md:py-12">
          <header className="flex flex-wrap items-baseline justify-between gap-3">
            <h1 className="m-0 text-balance text-[clamp(2.25rem,4.6vw,4.25rem)] font-medium leading-[1.03] tracking-[-0.045em]">
              {copy.pageTitle}
            </h1>
            <p className="m-0 w-full max-w-[74ch] text-base leading-relaxed text-[var(--b-text-secondary)] sm:text-lg lg:order-last">
              {copy.intro}{" "}
              <Link
                to={path(benchmarkMethodology.path)}
                className="text-sm underline! underline-offset-4"
              >
                {copy.methodology}
              </Link>
            </p>
            <div className="flex rounded-xl bg-[var(--b-bg-subtle)] p-1 text-sm">
              {["Charts", "Tables"].map((name, i) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={tables === Boolean(i)}
                  className="cursor-pointer rounded-lg px-4 py-2 aria-pressed:bg-[var(--b-bg-raised)] aria-pressed:shadow-sm"
                  onClick={() => setTables(Boolean(i))}
                >
                  {name}
                </button>
              ))}
            </div>
          </header>
          <Ranking
            title={copy.overall}
            rows={everyone}
            notes={choices.notRanked.map((app) => app.why)}
            tables={tables}
            weights={weights}
            setWeights={setWeights}
          />
          {group("creative")}
          {group("editors")}
          <FeedbackComparison rows={ranked} tables={tables} />
          {group("office")}
          {group("data")}
          <FeedbackComparison rows={ranked} tables={tables} tests />
          <section className="border-t border-[var(--b-border-subtle)] pt-6">
            <h2 className="m-0 text-xl font-medium">{copy.resources}</h2>
            <nav className="mt-4 flex flex-wrap gap-x-6 gap-y-3 text-sm [&_a]:underline! [&_a]:underline-offset-4">
              <Link to={path(benchmarkMethodology.path) + "#evidence"}>
                {copy.methods}
              </Link>
              <Link to={path(reviewsDirectory.path)}>
                {reviewsDirectory.title}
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
