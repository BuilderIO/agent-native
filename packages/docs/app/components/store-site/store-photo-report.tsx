import { useOptionalLocale, useT } from "@agent-native/core/client/i18n";
import {
  IconCheck,
  IconChevronDown,
  IconCircleHalf2,
  IconLink,
  IconPlus,
  IconQuestionMark,
  IconX,
} from "@tabler/icons-react";
import { Fragment, useState, useEffect, useMemo } from "react";

import { sitePathForLocale } from "../docs-locale";
import {
  Tooltip,
  TooltipProvider,
  TooltipContent,
  TooltipTrigger,
} from "../ui/tooltip";
import { outsideApp, reviewFor } from "./guides";
import { AdditionalFeatures } from "./store-additional-features";
import { BesideTable } from "./store-beside-table";
import { DataDate } from "./store-data-date";
import { ExpandRows } from "./store-expand-rows";
import { GradedHeading } from "./store-grade";
import { Highlights } from "./store-highlights";
import {
  assembleFeatureRows,
  evidenceUrl,
  featureIntro,
  featuresNote,
  labels,
  reportCopy,
  statusTextKeys,
  type Status,
  type FeatureGrid,
} from "./store-photo-report-data";

const marks = {
  verified: [
    IconCheck,
    "bg-emerald-400/15 text-emerald-400 light:text-emerald-800",
  ],
  mod: [IconPlus, "bg-lime-300/15 text-lime-300 light:text-lime-800"],
  partial: [
    IconCircleHalf2,
    "bg-amber-400/15 text-amber-300 light:text-amber-800",
  ],
  missing: [IconX, "bg-white/5 text-[var(--b-text-secondary)]"],
  unknown: [IconQuestionMark, "bg-white/5 text-[var(--b-text-secondary)]"],
} as const;
export function Mark({ status, label }: { status: Status; label?: string }) {
  const t = useT();
  const { locale } = useOptionalLocale() ?? { locale: "en-US" as const };
  const [Glyph, style] = marks[status];
  return (
    <span
      className={
        "inline-flex size-5 shrink-0 items-center justify-center rounded-full " +
        style
      }
    >
      <Glyph size={14} stroke={2.3} aria-hidden />
      <span className="sr-only">
        {label ??
          (locale === "en-US" ? labels[status] : t(statusTextKeys[status]))}
      </span>
    </span>
  );
}
const sourceLink =
  "inline-flex items-center gap-1 text-sm text-[var(--b-text-primary)] underline underline-offset-4";

function stripLinks(text: string) {
  return text.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
}

