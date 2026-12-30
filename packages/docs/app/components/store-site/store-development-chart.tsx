import { useOptionalLocale, useT } from "@agent-native/core/client/i18n";
import { IconChevronDown } from "@tabler/icons-react";
import { useState } from "react";

import { ChartMark } from "./store-chart-tooltip";
import {
  activityFacts,
  activitySummary,
  development,
  developmentLimits,
  developmentRule,
  developmentTitle,
  formatDevelopmentDate,
  similarScores,
  takeaway,
  takeawayText,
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
  weekScale: "Tallest bar: {{count}} a week",
  monthScale: "Tallest bar: {{count}} a month",
  changes: "Counted changes",
  improvements: "Improvements",
  notRead: "We couldn’t read this month",
  notReadKey: "Months we couldn’t read",
  weekOf: "Week of {{date}}. Counted changes: {{count}}",
  inMonth: "{{date}}. Improvements: {{count}}",
  unread: "{{date}}: we couldn’t read this month",
  similarScores:
    "Very different counts can earn similar scores. Past a certain amount, more changes or improvements add nothing, and steady work counts too.",
  weeklyChanges: "Counted changes per week, {{from}} to {{to}}.",
  chartScale:
    "Each chart has its own scale, so compare the numbers and not the height of the bars. “Usually” means the middle count among the weeks or months that had any.",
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

type Unit = Charted["changes"]["unit"];

/** When bar number `i` starts, and the last day of its week. */
function barDate(from: string, unit: Unit, i: number, locale: string) {
  const date = new Date(from + "T00:00:00Z");
  if (unit === "week") date.setUTCDate(date.getUTCDate() + 7 * i);
  else date.setUTCMonth(date.getUTCMonth() + i, 1);
  const end = new Date(date);
  end.setUTCDate(end.getUTCDate() + 6);
  const format = (month: "long" | "short") =>
    new Intl.DateTimeFormat(locale, {
      year: "numeric",
      month,
      ...(unit === "week" && { day: "numeric" }),
      timeZone: "UTC",
    });
  return {
    long: format("long").format(date),
    title:
      unit === "week"
        ? format("short").formatRange(date, end)
        : format("long").format(date),
    // Chinese, Japanese and Korean months are numbers, and the word doesn’t fit.
    initial: /^(ja|ko|zh)/.test(locale)
      ? String(date.getUTCMonth() + 1)
      : date.toLocaleDateString(locale, { month: "narrow", timeZone: "UTC" }),
  };
}

function useChartText() {
  const t = useT();
  const locale = useOptionalLocale()?.locale ?? "en-US";
  const number = (value: number) => value.toLocaleString(locale);
  const say = (
    key: Exclude<keyof typeof text, "chartScale" | "method" | "source">,
    values: Record<string, string> = {},
  ) =>
    locale === "en-US"
      ? fill(text[key], values)
      : t(
          // i18n-key-ignore -- the keys of text.
          "gradePreview." + key,
          values,
        );
  return { t, locale, number, say };
}
const fill = (sentence: string, values: Record<string, string | number>) =>
  Object.entries(values).reduce(
    (filled, [name, value]) =>
      filled.replace(
        "{{" + name + "}}",
        typeof value === "number" ? value.toLocaleString("en-US") : value,
      ),
    sentence,
  );

/** What the chart under it says, from its counts alone. */
export function useTakeaway() {
  const { t, locale, number } = useChartText();
  return (item: Charted) => {
    const said = takeaway(item);
    if (!said) return "";
    return locale === "en-US"
      ? fill(takeawayText[said.key], said.values)
      : t(
          // i18n-key-ignore -- the keys of takeawayText.
          "gradePreview.takeaway." + said.key,
          Object.fromEntries(
            Object.entries(said.values).map(([name, value]) => [
              name,
              number(value),
            ]),
          ),
        );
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
          Object.fromEntries([
            ["app", item.name],
            ...Object.entries(values).map(([name, value]) => [
              name,
              name === "date"
                ? formatDevelopmentDate(String(value), locale)
                : Number(value).toLocaleString(locale),
            ]),
          ]),
        ),
      )
      .join(locale === "ja-JP" || locale.startsWith("zh") ? "" : " ");
  };
}

