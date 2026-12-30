import { useOptionalLocale, useT } from "@agent-native/core/client/i18n";
// Keep the collection dates in the evidence files. Change each section's
// month only when its underlying results are refreshed.
const periods = {
  features: "2026-12",
  performance: "2026-12",
  sentiment: "2026-12",
} as const;

function monthLabel(section: keyof typeof periods, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(periods[section] + "-01T00:00:00Z"));
}
export function dataDate(section: keyof typeof periods) {
  return "Last updated " + monthLabel(section, "en-US");
}

export function DataDate({ section }: { section: keyof typeof periods }) {
  const t = useT();
  const locale = useOptionalLocale()?.locale ?? "en-US";
  return (
    <time
      className="text-sm text-[var(--b-text-secondary)]"
      dateTime={periods[section]}
    >
      {t("guideSections.updatedMonth", { month: monthLabel(section, locale) })}
    </time>
  );
}
