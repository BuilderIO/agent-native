import { useOptionalLocale, useT } from "@agent-native/core/client/i18n";
import { IconChevronDown } from "@tabler/icons-react";
import { useState } from "react";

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
  week: "Counted changes per week",
  month: "Improvements announced per month",
  weekOf: "Week of {{date}}. Counted changes: {{count}}",
  inMonth: "{{date}}. Improvements: {{count}}",
  unread: "{{date}}: not checked",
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

/** Apps counted the same way share a scale. */
export function chartPeak(items: readonly Charted[], unit: Unit) {
  return Math.max(
    1,
    ...items.flatMap(({ changes }) =>
      changes.unit === unit ? changes.values.map((value) => value ?? 0) : [],
    ),
  );
}
type Unit = Charted["changes"]["unit"];

/** When bar number `i` starts. */
function barDate(from: string, unit: Unit, i: number, locale: string) {
  const date = new Date(from + "T00:00:00Z");
  if (unit === "week") date.setUTCDate(date.getUTCDate() + 7 * i);
  else date.setUTCMonth(date.getUTCMonth() + i, 1);
  return date.toLocaleDateString(locale, {
    year: "numeric",
    month: "long",
    ...(unit === "week" && { day: "numeric" }),
    timeZone: "UTC",
  });
}

export function useChartCaption() {
  const t = useT();
  const locale = useOptionalLocale()?.locale ?? "en-US";
  return ({ changes }: Charted) => {
    const range = {
      from: formatDevelopmentDate(changes.from, locale),
      to: formatDevelopmentDate(changes.to, locale),
    };
    if (locale !== "en-US")
      return t(
        changes.unit === "week"
          ? "gradePreview.weeklyChanges"
          : "gradePreview.monthlyChanges",
        range,
      );
    return `${text[changes.unit]}, ${range.from} to ${range.to}.`;
  };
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

export function ChangesLine({ item, peak }: { item: Charted; peak: number }) {
  const t = useT();
  const locale = useOptionalLocale()?.locale ?? "en-US";
  const caption = useChartCaption();
  const [open, setOpen] = useState<number>();
  const { values, unit, from } = item.changes;
  // A newer app has fewer bars, at the same width as everyone else’s.
  const slots = Math.max(unit === "week" ? 26 : 12, values.length);
  const label = (value: number | null, i: number) => {
    const key =
      value === null ? "unread" : unit === "week" ? "weekOf" : "inMonth";
    const shown = {
      date: barDate(from, unit, i, locale),
      count: (value ?? 0).toLocaleString(locale),
    };
    return locale === "en-US"
      ? text[key]
          .replace("{{date}}", shown.date)
          .replace("{{count}}", shown.count)
      : t(
          // i18n-key-ignore -- weekOf, inMonth or unread.
          "gradePreview." + key,
          shown,
        );
  };
  return (
    <div className="relative min-w-0">
      <ul
        aria-label={`${item.name}: ${caption(item)}`}
        className="m-0 flex h-12 list-none items-stretch border-b border-[var(--b-border-subtle)] p-0 text-[var(--b-text-link)]"
      >
        {values.map((value, i) => (
          <li key={i} className="flex" style={{ width: `${100 / slots}%` }}>
            <button
              type="button"
              aria-label={label(value, i)}
              className="flex w-full cursor-default items-end border-0 bg-transparent px-px py-0 text-inherit focus-visible:outline focus-visible:outline-2"
              onPointerEnter={() => setOpen(i)}
              onPointerLeave={() => setOpen(undefined)}
              onFocus={() => setOpen(i)}
              onBlur={() => setOpen(undefined)}
              onClick={() => setOpen(i)}
            >
              {value === null ? null : (
                <span
                  aria-hidden
                  className="w-full bg-current"
                  style={{ height: `${(96 * value) / peak}%` }}
                />
              )}
            </button>
          </li>
        ))}
      </ul>
      {open !== undefined && (
        <span
          role="tooltip"
          className="pointer-events-none absolute bottom-full z-20 mb-1 w-max max-w-full rounded-md border border-[var(--b-border-subtle)] bg-[var(--b-bg-page)] px-2 py-1 text-xs text-[var(--b-text-primary)]"
          style={
            open < slots / 2 ? { insetInlineStart: 0 } : { insetInlineEnd: 0 }
          }
        >
          {label(values[open] ?? null, open)}
        </span>
      )}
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
  const caption = useChartCaption();
  if (!items.length) return null;
  const charts = items.filter(hasChanges);
  const units = [...new Set(charts.map(({ changes }) => changes.unit))];
  const inOpen = items.filter((item) => !hasChanges(item));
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
      {charts.length > 0 && (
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
                <ChangesLine
                  item={item}
                  peak={chartPeak(charts, item.changes.unit)}
                />
              </li>
            ))}
          </ul>
          {units.map((unit) => {
            const group = charts.filter(({ changes }) => changes.unit === unit);
            return (
              <p key={unit} className={"mt-4 mb-0 text-sm " + muted}>
                {units.length > 1 &&
                  group.map(({ name }) => name).join(", ") + ": "}
                {unit === "week" && group.length > 1
                  ? english
                    ? text.shared
                    : t("guideSections.devChartsWeekly")
                  : group.slice(0, 1).map(caption)}
              </p>
            );
          })}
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
