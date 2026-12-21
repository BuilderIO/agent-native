import { benchmarkPairs } from "../components/store-site/benchmark-pages";
import { guideScreens } from "../components/store-site/store-alternatives";
import { alternatives } from "../components/store-site/store-alternatives-data";
import {
  pilotIds,
  communitySample,
} from "../components/store-site/store-community-data";
import { comparisonPage } from "../components/store-site/store-comparison";
import type { Feedback } from "../components/store-site/store-fieldwork";
import en from "../i18n/en-US";
import { benchmarkGuide } from "./store-report.server";
export function benchmarkDetail(id: string) {
  const pair = benchmarkPairs.find((p) => p.id === id);
  if (!pair) return null;
  if (id === "t3-code") return { pair, kind: "coding" as const };
  const guide = alternatives.find((g) => g.slug === pair.slug);
  if (!guide) return null;
  const result = benchmarkGuide(guide);
  if (!result) return null;
  const { rows: rankings, grid, fieldwork, original } = result;
  const row = rankings.find((r) => r.id === id);
  if (!row) return null;
  const candidate = grid.apps.indexOf(row.app);
  const name = grid.apps[original];
  if (!name || candidate < 0) throw Error("Missing pair for " + id);
  const apps = [name, row.app];
  const indices = [original, candidate];
  const rows = grid.rows.map((r) => ({
    ...r,
    values: indices.map((i) => r.values[i] ?? ("unknown" as const)),
    sources: indices.map((i) => r.sources[i] ?? ""),
    tested: indices.flatMap((i, index) =>
      r.tested?.includes(i) ? [index] : [],
    ),
  }));
  const page = { ...comparisonPage("en-US", en, guide), fieldwork };
  const first =
    guide.apps.find((app) => app.id === page.primaryId) ?? guide.apps[0];
  const screens = guideScreens(
    guide,
    [first, ...guide.apps.filter((app) => app !== first)],
    page,
  );
  const images = apps.flatMap((name) => {
    const slides = (screens.captures.get(name) ?? []).map((slide) => ({
      ...slide,
      source:
        screens.publisher?.src === slide.src
          ? screens.publisher.source
          : screens.decision?.reference.src === slide.src
            ? screens.decision.reference.url
            : undefined,
    }));
    return slides.length ? [{ name, slides }] : [];
  });
  const feedback = apps.flatMap<Feedback>((name) => {
    const pilot = pilotIds[name];
    if (pilot) {
      const { href, sources, praise, criticism } = communitySample(pilot);
      return [
        {
          name,
          href,
          sources,
          period: "",
          takeaway: [praise, criticism].filter(Boolean).join(" "),
        },
      ];
    }
    const item = fieldwork?.feedback?.find(
      (x) => x.name === name || x.name === name + " Browser",
    );
    return item ? [item] : [];
  });
  const trial = fieldwork?.trial;
  return {
    kind: "pair" as const,
    pair,
    row,
    grid: { apps, rows },
    images,
    feedback,
    trial: trial
      ? {
          ...trial,
          runs: trial.runs.filter((r) => apps.includes(r.app)),
          images: [],
        }
      : undefined,
  };
}