function NoteText({ text }: { text: string }) {
  return text.split(/(\[[^\]]+\]\([^)]+\))/).map((part, index) => {
    const [, label, href] = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part) ?? [];
    return href ? (
      <a
        key={index}
        href={href}
        className="text-[var(--b-text-primary)] underline underline-offset-4"
      >
        {label}
      </a>
    ) : (
      part
    );
  });
}
import type { Comparison } from "./store-alternatives-data";
import { EditorLabel } from "./store-editor-label";
export function FeatureReport({
  slug,
  guide,
  grid,
  showIntro = true,
  compareLink,
  intro,
  score,
  resolvedNames,
  appendixNames,
}: {
  slug: string;
  guide?: Comparison | undefined;
  grid?: FeatureGrid | undefined;
  showIntro?: boolean;
  compareLink?: React.ReactNode;
  intro?: React.ReactNode;
  score?: number | null;
  resolvedNames?: readonly string[] | undefined;
  appendixNames?: readonly string[] | undefined;
}) {
  const t = useT();
  const { locale } = useOptionalLocale() ?? { locale: "en-US" as const };
  const english = locale === "en-US";
  const assembled = useMemo(
    () => assembleFeatureRows(slug, grid),
    [grid, slug],
  );
  const report = assembled?.report;
  const combined = assembled?.combined;
  const [expanded, setExpanded] = useState<string[]>([]);
  const [more, setMore] = useState(false);
  const summary = featureIntro(slug);
  const rows = useMemo<FeatureGrid["rows"]>(() => {
    if (!assembled) return [];
    if (english || !resolvedNames) return assembled.rows;
    return assembled.rows.map((row, i) => ({
      ...row,
      name: resolvedNames[i] ?? row.name,
      note: grid && !row.tracker ? row.note : undefined,
    }));
  }, [assembled, english, grid, resolvedNames]);
  useEffect(() => {
    function reveal() {
      const hash = location.hash;
      if (hash === "#feature-table") {
        setMore(true);
        requestAnimationFrame(() => {
          const table = document.getElementById("feature-table");
          // The next Tab continues in the table.
          table?.parentElement?.focus({ preventScroll: true });
          table?.scrollIntoView({ block: "start" });
        });
        return;
      }
      const id = hash.slice("#matrix-".length);
      if (
        (hash === "#additional-features" && combined) ||
        (hash.startsWith("#matrix-") && rows.some((row) => row.id === id))
      ) {
        setMore(true);
        if (hash.startsWith("#matrix-")) setExpanded([id]);
        requestAnimationFrame(() =>
          document
            .getElementById(hash.slice(1))
            ?.scrollIntoView({ block: "start" }),
        );
      }
    }
    reveal();
    // Following a link to the current hash again only fires popstate.
    window.addEventListener("hashchange", reveal);
    window.addEventListener("popstate", reveal);
    return () => {
      window.removeEventListener("hashchange", reveal);
      window.removeEventListener("popstate", reveal);
    };
  }, [rows, combined]);
  if (!report || (!english && !resolvedNames)) return null;
  const { apps } = report;
  const all = expanded.length === rows.length;
  // A combined checklist opens on every row that counts toward the grade.
  const limit = combined ? report.rows.length : Math.min(7, report.rows.length);
  const legend: Status[] = ["verified", "mod", "partial", "missing", "unknown"];
  const statusLabel = (status: Status) =>
    english ? labels[status] : t(statusTextKeys[status]);
  const sticky =
    "sticky start-0 z-10 bg-[var(--b-bg-page)] text-left font-normal";
  const introduction =
    intro ??
    (english && showIntro && summary && (
      <div className="grid gap-3 leading-relaxed text-[var(--b-text-secondary)]">
        {summary.split("\n\n").map((paragraph) => (
          <p key={paragraph} className="m-0 max-w-[68ch]">
            <Highlights text={paragraph} />
          </p>
        ))}
      </div>
    ));
  return (
    <section
      id="matrix"
      className="min-w-0 max-w-full scroll-mt-32 border-t border-[var(--b-border-subtle)] pt-10 md:pt-12"
    >
      <GradedHeading id="matrix-heading" value={score}>
        {english ? reportCopy.heading : t("features.heading")}
      </GradedHeading>
      <div className="mt-4">
        <BesideTable lead={introduction}>
          <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 pb-3">
            <ul className="m-0 flex flex-wrap gap-x-5 gap-y-2 p-0 text-sm text-[var(--b-text-secondary)]">
              {legend
                .filter((status) =>
                  rows.some(({ values, shown }) =>
                    values.some(
                      (value, i) => value === status && !shown?.includes(i),
                    ),
                  ),
                )
                .map((status) => (
                  <li key={status} className="flex items-center gap-1.5">
                    <span aria-hidden>
                      <Mark status={status} />
                    </span>
                    {statusLabel(status)}
                  </li>
                ))}
            </ul>
            {compareLink ?? (
              <button
                type="button"
                className="min-h-11 cursor-pointer text-sm underline underline-offset-4"
                aria-controls="feature-table"
                aria-expanded={all}
                onClick={() => {
                  setExpanded(all ? [] : rows.map((r) => r.id));
                  setMore(!all);
                }}
              >
                {english
                  ? all
                    ? "Show summary"
                    : "See all features"
                  : t(all ? "features.showSummary" : "features.seeFullReport")}
              </button>
            )}
          </div>
          {apps.length > 3 && (
            <p className="mb-2 text-xs text-[var(--b-text-secondary)] sm:hidden">
              {english ? article.scroll : t("features.scroll")}
            </p>
          )}
          <TooltipProvider delayDuration={180}>
            <div
              role="region"
              aria-labelledby="matrix-heading"
              tabIndex={0}
              className="max-w-full overflow-x-auto overscroll-x-contain sm:rounded-xl sm:border sm:border-[var(--b-border-subtle)]"
            >
              <table
                id="feature-table"
                aria-labelledby="matrix-heading"
                className="w-full scroll-mt-32 table-fixed border-separate border-spacing-0 text-sm"
                style={
                  apps.length > 3
                    ? { minWidth: 140 + apps.length * 104 }
                    : slug === "photoshop"
                      ? { minWidth: apps.length === 3 ? 320 : 274 }
                      : undefined
                }
              >
                <thead>
                  <tr>
                    <th
                      scope="col"
                      className={
                        sticky +
                        " py-3 text-[var(--b-text-secondary)] sm:ps-4 " +
                        (apps.length > 3
                          ? "w-[140px] md:w-[30%]"
                          : apps.length === 3
                            ? "w-[clamp(34%,100%_-_222px,38%)] md:w-[42%]"
                            : "w-[44%] md:w-[50%]")
                      }
                    >
                      {english ? "Feature" : t("features.feature")}
                    </th>
                    {apps.map((name) => {
                      const app = guide?.apps.find(
                        (a) => a.name === name || a.name === name + " Browser",
                      );
                      const pair = slug === "figma" || slug === "photoshop";
                      const listed = app ?? outsideApp(name);
                      const review = reviewFor(listed?.id);
                      const href =
                        (review?.original === slug
                          ? sitePathForLocale(review.path, locale)
                          : undefined) ??
                        (pair && app
                          ? sitePathForLocale(
                              "/apps/store/" + app.id + "/",
                              locale,
                            )
                          : listed && !pair && !grid
                            ? "#option-" + listed.id
                            : undefined);
                      const label = <EditorLabel name={name} compact />;
                      return (
                        <th
                          key={name}
                          scope="col"
                          className={
                            "px-0.5 py-3 text-center align-top text-[11px] font-medium wrap-anywhere max-sm:tracking-tight max-[420px]:text-[10px] sm:text-sm [&>*]:max-w-full " +
                            // Four or more names only fit beside their icons on a wide screen.
                            (apps.length > 3
                              ? "lg:align-middle lg:text-base [&>a>span]:max-lg:flex-col [&>span]:max-lg:flex-col"
                              : "sm:align-middle md:text-base [&>a>span]:max-sm:flex-col [&>span]:max-sm:flex-col")
                          }
                        >
                          {href ? (
                            <a
                              className="inline-flex align-middle underline-offset-4 hover:underline"
                              data-an-prefetch={
                                href.startsWith("/") ? "viewport" : undefined
                              }
                              href={href}
                            >
                              {label}
                            </a>
                          ) : (
                            label
                          )}
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => {
                    const {
                      id,
                      name,
                      values,
                      reasons,
                      note,
                      sources,
                      mod,
                      tested,
                      shown,
                    } = row;
                    const cellLabel = (status: Status, i: number) =>
                      (status === "unknown" && reasons?.[i]) ||
                      statusLabel(status);
                    const hidden = !more && index >= limit;
                    const key = "matrix-" + id;
                    const open = expanded.includes(id);
                    const toggle = () =>
                      setExpanded(
                        open
                          ? expanded.filter((x) => x !== id)
                          : [...expanded, id],
                      );
                    return (
                      <Fragment key={id}>
                        <tr
                          id={key}
                          hidden={hidden}
                          className="scroll-mt-32 hover:bg-white/[0.035] target:bg-white/5"
                        >
                          <th
                            scope="row"
                            className={
                              sticky +
                              " border-t border-[var(--b-border-subtle)] p-0"
                            }
                          >
                            <button
                              type="button"
                              aria-controls={key + "-notes"}
                              aria-expanded={open}
                              onClick={toggle}
                              className="flex min-h-12 w-full cursor-pointer items-center gap-1 py-2 pe-1 text-left text-xs wrap-break-word max-sm:hyphens-auto max-sm:[hyphenate-limit-chars:10_4_4] max-sm:[-webkit-hyphenate-limit-before:4] max-sm:[-webkit-hyphenate-limit-after:4] sm:gap-2 sm:ps-4 sm:pe-3 sm:text-sm md:text-[15px]"
                            >
                              <IconChevronDown
                                aria-hidden
                                size={15}
                                className={
                                  "shrink-0 text-[var(--b-text-secondary)] " +
                                  (open ? "rotate-180" : "")
                                }
                              />
                              {name}
                            </button>
                          </th>
                          {values.map((status, i) => (
                            <td
                              className="border-t border-[var(--b-border-subtle)] p-0 text-center"
                              key={apps[i]}
                            >
                              {shown?.includes(i) ? (
                                <span className="block px-1 py-2 text-xs text-[var(--b-text-secondary)]">
                                  {reasons?.[i]}
                                </span>
                              ) : status === "mod" ? (
                                <a
                                  href={sources[i]}
                                  className="inline-flex min-h-11 max-w-full flex-col items-center justify-center gap-1 py-1 text-xs [overflow-wrap:anywhere] max-sm:hyphens-auto max-sm:[hyphenate-limit-chars:10_4_4] max-sm:[-webkit-hyphenate-limit-before:4] max-sm:[-webkit-hyphenate-limit-after:4] text-lime-300 light:text-lime-800! sm:flex-row sm:text-sm hover:underline"
                                >
                                  <Mark status={status} />
                                  {apps[i] === "Compositor"
                                    ? "Compare edits"
                                    : mod}
                                </a>
                              ) : (
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <button
                                      type="button"
                                      aria-label={
                                        apps[i] +
                                        " · " +
                                        name +
                                        " · " +
                                        cellLabel(status, i)
                                      }
                                      aria-controls={key + "-notes"}
                                      aria-expanded={open}
                                      onClick={toggle}
                                      className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center"
                                    >
                                      <Mark
                                        status={status}
                                        label={cellLabel(status, i)}
                                      />
                                    </button>
                                  </TooltipTrigger>
                                  <TooltipContent className="max-w-xs">
                                    {note
                                      ? stripLinks(note)
                                      : cellLabel(status, i)}
                                  </TooltipContent>
                                </Tooltip>
                              )}
                            </td>
                          ))}
                        </tr>
                        <tr id={key + "-notes"} hidden={hidden || !open}>
                          <td
                            colSpan={apps.length + 1}
                            className="bg-white/[0.025] p-0"
                          >
                            <div className="sticky start-0 w-fit max-w-[min(85vw,70ch)] p-4">
                              {note && (
                                <p className="mt-0 mb-3 text-base leading-relaxed text-[var(--b-text-secondary)]">
                                  <NoteText text={note} />
                                </p>
                              )}
                              {apps.map(
                                (app, i) =>
                                  values[i] === "unknown" &&
                                  reasons?.[i] && (
                                    <p
                                      key={app}
                                      className="mt-0 mb-3 text-sm text-[var(--b-text-secondary)]"
                                    >
                                      {app} · {reasons[i]}
                                    </p>
                                  ),
                              )}
                              <div className="flex flex-wrap gap-x-5 gap-y-2">
                                {sources.map((url, i) => {
                                  if (!url && !tested?.includes(i)) return null;
                                  const label =
                                    values[i] === "mod"
                                      ? apps[i] === "Compositor"
                                        ? "Compare edits"
                                        : mod
                                      : apps[i];
                                  const kind = tested?.includes(i)
                                    ? english
                                      ? "Hands-on"
                                      : t("features.handsOn")
                                    : values[i] === "mod"
                                      ? english
                                        ? "Mod"
                                        : t("features.mod")
                                      : english
                                        ? "Source"
                                        : t("features.source");
                                  return url ? (
                                    <a
                                      className={sourceLink}
                                      key={apps[i]}
                                      href={url}
                                    >
                                      {label} · {kind}
                                    </a>
                                  ) : (
                                    <span
                                      key={apps[i]}
                                      className="inline-flex items-center gap-1 text-sm text-[var(--b-text-secondary)]"
                                    >
                                      {label} · {kind}
                                    </span>
                                  );
                                })}
                                <a className={sourceLink} href={"#" + key}>
                                  <IconLink size={14} aria-hidden />
                                  {english
                                    ? reportCopy.permalink
                                    : t("features.permalink")}
                                </a>
                              </div>
                            </div>
                          </td>
                        </tr>
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </TooltipProvider>
          <ExpandRows
            expanded={more}
            onToggle={() => {
              setMore(!more);
              if (more) setExpanded([]);
            }}
            count={rows.length}
            limit={limit}
            noun="features"
            target="feature-table"
            {...(english
              ? {}
              : {
                  collapsedLabel: t("features.showAllFeatures", {
                    count: rows.length,
                  }),
                  expandedLabel: t("features.showFirstFeatures", { limit }),
                })}
          />
          <div
            hidden={!more}
            className="mt-4 text-sm text-[var(--b-text-secondary)]"
          >
            {combined && (
              <p id="additional-features" className="mt-0 mb-2 scroll-mt-36">
                {english ? (
                  <>
                    {article.counts[report.rows.length] ?? report.rows.length}{" "}
                    {article.core} {combined.rows.length}{" "}
                    {article.extra[combined.rows.length === 1 ? 0 : 1]}
                  </>
                ) : (
                  t("features.gradedCount", {
                    core: report.rows.length,
                    extra: combined.rows.length,
                  })
                )}
              </p>
            )}
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              {english && (
                <p className="m-0">
                  {featuresNote(report.rows)}{" "}
                  <a
                    className={sourceLink}
                    href={evidenceUrl + "#feature-checks"}
                  >
                    {article.method}
                  </a>
                  {slug === "miro" && (
                    <>
                      {" "}
                      ·{" "}
                      <a
                        className={sourceLink}
                        href={evidenceUrl.replace(
                          "/README.md",
                          "/diagram-checks/README.md",
                        )}
                      >
                        {article.diagramTests}
                      </a>
                    </>
                  )}
                </p>
              )}
              <DataDate section="features" />
            </div>
          </div>
        </BesideTable>
      </div>
      {!combined && (
        <AdditionalFeatures
          slug={slug}
          apps={apps}
          {...(english ? {} : { names: appendixNames })}
        />
      )}
    </section>
  );
}

// Editorial content for the English comparison edition.
const article = {
  counts: { 9: "Nine" } as Record<number, string>,
  core: "core features count toward the grade. The other",
  extra: ["doesn’t affect it.", "don’t affect it."] as const,
  method: "How we check feature support",
  scroll: "Swipe across the table to see all the apps.",
  diagramTests: "Diagram library results",
};
