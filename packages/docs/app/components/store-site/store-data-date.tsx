// Keep the collection dates in the evidence files. Change each section's
// month only when its underlying results are refreshed.
const periods = {
  features: "2026-12",
  performance: "2026-12",
  sentiment: "2026-12",
} as const;

export function dataDate(section: keyof typeof periods) {
  return (
    "Last updated " +
    new Intl.DateTimeFormat("en-US", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(periods[section] + "-01T00:00:00Z"))
  );
}

export function DataDate({ section }: { section: keyof typeof periods }) {
  return (
    <time
      className="text-sm text-[var(--b-text-secondary)]"
      dateTime={periods[section]}
    >
      {dataDate(section)}
    </time>
  );
}
