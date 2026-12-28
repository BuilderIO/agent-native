import { useOptionalLocale, useT } from "@agent-native/core/client/i18n";
import { IconChevronDown } from "@tabler/icons-react";

import {
  activityFacts,
  activitySummary,
  development,
  developmentLimits,
  developmentRule,
  developmentTitle,
  formatDevelopmentDate,
  type DevelopmentReasons,
  type ProductDevelopment,
} from "./store-development";
import { EditorLabel } from "./store-editor-label";
import { Grade, gradeStatusLabel } from "./store-grade";
import { Highlights } from "./store-highlights";

// i18n-ignore: English comparison guides.
const text = {
  one: "Counted changes per week, ",
  shared:
    "Counted changes per week, on the same scale. Each chart starts with the app’s first counted week.",
  method: "How we grade development",
  source: "Data and method",
};
const muted = "text-[var(--b-text-secondary)]";
const link =
  "underline! underline-offset-4 decoration-current/40 hover:decoration-current";

type Charted = ProductDevelopment & {
  changes: NonNullable<ProductDevelopment["changes"]>;
};
export const hasChanges = (item: ProductDevelopment): item is Charted =>
  Boolean(item.changes);

export function chartPeak(items: readonly Charted[]) {
  return Math.max(1, ...items.flatMap(({ changes }) => changes.weeks));
}

/** One app’s sentence, in the reader’s language. */
export function useActivityText() {
  const t = useT();
  const locale = useOptionalLocale()?.locale ?? "en-US";
  const english = locale === "en-US";
  return (item: ProductDevelopment, reasons?: DevelopmentReasons) => {
    if (english) return activitySummary(item, reasons);
    const reason = item.score === null ? reasons?.get(item.name) : undefined;
    if (reason) return reason;
    return activityFacts(item)
      .map(({ key, values }) =>
        t(
          // i18n-key-ignore -- one key for each sentence kind activityFacts returns.
          "gradePreview.activity." + key,
          Object.fromEntries(
            Object.entries(values).map(([name, value]) => [
              name,
              name === "date"
                ? formatDevelopmentDate(String(value), locale)
                : Number(value).toLocaleString(locale),
            ]),
          ),
        ),
      )
      .join(locale === "ja-JP" || locale.startsWith("zh") ? "" : " ");
  };
}

export function chartRange(item: Charted, locale: string) {
  return {
    from: formatDevelopmentDate(item.changes.from, locale),
    to: formatDevelopmentDate(item.changes.to, locale),
  };
}

export function ChangesLine({ item, peak }: { item: Charted; peak: number }) {
  const t = useT();
  const locale = useOptionalLocale()?.locale ?? "en-US";
  const { weeks } = item.changes;
  // A newer app has fewer bars, at the same width as everyone else’s.
  const step = 200 / Math.max(26, weeks.length);
  const range = chartRange(item, locale);
  const values = weeks.map((count) => count.toLocaleString(locale)).join(", ");
  return (
    <div className="min-w-0">
      <div
        role="img"
        aria-label={`${item.name}: ${
          locale === "en-US"
            ? text.one + range.from + " to " + range.to
            : t("gradePreview.weeklyChanges", range)
        }: ${values}`}
        className="h-12 border-b border-[var(--b-border-subtle)] text-[var(--b-text-link)]"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 200 48"
          preserveAspectRatio="none"
          className="block size-full"
        >
          {weeks.map((count, i) => {
            const height = (46 * count) / peak;
            return (
              <rect
                key={i}
                x={(i * step + 1).toFixed(1)}
                y={(48 - height).toFixed(1)}
                width={(step - 2).toFixed(1)}
                height={height.toFixed(1)}
                fill="currentColor"
              />
            );
          })}
        </svg>
      </div>
    </div>
  );
}

function Letter({ item }: { item: ProductDevelopment }) {
  return item.discontinued ? (
    <span>{gradeStatusLabel("No longer available")}</span>
  ) : (
    <Grade value={item.score} />
  );
}

