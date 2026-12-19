import {
  IconBook2,
  IconCheck,
  IconChevronDown,
  IconCircleHalf2,
  IconLink,
  IconPlus,
  IconQuestionMark,
  IconX,
} from "@tabler/icons-react";
import { Fragment, useState } from "react";

import {
  Tooltip,
  TooltipProvider,
  TooltipContent,
  TooltipTrigger,
} from "../ui/tooltip";
import {
  featureReport,
  labels,
  reportCopy,
  type Status,
} from "./store-photo-report-data";

const marks = {
  verified: [IconCheck, "bg-emerald-400/15 text-emerald-400"],
  documented: [IconBook2, "bg-white/5 text-[var(--b-text-secondary)]"],
  mod: [IconPlus, "bg-lime-300/15 text-lime-300"],
  partial: [IconCircleHalf2, "bg-amber-400/15 text-amber-300"],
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
export function FeatureReport({ slug }: { slug: string }) {
  const report = featureReport(slug);
  const [expanded, setExpanded] = useState<string[]>([]);

  if (!report) return null;
  const { app, original, rows, basis } = report;
  const all = expanded.length === rows.length;
  const legend: Status[] = [
    "verified",
    "documented",
    "mod",
    "partial",
    "missing",
    "unknown",
  ];
  return (
    <section
      id="matrix"
      aria-labelledby="matrix-heading"
      className="scroll-mt-24 border-t border-[var(--b-border-subtle)] pt-8"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2
          id="matrix-heading"
          className="m-0 text-2xl font-medium tracking-tight"
        >
          {reportCopy.heading}
        </h2>
        <time
          dateTime="2026-12-19"
          className="text-sm text-[var(--b-text-secondary)]"
        >
          {reportCopy.date}
        </time>
      </div>
      <p className="mt-2 mb-4 max-w-prose leading-relaxed text-[var(--b-text-secondary)]">
        {basis}
      </p>
      <ul className="m-0 mb-4 flex list-none flex-wrap gap-x-5 gap-y-2 p-0 text-sm text-[var(--b-text-secondary)]">
        {legend
          .filter((status) =>
            rows.some((row) => row[2] === status || row[3] === status),
          )
          .map((status) => (
            <li key={status} className="flex items-center gap-1.5">
              <span aria-hidden>
                <Mark status={status} />
              </span>
              {status === "verified"
                ? app + " · " + labels.verified
                : labels[status]}
            </li>
          ))}
      </ul>
      <TooltipProvider delayDuration={250}>
        <table
          aria-labelledby="matrix-heading"
          className="w-full table-fixed border-collapse text-sm"
        >
          <thead>
            <tr className="border-b border-[var(--b-border-default)]">
              <th
                scope="col"
                className="w-[48%] py-3 text-left font-normal text-[var(--b-text-secondary)] md:w-1/2"
              >
                {reportCopy.guidance}
              </th>
              {[app, original].map((name) => (
                <th
                  key={name}
                  scope="col"
                  className="pb-2 pt-3 text-center text-[13px] font-medium md:text-base"
                >
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(
              ([id, name, left, right, note, leftURL, rightURL, mod]) => {
                const open = expanded.includes(id);
                const key = "matrix-" + id;
                return (
                  <Fragment key={id}>
                    <tr
                      id={key}
                      className="group relative scroll-mt-24 border-b border-[var(--b-border-subtle)] hover:bg-white/[0.035] target:bg-white/5"
                    >
                      <th scope="row" className="p-0 text-left font-normal">
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <button
                              type="button"
                              className="flex min-h-11 w-full cursor-pointer items-center gap-2 py-2 pe-2 text-left after:absolute after:inset-0 md:text-base"
                              aria-expanded={open}
                              aria-controls={key + "-notes"}
                              onClick={() => {
                                setExpanded(
                                  open
                                    ? expanded.filter((item) => item !== id)
                                    : [...expanded, id],
                                );
                              }}
                            >
                              <IconChevronDown
                                className={
                                  "shrink-0 text-[var(--b-text-secondary)] " +
                                  (open ? "rotate-180" : "")
                                }
                                size={15}
                                aria-hidden
                              />
                              {name}
                            </button>
                          </TooltipTrigger>
                          {!open && (
                            <TooltipContent
                              side="top"
                              align="start"
                              collisionPadding={12}
                              className="builder-brand-tokens pointer-events-none max-w-[min(22rem,90vw)] border-[var(--b-border-default)]! bg-[var(--b-bg-raised)]! p-3! text-sm! leading-relaxed text-[var(--b-text-primary)]!"
                            >
                              {note}
                            </TooltipContent>
                          )}
                        </Tooltip>
                      </th>
                      {([left, right] as const).map((status, index) => (
                        <td
                          key={index === 0 ? app : original}
                          className="p-0 text-center align-middle"
                        >
                          <span className="mb-1 hidden text-xs group-target:block">
                            {index === 0 ? app : original}
                          </span>
                          {status === "mod" ? (
                            <a
                              href={leftURL}
                              className="relative z-10 inline-flex min-h-11 min-w-11 items-center justify-center gap-1 text-lime-300! hover:underline"
                              aria-label={labels.mod + " · " + mod}
                            >
                              <Mark status={status} />
                              <span className="hidden sm:inline">{mod}</span>
                            </a>
                          ) : (
                            <Mark status={status} />
                          )}
                        </td>
                      ))}
                    </tr>
                    <tr id={key + "-notes"} hidden={!open}>
                      <td
                        colSpan={3}
                        className="border-b border-[var(--b-border-subtle)] bg-white/[0.025] p-4 md:ps-6"
                      >
                        <p className="m-0 max-w-prose text-base leading-relaxed text-[var(--b-text-secondary)]">
                          {note}
                        </p>
                        <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2">
                          <a className={sourceLink} href={leftURL}>
                            {mod ?? app} · {labels[left]}
                          </a>
                          <a className={sourceLink} href={rightURL}>
                            {original} · {labels[right]}
                          </a>
                          <a className={sourceLink} href={"#" + key}>
                            <IconLink size={14} aria-hidden />
                            {reportCopy.permalink}
                          </a>
                        </div>
                      </td>
                    </tr>
                  </Fragment>
                );
              },
            )}
          </tbody>
        </table>
      </TooltipProvider>
      <button
        type="button"
        className="mt-4 cursor-pointer text-sm underline underline-offset-4"
        aria-expanded={all}
        onClick={() => {
          setExpanded(all ? [] : rows.map((row) => row[0]));
        }}
      >
        {all ? "Show summary" : "See the full report"}
      </button>
    </section>
  );
}
