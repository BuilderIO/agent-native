export type SampleSnippetMetric = {
  id: "private-update" | "team-follow-up";
  scope: "private" | "team";
  uses: number;
  opens: number;
  replies: number;
};

export function getSampleSnippetMetrics(): SampleSnippetMetric[] {
  return [
    {
      id: "private-update",
      scope: "private",
      uses: 36,
      opens: 29,
      replies: 8,
    },
    {
      id: "team-follow-up",
      scope: "team",
      uses: 24,
      opens: 18,
      replies: 7,
    },
  ];
}

export function getSnippetMetricRate(count: number, uses: number): number {
  if (uses <= 0) return 0;
  return Math.round((count / uses) * 100);
}

export function isSnippetMetricsQuery(query: string): boolean {
  const normalized = query.trim().toLocaleLowerCase();
  return normalized.includes("metric");
}
