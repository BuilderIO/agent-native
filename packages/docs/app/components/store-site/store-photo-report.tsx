import {
  IconCheck,
  IconChevronDown,
  IconCircleHalf2,
  IconLink,
  IconPlus,
  IconQuestionMark,
  IconX,
} from "@tabler/icons-react";
import { Fragment, useState, useEffect } from "react";

import {
  Tooltip,
  TooltipProvider,
  TooltipContent,
  TooltipTrigger,
} from "../ui/tooltip";
import { AdditionalFeatures } from "./store-additional-features";
import { DataDate } from "./store-data-date";
import { Highlights } from "./store-highlights";
import {
  evidenceNote,
  evidenceUrl,
  featureReport,
  featureIntros,
  labels,
  reportCopy,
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
function Mark({ status }: { status: Status }) {
  const [Glyph, style] = marks[status];
  return (
    <span
      className={
        "inline-flex size-5 shrink-0 items-center justify-center rounded-full " +
        style
      }
    >
      <Glyph size={14} stroke={2.3} aria-hidden />
      <span className="sr-only">{labels[status]}</span>
    </span>
  );
}
const sourceLink =
  "inline-flex items-center gap-1 text-sm text-[var(--b-text-primary)] underline underline-offset-4";
import type { Comparison } from "./store-alternatives-data";
import { AppIcon } from "./store-tiles";
export function FeatureReport({
  slug,
  guide,
  grid,
}: {
  slug: string;
  guide?: Comparison | undefined;
  grid?: FeatureGrid | undefined;
}) {
  const report = grid ?? featureReport(slug);
  const [expanded, setExpanded] = useState<string[]>([]);
  useEffect(() => {
    function reveal() {
      const id = location.hash.slice("#matrix-".length);
      if (
        location.hash.startsWith("#matrix-") &&
        (grid ?? featureReport(slug))?.rows.some((row) => row.id === id)
      )
        setExpanded([id]);
    }
    reveal();
    window.addEventListener("hashchange", reveal);
    return () => window.removeEventListener("hashchange", reveal);
  }, [slug, grid]);
  if (!report) return null;
  const { apps, rows } = report;
  const all = expanded.length === rows.length;
  const legend: Status[] = ["verified", "mod", "partial", "missing", "unknown"];
  const sticky =
    "sticky start-0 z-10 bg-[var(--b-bg-page)] text-left font-normal";
  return (
    <section
      id="matrix"
      className="min-w-0 max-w-full scroll-mt-32 border-t border-[var(--b-border-subtle)] pt-8"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2
          id="matrix-heading"
          className="m-0 text-2xl font-medium tracking-tight"
        >
          {reportCopy.heading}
        </h2>
      </div>
      {featureIntros[slug] && (
        <p className="mt-3 mb-5 lg:max-w-[75%] leading-relaxed text-[var(--b-text-secondary)]">
          <Highlights text={featureIntros[slug]} />
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 pb-3">
        <ul className="m-0 flex flex-wrap gap-x-5 gap-y-2 p-0 text-sm text-[var(--b-text-secondary)]">
          {legend
            .filter((status) => rows.some((row) => row.values.includes(status)))
            .map((status) => (
              <li key={status} className="flex items-center gap-1.5">
                <span aria-hidden>
                  <Mark status={status} />
                </span>
                {labels[status]}
              </li>
            ))}
        </ul>
        <button
          type="button"
          className="min-h-11 cursor-pointer text-sm underline underline-offset-4"
          aria-controls="feature-table"
          aria-expanded={all}
          onClick={() => setExpanded(all ? [] : rows.map((r) => r.id))}
        >
          {all ? "Show summary" : "See the full report"}
        </button>
      </div>
      {apps.length > 3 && (
        <p className="mb-2 text-xs text-[var(--b-text-secondary)] sm:hidden">
          {article.scroll}
        </p>
      )}
      <TooltipProvider delayDuration={180}>
        <div
          role="region"
          aria-labelledby="matrix-heading"
          tabIndex={0}
          className="max-w-full overflow-x-auto overscroll-x-contain"
        >
          <table
            id="feature-table"
            aria-labelledby="matrix-heading"
            className="w-full table-fixed border-separate border-spacing-0 text-sm"
            style={
              apps.length > 3
                ? { minWidth: 120 + apps.length * 100 }
                : undefined
            }
          >
            <thead>
              <tr>
                <th
                  scope="col"
                  className={
                    sticky +
                    " py-3 text-[var(--b-text-secondary)] " +
                    (apps.length > 3
                      ? "w-[120px] md:w-[24%]"
                      : apps.length === 3
                        ? "w-[34%] md:w-[30%]"
                        : "w-[40%] md:w-[30%]")
                  }
                >
                  Feature
                </th>
                {apps.map((name, i) => {
                  const app = guide?.apps.find((a) => a.name === name);
                  const pair = slug === "figma" || slug === "photoshop";
                  return (
                    <th
                      key={name}
                      scope="col"
                      className="px-0.5 py-3 text-center align-top text-xs font-medium [overflow-wrap:anywhere] sm:align-middle sm:text-sm md:text-base [&>a]:max-sm:flex-col [&>span]:max-sm:flex-col [&>*]:max-w-full"
                    >
                      {pair && i === 2 ? (
                        <a
                          className="inline-flex items-center gap-2 underline-offset-4 hover:underline"
                          href={"/apps/store/" + name.toLowerCase() + "/"}
                        >
                          <img
                            decoding="async"
                            loading="lazy"
                            className="size-5"
                            src={
                              "/store-preview/icons/" +
                              name.toLowerCase() +
                              ".svg"
                            }
                            alt=""
                          />
                          {name}
                        </a>
                      ) : app && (pair || grid) ? (
                        <span className="inline-flex items-center gap-2">
                          <AppIcon app={app} size={22} />
                          {name}
                        </span>
                      ) : app ? (
                        <a
                          className="inline-flex items-center gap-2 underline-offset-4 hover:underline"
                          href={"#option-" + app.id}
                        >
                          <AppIcon app={app} size={22} />
                          {name}
                        </a>
                      ) : (
                        <span className="inline-flex items-center gap-2">
                          {guide && (pair || i === 0) && (
                            <img
                              decoding="async"
                              loading="lazy"
                              className="size-5 rounded"
                              alt=""
                              src={"/store-preview/brands/" + slug + ".png"}
                            />
                          )}
                          {name}
                        </span>
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {rows.map(({ id, name, values, note, sources, mod, tested }) => {
                const key = "matrix-" + id;
                const open = expanded.includes(id);
                const toggle = () =>
                  setExpanded(
                    open ? expanded.filter((x) => x !== id) : [...expanded, id],
                  );
                return (
                  <Fragment key={id}>
                    <tr
                      id={key}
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
                          className="flex min-h-12 w-full cursor-pointer items-center gap-1 py-2 pe-1 text-left text-xs [overflow-wrap:anywhere] sm:gap-2 sm:pe-2 sm:text-sm md:text-base"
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
                          {status === "mod" ? (
                            <a
                              href={sources[i]}
                              className="inline-flex min-h-11 max-w-full flex-col items-center justify-center gap-1 py-1 text-xs [overflow-wrap:anywhere] text-lime-300 light:text-lime-800! sm:flex-row sm:text-sm hover:underline"
                            >
                              <Mark status={status} />
                              {apps[i] === "Compositor" ? "Compare edits" : mod}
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
                                    labels[status]
                                  }
                                  aria-controls={key + "-notes"}
                                  aria-expanded={open}
                                  onClick={toggle}
                                  className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center"
                                >
                                  <Mark status={status} />
                                </button>
                              </TooltipTrigger>
                              <TooltipContent className="max-w-xs">
                                {note}
                              </TooltipContent>
                            </Tooltip>
                          )}
                        </td>
                      ))}
                    </tr>
                    <tr id={key + "-notes"} hidden={!open}>
                      <td
                        colSpan={apps.length + 1}
                        className="bg-white/[0.025] p-0"
                      >
                        <div className="sticky start-0 w-fit max-w-[min(85vw,70ch)] p-4">
                          <p className="m-0 text-base leading-relaxed text-[var(--b-text-secondary)]">
                            {note}
                          </p>
                          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
                            {sources.map(
                              (url, i) =>
                                url && (
                                  <a
                                    className={sourceLink}
                                    key={apps[i]}
                                    href={url}
                                  >
                                    {values[i] === "mod"
                                      ? apps[i] === "Compositor"
                                        ? "Compare edits"
                                        : mod
                                      : apps[i]}{" "}
                                    ·{" "}
                                    {id === "open-psd" &&
                                    apps[i] === "Compositor"
                                      ? "Decoder test"
                                      : tested?.includes(i)
                                        ? "Hands-on"
                                        : values[i] === "mod"
                                          ? "Mod"
                                          : "Source"}
                                  </a>
                                ),
                            )}
                            <a className={sourceLink} href={"#" + key}>
                              <IconLink size={14} aria-hidden />
                              {reportCopy.permalink}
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
      <div className="mt-4 flex flex-wrap items-baseline justify-between gap-3 text-sm text-[var(--b-text-secondary)]">
        <p className="m-0">
          {evidenceNote}{" "}
          <a className={sourceLink} href={evidenceUrl + "#feature-checks"}>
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
        <DataDate section="features" />
      </div>
      <AdditionalFeatures slug={slug} apps={apps} />
    </section>
  );
}

// Editorial content for the English comparison edition.
const article = {
  method: "How we verify features",
  scroll: "Swipe across the table to see all the apps.",
  diagramTests: "Diagram library tests",
};
