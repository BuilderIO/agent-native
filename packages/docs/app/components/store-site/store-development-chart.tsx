import { useOptionalLocale, useT } from "@agent-native/core/client/i18n";

import {
  activityPeriod,
  changesText,
  currentCommercialRelease,
  development,
  developmentLimits,
  developmentRule,
  developmentStartMonth,
  developmentTitle,
  formatDevelopmentDate,
  formatDevelopmentMonth,
  formatDevelopmentPeriod,
  months as developmentMonths,
  releaseGradeNotes,
  releaseLine,
  type DevelopmentReasons,
  type ProductDevelopment,
} from "./store-development";
import { EditorLabel } from "./store-editor-label";
import { Grade, gradeStatusLabel } from "./store-grade";
import { Highlights } from "./store-highlights";

// i18n-ignore: English comparison guides.
const text = {
  scale: "Changes to each project’s public code per month, ",
  shared: ", all on the same scale.",
  one: "Changes to its public code per month, ",
  month: "Changes to its public code, including automated changes.",
  mixed: "Monthly changes to public code.",
  lines: " All line charts use the same scale.",
  method: "How we grade development",
  charts:
    "The chart counts changes on each project’s main branch, including automated changes. It doesn’t affect the grade.",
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

/** One month is a number, not a line. */
export const hasLine = ({ changes }: Charted) => changes.commits.length > 1;

export function chartPeak(items: readonly Charted[]) {
  return Math.max(
    1,
    ...items.filter(hasLine).flatMap(({ changes }) => changes.commits),
  );
}

function chartNote(
  charts: readonly Charted[],
  locale: string,
  t: ReturnType<typeof useT>,
) {
  const english = locale === "en-US";
  const formatRange = (start: string, end: string) =>
    t("gradePreview.periodRange", { start, end });
  const lines = charts.filter(hasLine).length;
  const first = charts.at(0);
  if (first && charts.length === 1) {
    if (english)
      return lines ? text.one + first.changes.period + "." : text.month;
    return lines
      ? t("guideSections.devChartOneLine", {
          period: formatDevelopmentPeriod(
            developmentMonths[first.changes.start] ?? "",
            locale,
            formatRange,
          ),
        })
      : t("guideSections.devChartSingleMonth");
  }
  if (lines === charts.length) {
    return english
      ? text.scale + activityPeriod + text.shared
      : t("guideSections.devChartAllSameScale", {
          period: formatDevelopmentPeriod(
            developmentMonths[0] ?? "",
            locale,
            formatRange,
          ),
        });
  }
  if (english) return text.mixed + (lines > 1 ? text.lines : "");
  return lines > 1
    ? t("guideSections.devChartMixedSameScale")
    : t("guideSections.devChartMixed");
}

/** `alone` fills the width. Charts side by side keep one time axis instead. */
export function ChangesLine({
  item,
  peak,
  alone = false,
  ariaLabel,
}: {
  item: Charted;
  peak: number;
  alone?: boolean;
  ariaLabel?: string;
}) {
  const t = useT();
  const locale = useOptionalLocale()?.locale ?? "en-US";
  const english = locale === "en-US";
  const { commits, start, period } = item.changes;
  const [only = 0] = commits;
  const formatRange = (s: string, e: string) =>
    t("gradePreview.periodRange", { start: s, end: e });
  const startMonthKey = developmentMonths[start] ?? "";
  const localizedPeriod = english
    ? period
    : formatDevelopmentPeriod(startMonthKey, locale, formatRange);
  if (!hasLine(item))
    return (
      <p className="m-0 flex min-h-12 flex-wrap content-end items-baseline gap-x-1.5 text-sm">
        <span className="text-xl font-medium tabular-nums">
          {only.toLocaleString(locale)}
        </span>{" "}
        {english
          ? `${only === 1 ? "change" : "changes"} in ${period}`
          : t(
              only === 1
                ? "guideSections.changeInPeriodOne"
                : "guideSections.changeInPeriodOther",
              { period: localizedPeriod },
            )}
      </p>
    );
  const skipped = alone ? 0 : start;
  const steps = Math.max(1, skipped + commits.length - 1);
  const startX = 2 + (skipped * 196) / steps;
  const startY = 46 - (44 * (commits[0] ?? 0)) / peak;
  const points = commits.map((count, i) =>
    [
      (2 + ((skipped + i) * 196) / steps).toFixed(1),
      (46 - (44 * count) / peak).toFixed(1),
    ].join(","),
  );
  const started = period.split(" to ")[0] ?? period;
  const defaultAriaLabel = english
    ? `Changes to ${item.name}’s public code per month, ${period}: ${changesText(item)}`
    : `${item.name}: ${t("gradePreview.changes", { period: localizedPeriod })} ${commits
        .map((count, i) => {
          const monthKey = developmentMonths[start + i];
          const label = monthKey
            ? formatDevelopmentMonth(monthKey, locale, "short")
            : (item.changes.labels[i] ?? "");
          return `${label} ${count.toLocaleString(locale)}`;
        })
        .join(", ")}`;
  return (
    <div className="min-w-0">
      <div
        role="img"
        aria-label={ariaLabel ?? defaultAriaLabel}
        className="h-12 border-b border-[var(--b-border-subtle)] text-[var(--b-text-link)]"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 200 48"
          preserveAspectRatio="none"
          className="block size-full"
        >
          {skipped > 0 && (
            <line
              x1={startX.toFixed(1)}
              y1={startY.toFixed(1)}
              x2={startX.toFixed(1)}
              y2="48"
              vectorEffect="non-scaling-stroke"
              stroke="currentColor"
              strokeOpacity="0.28"
              strokeWidth="1"
            />
          )}
          <polyline
            points={points.join(" ")}
            vectorEffect="non-scaling-stroke"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        </svg>
      </div>
      {skipped > 0 && (
        <p className="mt-1.5 mb-0 text-right text-xs text-[var(--b-text-secondary)]">
          {english
            ? `Since ${started}`
            : t("guideSections.sinceMonth", {
                month: formatDevelopmentMonth(startMonthKey, locale, "long"),
              })}
        </p>
      )}
    </div>
  );
}

/** A shut-down app keeps its release history, but no letter for it. */
function Letter({ item }: { item: ProductDevelopment }) {
  return item.releases?.discontinued ? (
    <span>{gradeStatusLabel("No longer available")}</span>
  ) : (
    <Grade value={item.score} />
  );
}

function localizedReleaseLine(
  item: ProductDevelopment,
  locale: string,
  t: ReturnType<typeof useT>,
  reasons?: DevelopmentReasons,
) {
  const { name, releases, score, status } = item;
  const formatRange = (start: string, end: string) =>
    t("gradePreview.periodRange", { start, end });
  const formatBetween = (start: string, end: string) =>
    t("gradePreview.periodBetween", { start, end });
  if (currentCommercialRelease(releases)) {
    if (name === "Apple Notes" || name === "Finder")
      return t("gradePreview.commercialMacOS", {
        app: name,
        date: formatDevelopmentDate("2026-12-21", locale),
      });
    if (name === "TinyPNG")
      return t("gradePreview.commercialTinyPNG", {
        date: formatDevelopmentDate("2026-12-10", locale),
      });
    if (name === "AutoCAD")
      return t("gradePreview.commercialAutoCAD", {
        date: formatDevelopmentDate("2026-03-25", locale),
      });
    if (name === "Skydive")
      return t("gradePreview.commercialSkydive", {
        chatgptDate: formatDevelopmentDate("2026-07-09", locale),
        skydiveDate: formatDevelopmentDate("2026-12-14", locale, false),
      });
    return t("gradePreview.commercialActive");
  }
  if (releases?.discontinued && releaseGradeNotes[name] && score !== null) {
    if (name === "Arc")
      return t("gradePreview.gradeNoteArc", {
        period: formatDevelopmentPeriod("2025-12", locale, formatRange),
        date: formatDevelopmentDate("2026-12-22", locale),
      });
    if (name === "SVG-Edit")
      return t("gradePreview.gradeNoteSvgEdit", {
        period: formatDevelopmentPeriod("2025-12", locale, formatBetween),
        date: formatDevelopmentDate("2026-12-07", locale),
      });
  }
  if (releases?.unknown && releases.released && !releases.unversioned) {
    const { counted, released, unknown } = releases;
    if (unknown === 1)
      return t("gradePreview.partialOneUnknown", { released, counted });
    if (released + unknown === counted)
      return t("gradePreview.partialOtherUnknown", {
        released,
        counted,
        unknown,
      });
    return t("gradePreview.partialManyUnknown", {
      released,
      counted,
      unknown,
    });
  }
  if (score === null && reasons?.has(name)) {
    return reasons.get(name) ?? releaseLine(item, reasons);
  }
  if (score !== null && releases) {
    const { counted, released, first } = releases;
    const every = released === counted;
    if (counted >= 12 || !first) {
      const base = every
        ? t("gradePreview.releasesEveryLast", { app: name, counted })
        : t("gradePreview.releasesOfLast", { app: name, released, counted });
      if (name === "Photoshop")
        return (
          base +
          " " +
          t("gradePreview.releasesPhotoshopNote", {
            date: formatDevelopmentDate("2026-10-05", locale, false),
          })
        );
      return base;
    }
    const period = formatDevelopmentPeriod(
      developmentStartMonth(counted),
      locale,
      formatRange,
    );
    if (counted < 6)
      return counted === 1
        ? t("gradePreview.releasesOfOneFull", { app: name, released, period })
        : t("gradePreview.releasesOfShortFull", {
            app: name,
            released,
            counted,
            period,
          });
    return every
      ? t("gradePreview.releasesAllFull", { app: name, counted, period })
      : t("gradePreview.releasesOfItsFull", {
          app: name,
          released,
          counted,
          period,
        });
  }
  if (status === "No dated releases")
    return t("gradePreview.noVersions", { app: name });
  if (!releases) return t("gradePreview.noReleases", { app: name });
  if (status !== "New") return t("gradePreview.tooFewMonths", { app: name });
  return releases.counted
    ? t("gradePreview.fewUpdates", { app: name })
    : t("gradePreview.noMonth", { app: name });
}

function Releases({
  items,
  reasons,
  graded = false,
}: {
  items: ProductDevelopment[];
  /** Shows each grade here, for apps without a chart to show it. */
  graded?: boolean;
  reasons?: DevelopmentReasons | undefined;
}) {
  const t = useT();
  const locale = useOptionalLocale()?.locale ?? "en-US";
  const english = locale === "en-US";
  return (
    <ul className="mt-3 mb-0 grid list-none gap-1 p-0">
      {items.map((item) => (
        <li key={item.name}>
          {item.releases?.source ? (
            <a className={link} href={item.releases.source}>
              {item.name}
            </a>
          ) : (
            item.name
          )}
          {item.releases?.secondSource && (
            <>
              {" "}
              (
              <a className={link} href={item.releases.secondSource}>
                {english ? "second source" : t("guideSections.secondSource")}
              </a>
              )
            </>
          )}
          {graded && item.score !== null && (
            <>
              {" "}
              <Letter item={item} />
            </>
          )}
          {": " +
            (english
              ? releaseLine(item, reasons)
              : localizedReleaseLine(item, locale, t, reasons))}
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
  // A chart already shows the app and its grade. The other apps get a line.
  const inOpen = items.filter(
    (item) =>
      !hasChanges(item) || (item.score === null && reasons?.has(item.name)),
  );
  const charted = items.filter((item) => !inOpen.includes(item));
  const pairWithReleases = charts.length === 1 && inOpen.length > 0;
  const chartGrid =
    charts.length === 1
      ? "grid-cols-1 max-w-xl"
      : charts.length === 2
        ? "grid-cols-1 sm:grid-cols-2 sm:gap-x-10"
        : charts.length === 3
          ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 sm:gap-x-9"
          : "grid-cols-2 sm:gap-x-9 lg:grid-cols-4";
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
      {pairWithReleases ? (
        <div className="mt-6 grid gap-8 md:grid-cols-2 md:items-start md:gap-x-12">
          <div className="min-w-0">
            <ul className="m-0 grid list-none grid-cols-1 gap-y-6 p-0">
              {charts.map((item) => (
                <li
                  key={item.name}
                  className="row-span-2 grid min-w-0 grid-cols-1 grid-rows-subgrid gap-y-0"
                >
                  <div className="mb-2 flex flex-col items-start justify-end gap-x-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
                    <a
                      href={item.changes.url}
                      className="min-w-0 font-medium underline-offset-4 hover:underline"
                    >
                      <EditorLabel name={item.name} />
                    </a>
                    <Letter item={item} />
                  </div>
                  <ChangesLine item={item} peak={peak} alone />
                </li>
              ))}
            </ul>
            <p className={"mt-3 mb-0 text-sm " + muted}>
              {chartNote(charts, locale, t)}
            </p>
          </div>
          <div
            className={
              "min-w-0 max-w-[68ch] text-[15px] leading-relaxed [&>ul]:mt-0 [&_a]:font-medium [&_a]:text-[var(--b-text-primary)] " +
              muted
            }
          >
            <Releases items={inOpen} reasons={reasons} graded />
          </div>
        </div>
      ) : (
        <>
          {charts.length > 0 && (
            <>
              <ul
                className={
                  "mt-6 mb-0 grid list-none gap-x-5 gap-y-6 p-0 " + chartGrid
                }
              >
                {charts.map((item) => (
                  <li
                    key={item.name}
                    className="row-span-2 grid min-w-0 grid-cols-1 grid-rows-subgrid gap-y-0"
                  >
                    <div className="mb-2 flex flex-col items-start justify-end gap-x-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
                      <a
                        href={item.changes.url}
                        className="min-w-0 font-medium underline-offset-4 hover:underline"
                      >
                        <EditorLabel name={item.name} />
                      </a>
                      <Letter item={item} />
                    </div>
                    <ChangesLine
                      item={item}
                      peak={peak}
                      alone={charts.length === 1}
                    />
                  </li>
                ))}
              </ul>
              <p className={"mt-4 mb-0 text-sm " + muted}>
                {chartNote(charts, locale, t)}
              </p>
            </>
          )}
          {inOpen.length > 0 && (
            <div className={"max-w-[68ch] text-sm leading-relaxed " + muted}>
              <Releases items={inOpen} reasons={reasons} graded />
            </div>
          )}
        </>
      )}
      <details className={"mt-5 max-w-[68ch] text-sm leading-relaxed " + muted}>
        <summary className="w-fit cursor-pointer">
          {english ? text.method : t("guideSections.howWeGradeDevelopment")}
        </summary>
        <p className="mt-3 mb-0">
          {english ? developmentRule : t("guideSections.developmentRule")}{" "}
          {english ? developmentLimits : t("guideSections.developmentLimits")}
        </p>
        {charted.length > 0 && <Releases items={charted} />}
        {charts.length > 0 && (
          <p className="mt-3 mb-0">
            {english ? text.charts : t("guideSections.devChartsFootnote")}{" "}
            <a
              className={link}
              href="https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/activity/README.md"
            >
              {english ? text.source : t("guideSections.dataAndMethod")}
            </a>
          </p>
        )}
      </details>
    </section>
  );
}
