export const ANALYTICS_REFERENCE_SOURCES = [
  {
    source: "dbt-semantic-layer",
    about:
      "Owner-defined metrics. Authoritative for a metric's meaning, population, and grain; query one with `query-dbt-semantic-metric`.",
  },
  {
    source: "data-dictionary",
    about:
      "Team-written definitions with SQL templates. Approved entries are canonical; unreviewed or AI-generated entries are hints.",
  },
  {
    source: "saved-dashboards",
    about:
      "Panels people built, with their SQL. Examples of how a metric has been queried and where it is shown, not definitions.",
  },
  {
    source: "source-index",
    about:
      "Generated metadata from dbt models, code, and BI tools. Leads for tables, columns, and joins; verify against live schema.",
  },
] as const;

export type AnalyticsReferenceSource =
  (typeof ANALYTICS_REFERENCE_SOURCES)[number]["source"];

export function referenceSourceOf(candidate: {
  kind: string;
  origin: string;
}): AnalyticsReferenceSource {
  if (candidate.kind === "dashboard-panel") return "saved-dashboards";
  if (candidate.origin === "dbt-semantic-layer") return "dbt-semantic-layer";
  if (candidate.origin === "source-index") return "source-index";
  return "data-dictionary";
}

const LEADERS_PER_SOURCE = 2;

export function withSourceLeadersFirst<T>(
  ranked: readonly T[],
  candidateOf: (item: T) => { kind: string; origin: string },
): T[] {
  const taken = new Map<AnalyticsReferenceSource, number>();
  const leaders: T[] = [];
  const rest: T[] = [];
  for (const item of ranked) {
    const source = referenceSourceOf(candidateOf(item));
    const count = taken.get(source) ?? 0;
    if (count < LEADERS_PER_SOURCE) {
      taken.set(source, count + 1);
      leaders.push(item);
    } else {
      rest.push(item);
    }
  }
  return [...leaders, ...rest];
}

export function countBySource(
  candidates: ReadonlyArray<{ kind: string; origin: string }>,
): Record<AnalyticsReferenceSource, number> {
  const counts = Object.fromEntries(
    ANALYTICS_REFERENCE_SOURCES.map(({ source }) => [source, 0]),
  ) as Record<AnalyticsReferenceSource, number>;
  for (const candidate of candidates) counts[referenceSourceOf(candidate)] += 1;
  return counts;
}