function Lines({
  items,
  reasons,
  graded = false,
}: {
  items: ProductDevelopment[];
  /** Shows each grade here, for apps without a chart to show it. */
  graded?: boolean;
  reasons?: DevelopmentReasons | undefined;
}) {
  const sentence = useActivityText();
  return (
    <ul className="mt-3 mb-0 grid list-none gap-1 p-0">
      {items.map((item) => (
        <li key={item.name}>
          {item.record?.source ? (
            <a className={link} href={item.record.source}>
              {item.name}
            </a>
          ) : (
            item.name
          )}
          {graded && item.score !== null && (
            <>
              {" "}
              <Letter item={item} />
            </>
          )}
          {": " + sentence(item, reasons)}
        </li>
      ))}
    </ul>
  );
}

export function Development({
  names,
  note,
  reasons,
}: {
  names: readonly string[];
  /** Why apps have no grade. */
  reasons?: DevelopmentReasons;
  note?: string | undefined;
}) {
  const t = useT();
  const locale = useOptionalLocale()?.locale ?? "en-US";
  const english = locale === "en-US";
  const items = names.map(development).filter((item) => item !== undefined);
  if (!items.length) return null;
  const charts = items.filter(hasChanges);
  const peak = chartPeak(charts);
  const inOpen = items.filter((item) => !hasChanges(item));
  const chartGrid =
    charts.length === 1
      ? "grid-cols-1 max-w-xl"
      : charts.length === 2
        ? "grid-cols-1 sm:grid-cols-2 sm:gap-x-10"
        : charts.length === 3
          ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 sm:gap-x-9"
          : "grid-cols-2 sm:gap-x-9 lg:grid-cols-4";
  const first = charts.at(0);
  return (
    <section
      id="development"
      className="min-w-0 scroll-mt-32 border-t border-[var(--b-border-subtle)] pt-10 md:pt-12"
    >
      <h2 className="m-0 text-2xl font-medium tracking-tight">
        {english ? developmentTitle : t("guideSections.activeDevelopment")}
      </h2>
      {note && (
        <p className={"mt-4 mb-0 max-w-[68ch] leading-relaxed " + muted}>
          <Highlights text={note} />
        </p>
      )}
      {first && (
        <>
          <ul
            className={
              "mt-6 mb-0 grid list-none gap-x-5 gap-y-6 p-0 " + chartGrid
            }
          >
            {charts.map((item) => (
              <li key={item.name} className="min-w-0">
                <div className="mb-2 flex flex-col items-start gap-x-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
                  <a
                    href={item.changes.url}
                    className="min-w-0 font-medium underline-offset-4 hover:underline"
                  >
                    <EditorLabel name={item.name} />
                  </a>
                  <Letter item={item} />
                </div>
                <ChangesLine item={item} peak={peak} />
              </li>
            ))}
          </ul>
          <p className={"mt-4 mb-0 text-sm " + muted}>
            {charts.length > 1
              ? english
                ? text.shared
                : t("guideSections.devChartsWeekly")
              : english
                ? `${text.one}${chartRange(first, locale).from} to ${chartRange(first, locale).to}.`
                : t("gradePreview.weeklyChanges", chartRange(first, locale))}
          </p>
          <div className={"max-w-[68ch] text-sm leading-relaxed " + muted}>
            <Lines items={charts} reasons={reasons} />
          </div>
        </>
      )}
      {inOpen.length > 0 && (
        <div className={"max-w-[68ch] text-sm leading-relaxed " + muted}>
          <Lines items={inOpen} reasons={reasons} graded />
        </div>
      )}
      <details
        className={"group mt-5 max-w-[68ch] text-sm leading-relaxed " + muted}
      >
        <summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 [&::-webkit-details-marker]:hidden">
          {english ? text.method : t("guideSections.howWeGradeDevelopment")}
          <IconChevronDown
            size={16}
            aria-hidden
            className="shrink-0 group-open:rotate-180"
          />
        </summary>
        <p className="mt-3 mb-0">
          {english ? developmentRule : t("guideSections.developmentRule")}{" "}
          {english ? developmentLimits : t("guideSections.developmentLimits")}
        </p>
        <p className="mt-3 mb-0">
          <a
            className={link}
            href="https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/activity/README.md"
          >
            {english ? text.source : t("guideSections.dataAndMethod")}
          </a>
        </p>
      </details>
    </section>
  );
}
