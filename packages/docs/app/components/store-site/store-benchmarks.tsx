import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";

import choices from "../../../scripts/store-evidence/ranking.json";
import { Toggle } from "../website-redesign/ds/toggle";
import { GridInner, PageSection } from "../website-redesign/page-grid";
import {
  benchmarkHref,
  benchmarkIndex,
  benchmarkMethodology,
} from "./benchmark-pages";
import { alternatives, alternativesPath } from "./store-alternatives-data";
import { Ranking, type RankingRows } from "./store-benchmark-ranking";
import { storeApps } from "./store-content";
import { guideScore } from "./store-file-results";
import { display, letterGrade } from "./store-grade";
import { StoreDisclaimer } from "./store-parts";
import { benchmarkFields, rankApps } from "./store-scoring";
import { useStorePath } from "./store-site-flag";
import { AppIcon, FeatureCard } from "./store-tiles";
type CategoryId = "all" | "creative" | "editors" | "office" | "data";
const copy = {
  pageTitle: benchmarkIndex.title,
  pick: "Our pick for editing Photoshop files",
  pickReason:
    "The poster text stayed editable in Photoshop after a round trip through PhotoCraft. Fine edges on cutouts still needed work.",
  defaultScore: "Overall with default weights",
  readReview: "Read review",
  intro:
    "Which open source apps rank highest when speed or file compatibility matters most to you? Adjust the weights to see the order change. Open an app’s page to check which parts are paid or closed source.",
  methodology: "How we score apps",
  resources: "Further reading",
  guides: "All comparison guides",
  methods: "Test files and scoring criteria",
  filterCategoryGroup: "Filter benchmarks by category",
  original: "Original app",
  anyOriginal: "All",
  compare: "Compare the free {{name}} alternatives",
  tested: "At least 80% tested",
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

const wellTested = 80;
/** The filters in the address, in the order they narrow the list. */
const filterNames = ["category", "original", "tested"] as const;
type Filters = Partial<Record<(typeof filterNames)[number], string>>;

const guides = [...alternatives].sort((a, b) =>
  a.name.localeCompare(b.name, "en"),
);

const pillBase =
  "cursor-pointer border-b-2 border-transparent py-2 text-sm font-medium text-[var(--b-text-secondary)] hover:text-[var(--b-text-primary)] aria-pressed:border-current aria-pressed:text-[var(--b-text-primary)]";

export function StoreBenchmarks({ rows }: { rows: RankingRows }) {
  const path = useStorePath();
  const [params, setParams] = useSearchParams();
  // The server sends one page for every address, so the filters start after it loads.
  const [loaded, setLoaded] = useState(false);
  useEffect(() => setLoaded(true), []);
  const chosen = (name: (typeof filterNames)[number]) =>
    loaded ? params.get(name) : null;
  const setFilters = (filters: Filters) =>
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        for (const name of filterNames) {
          if (!(name in filters)) continue;
          const value = filters[name];
          if (value) next.set(name, value);
          else next.delete(name);
        }
        return next;
      },
      { preventScrollReset: true },
    );
  const category =
    categoryOptions.find(({ id }) => id === chosen("category"))?.id ?? "all";
  const everyone = rows.map(guideScore);
  const inCategory = everyone.filter(
    (app) => category === "all" || category === app.category,
  );
  const originals =
    category === "all"
      ? []
      : [
          ...new Map(
            rankApps(inCategory).ranked.map(({ slug, original }) => [
              slug,
              original,
            ]),
          ),
        ].sort(([, a], [, b]) => a.localeCompare(b, "en"));
  const original = originals.find(([slug]) => slug === chosen("original"));
  const tested = chosen("tested") === String(wellTested);
  const ranked = inCategory.filter(
    (app) =>
      (!original || app.slug === original[0]) &&
      (!tested || app.measured >= wellTested),
  );
  const filtered = category !== "all" || tested;
  const pick = !filtered && everyone.find((row) => row.id === "photocraft");
  const app = pick && storeApps.find(({ id }) => id === pick.id);
  const notes = original
    ? []
    : choices.notRanked
        .filter((app) => category === "all" || category === app.category)
        .map(({ why }) => why);
  return (
    <div className="builder-brand-tokens font-[family-name:var(--b-font-sans)] text-[var(--b-text-primary)]">
      <PageSection gridLines="edges" className="overflow-clip!">
        <GridInner className="flex flex-col gap-12 px-[var(--b-hero-px)] py-10 md:gap-16 md:py-12">
          <header className="flex flex-wrap items-baseline justify-between gap-3">
            <h1 className="m-0 text-balance text-[clamp(2.25rem,4.6vw,4.25rem)] font-medium leading-[1.03] tracking-[-0.045em]">
              {copy.pageTitle}
            </h1>
            <Link
              data-an-prefetch="viewport"
              to={path(benchmarkMethodology.path)}
              className="inline-flex items-center gap-2 text-sm font-medium underline! underline-offset-4"
            >
              {copy.methodology}
            </Link>
            <p className="m-0 w-full max-w-[74ch] text-base leading-relaxed text-[var(--b-text-secondary)] sm:text-lg">
              {copy.intro}
            </p>
          </header>
          {pick && app && pick.score != null && (
            <section aria-label={copy.pick} className="space-y-3">
              <h2 className="m-0 text-lg font-medium">{copy.pick}</h2>
              <FeatureCard
                to={benchmarkHref(pick, path)}
                name={app.name}
                icon={<AppIcon app={app} size={52} />}
                action={copy.readReview}
                summary={copy.pickReason}
                note={{
                  text: [
                    copy.defaultScore + " " + display(pick.score) + "/100",
                    ...pick.values.flatMap((value, i) =>
                      value == null
                        ? []
                        : [
                            benchmarkFields[i] +
                              " " +
                              letterGrade(value, benchmarkFields[i]),
                          ],
                    ),
                  ].join(" · "),
                }}
              />
            </section>
          )}
          <Ranking
            rows={ranked}
            everyone={filtered ? everyone : undefined}
            onClear={() =>
              setFilters({ category: "", original: "", tested: "" })
            }
            notes={notes}
          >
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
                  onClick={() =>
                    setFilters({
                      category: opt.id === "all" ? "" : opt.id,
                      original: "",
                    })
                  }
                  className={pillBase}
                >
                  {copy[opt.textKey]}
                </button>
              ))}
            </div>
            <div className="flex w-full flex-wrap items-center gap-x-6 gap-y-3 text-sm">
              {originals.length > 0 && (
                <label className="flex items-center gap-2 max-sm:w-full">
                  {copy.original}
                  <select
                    value={original?.[0] ?? ""}
                    onChange={(event) =>
                      setFilters({ original: event.currentTarget.value })
                    }
                    className="min-w-0 rounded-full border border-solid border-[var(--b-border-default)] bg-[var(--b-bg-raised)] px-3 py-2 text-sm text-[var(--b-text-primary)] max-sm:min-h-11 max-sm:flex-1"
                  >
                    <option value="">{copy.anyOriginal}</option>
                    {originals.map(([slug, name]) => (
                      <option key={slug} value={slug}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {original && (
                <Link
                  to={path(alternativesPath + original[0] + "/")}
                  className="underline! underline-offset-4 max-sm:py-2"
                >
                  {copy.compare.replace("{{name}}", original[1])}
                </Link>
              )}
              <label className="flex cursor-pointer items-center gap-2 max-sm:min-h-11 sm:ms-auto">
                {copy.tested}
                <Toggle
                  label={copy.tested}
                  checked={tested}
                  onChange={(on) =>
                    setFilters({ tested: on ? String(wellTested) : "" })
                  }
                />
              </label>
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