const hatched =
  "bg-[repeating-linear-gradient(135deg,var(--b-text-tertiary)_0_1px,transparent_1px_5px)] opacity-60";

/** One app’s chart, on its own scale, and what it counts. */
export function ChangesLine({ item }: { item: Charted }) {
  const { locale, number, say } = useChartText();
  const [active, setActive] = useState(0);
  const { values, unit, from } = item.changes;
  const peak = Math.max(...values.map((value) => value ?? 0));
  const monthly = unit === "month";
  const bars = values.map((value, i) => ({
    value,
    date: barDate(from, unit, i, locale),
  }));
  const label = (value: number | null, date: string) =>
    value === null
      ? say("unread", { date })
      : say(monthly ? "inMonth" : "weekOf", { date, count: number(value) });
  return (
    <div className="min-w-0 text-xs">
      {peak > 0 && (
        <p className="m-0 mb-1 font-medium text-[var(--b-text-primary)] tabular-nums">
          {say(monthly ? "monthScale" : "weekScale", { count: number(peak) })}
        </p>
      )}
      <ul
        data-chart
        aria-label={`${item.name}: ${say(unit)}`}
        className="m-0 flex h-20 list-none items-stretch border-0 border-y border-solid border-y-[var(--b-border-default)] border-t-[var(--b-border-subtle)] p-0 text-[var(--b-text-link)]"
      >
        {bars.map(({ value, date }, i) => (
          <li key={i} className="flex min-w-0 flex-1">
            <ChartMark
              label={label(value, date.long)}
              tabIndex={i === active ? 0 : -1}
              onFocus={() => setActive(i)}
              tip={{
                title: date.title,
                rows: [
                  value === null
                    ? {
                        name: say("notRead"),
                        swatch: { className: hatched },
                      }
                    : {
                        name: say(monthly ? "improvements" : "changes"),
                        value: number(value),
                        swatch: { className: "bg-[var(--b-text-link)]" },
                      },
                ],
              }}
              className="flex w-full touch-pan-y items-end justify-center px-px py-0 hover:bg-[color-mix(in_oklab,var(--b-text-primary)_8%,transparent)]"
            >
              {value === null ? (
                <span
                  aria-hidden
                  data-unread
                  className={"h-full w-full max-w-6 " + hatched}
                />
              ) : value > 0 ? (
                <span
                  aria-hidden
                  data-bar
                  className="min-h-[3px] w-full max-w-6 rounded-t-[3px] bg-current"
                  style={{ height: `${(100 * value) / peak}%` }}
                />
              ) : (
                <span
                  aria-hidden
                  data-zero
                  className="w-full max-w-6 text-center leading-4 text-[var(--b-text-secondary)]"
                >
                  {monthly ? (
                    number(0)
                  ) : (
                    <span className="block h-px bg-[var(--b-text-tertiary)]" />
                  )}
                </span>
              )}
            </ChartMark>
          </li>
        ))}
      </ul>
      {monthly && (
        <div
          aria-hidden
          className="mt-1 flex text-[11px] text-[var(--b-text-tertiary)]"
        >
          {bars.map(({ date }, i) => (
            <span key={i} className="min-w-0 flex-1 text-center">
              {date.initial}
            </span>
          ))}
        </div>
      )}
      <p className={"mt-2 mb-0 " + muted}>{say(unit)}</p>
      {values.includes(null) && (
        <p className={"mt-1 mb-0 flex items-center gap-2 " + muted}>
          <span aria-hidden className={"h-3 w-4 shrink-0 " + hatched} />
          {say("notReadKey")}
        </p>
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

/** The totals and dates behind each chart. */
function Counts({ items }: { items: readonly Charted[] }) {
  const { say, locale, number } = useChartText();
  const sentence = useActivityText();
  return (
    <ul className="mt-3 mb-0 grid list-none gap-1 p-0">
      {items.map((item) => (
        <li key={item.name}>
          {item.changes.url ? (
            <a className={link} href={item.changes.url}>
              {item.name}
            </a>
          ) : (
            item.name
          )}
          {": "}
          {/* Announced improvements already come with their months. */}
          {item.changes.unit === "week" &&
            say("weeklyChanges", {
              from: formatDevelopmentDate(item.changes.from, locale),
              to: formatDevelopmentDate(item.changes.to, locale),
            }) + " "}
          {sentence(item)}
          {/* No chart shows these months, so they are listed here. */}
          {item.changes.sparse && (
            <ul className="mt-2 mb-3 list-none p-0 ps-4">
              {item.changes.values.map((value, i) => {
                const { from, unit } = item.changes;
                const date = barDate(from, unit, i, locale).long;
                return (
                  <li key={date}>
                    {value === null
                      ? say("unread", { date })
                      : say("inMonth", { date, count: number(value) })}
                  </li>
                );
              })}
            </ul>
          )}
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
  const sentence = useActivityText();
  const summary = useTakeaway();
  const { say } = useChartText();
  const items = names.map(development).filter((item) => item !== undefined);
  if (!items.length) return null;
  const counted = items.filter(hasChanges);
  const alike = similarScores(items);
  const grid =
    items.length === 1
      ? "max-w-sm"
      : items.length === 2
        ? "max-w-3xl sm:grid-cols-2"
        : items.length % 4 === 0 || items.length === 7
          ? "sm:grid-cols-2 lg:grid-cols-4"
          : "sm:grid-cols-2 lg:grid-cols-3";
  return (
    <section
      id="development"
      className="min-w-0 scroll-mt-32 border-t border-[var(--b-border-subtle)] pt-10 md:pt-12"
    >
      <h2 className="m-0 text-2xl font-medium tracking-tight">
        {english ? developmentTitle : t("guideSections.activeDevelopment")}
      </h2>
      <ul
        className={
          "mt-6 mb-0 grid list-none grid-cols-1 gap-x-10 gap-y-10 p-0 " + grid
        }
      >
        {items.map((item) => {
          const url = item.changes?.url ?? item.record?.source;
          return (
            <li key={item.name} className="min-w-0">
              <div className="mb-3 flex flex-wrap items-end justify-between gap-x-3">
                {url ? (
                  <a
                    href={url}
                    className="min-w-0 font-medium underline-offset-4 hover:underline"
                  >
                    <EditorLabel name={item.name} />
                  </a>
                ) : (
                  <span className="min-w-0 font-medium">
                    <EditorLabel name={item.name} />
                  </span>
                )}
                <Letter item={item} />
              </div>
              {hasChanges(item) && !item.changes.sparse && (
                <ChangesLine item={item} />
              )}
              <p className="mt-3 mb-0 text-sm leading-relaxed text-pretty">
                {hasChanges(item) ? summary(item) : sentence(item, reasons)}
              </p>
            </li>
          );
        })}
      </ul>
      {alike && (
        <p
          className={
            "mt-8 mb-0 max-w-[68ch] text-sm leading-relaxed text-pretty " +
            muted
          }
        >
          {say("similarScores")}
        </p>
      )}
      <details
        className={
          "group max-w-[68ch] text-sm leading-relaxed " +
          (alike ? "mt-4 " : "mt-8 ") +
          muted
        }
      >
        <summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 [&::-webkit-details-marker]:hidden">
          {english ? text.method : t("guideSections.howWeGradeDevelopment")}
          <IconChevronDown
            size={16}
            aria-hidden
            className="shrink-0 group-open:rotate-180"
          />
        </summary>
        {counted.some(({ changes }) => !changes.sparse) && (
          <p className="mt-3 mb-0">
            {english ? text.chartScale : t("guideSections.chartScale")}
          </p>
        )}
        {counted.length > 0 && <Counts items={counted} />}
        {note && (
          <p className="mt-3 mb-0">
            <Highlights text={note} />
          </p>
        )}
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
