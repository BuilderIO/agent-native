import { useState } from "react";
import type { Comparison } from "./store-alternatives-data";
import type { GroupReportData } from "./store-group-report-data";
import { reportCopy } from "./store-photo-report-data";
import { AppIcon } from "./store-tiles";

export function GroupReport({
  report,
  guide,
}: {
  report: GroupReportData;
  guide: Comparison;
}) {
  const { apps, rows } = report;
  const [full, setFull] = useState(false);
  const [selected, setSelected] = useState(1);
  const visibleIndex = selected < apps.length ? selected : 1;
  function heading(name: string, i: number) {
    const app = guide.apps.find((item) => item.name === name);
    return (
      <th
        key={name}
        scope="col"
        className={
          (i === 0 || i === visibleIndex ? "" : "hidden lg:table-cell ") +
          "align-bottom pb-4 pe-2 font-medium"
        }
      >
        {app ? (
          <a
            href={"#option-" + app.id}
            className="inline-flex items-center gap-2 underline-offset-4 hover:underline"
          >
            <AppIcon app={app} size={24} />
            {name}
          </a>
        ) : (
          <span className="inline-flex items-center gap-2">
            {i === 0 && (
              <img
                className="size-6 shrink-0 rounded-md"
                alt=""
                src={"/store-preview/brands/" + guide.slug + ".png"}
              />
            )}
            {name}
          </span>
        )}
      </th>
    );
  }
  return (
    <section
      id="matrix"
      className="min-w-0 scroll-mt-24 border-t border-[var(--b-border-subtle)] pt-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="group-heading"
          className="m-0 text-2xl font-medium tracking-tight"
        >
          Where they differ
        </h2>
        <button
          type="button"
          className="min-h-11 cursor-pointer text-sm underline underline-offset-4"
          aria-controls="feature-table"
          aria-expanded={full}
          onClick={() => setFull(!full)}
        >
          {full ? "Show summary" : "See the full report"}
        </button>
      </div>
      <p className="mt-2 mb-5 text-sm text-[var(--b-text-secondary)]">
        Product documentation · {reportCopy.date}
      </p>
      <label className="mb-5 flex flex-wrap items-center gap-3 text-sm lg:hidden">
        Compare with
        <select
          value={visibleIndex}
          onChange={(e) => setSelected(Number(e.target.value))}
          className="min-h-11 max-w-full rounded-md border border-[var(--b-border-default)] bg-transparent px-2"
        >
          {apps.slice(1).map((name, i) => (
            <option value={i + 1} key={name}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <table
        id="feature-table"
        aria-labelledby="group-heading"
        className="w-full table-fixed border-collapse text-left text-sm lg:text-base"
      >
        <thead>
          <tr>
            <th
              scope="col"
              className="pb-4 align-bottom font-normal text-[var(--b-text-secondary)]"
            >
              Feature
            </th>
            {apps.map(heading)}
          </tr>
        </thead>
        {rows.map(({ name, values, note, sources }) => (
          <tbody key={name}>
            <tr className="border-t border-[var(--b-border-subtle)] align-top">
              <th scope="row" className="py-4 pe-3 font-normal">
                {name}
              </th>
              {apps.map((app, i) => (
                <td
                  key={app}
                  className={
                    (i === 0 || i === visibleIndex
                      ? ""
                      : "hidden lg:table-cell ") +
                    "py-4 pe-2 leading-relaxed text-[var(--b-text-secondary)] [overflow-wrap:anywhere]"
                  }
                >
                  {full && sources[i] ? (
                    <a
                      href={sources[i]}
                      className="underline underline-offset-4"
                      aria-label={app + " · " + values[i]}
                    >
                      {values[i]}
                    </a>
                  ) : (
                    values[i]
                  )}
                </td>
              ))}
            </tr>
            {full && (
              <tr>
                <td
                  colSpan={apps.length + 1}
                  className="pb-4 text-sm leading-relaxed"
                >
                  <p className="m-0 max-w-prose">{note}</p>
                </td>
              </tr>
            )}
          </tbody>
        ))}
      </table>
    </section>
  );
}
