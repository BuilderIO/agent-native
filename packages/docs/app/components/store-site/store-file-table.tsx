import { useT } from "@agent-native/core/client/i18n";

import type { FileCell, FileResults } from "./guides/types";
import { EditorLabel } from "./store-editor-label";
import { useEvidenceLabel } from "./store-evidence-labels";
import { Highlights } from "./store-highlights";
import { Mark } from "./store-photo-report";

const above = "border-t border-t-[var(--b-border-subtle)] ";
const place = "sm:px-4 sm:py-3.5 ";
const muted = "text-[var(--b-text-secondary)] ";

const hasStatus = (cell: FileCell | undefined) => typeof cell === "object";

/**
 * How each app did with the same files, or how each kind of file did in one
 * app. On a phone every row lines up with the page: the name first, and a lone
 * result beside it.
 */
export function FileTable({
  rowLabel,
  columns,
  graded,
  rows,
  caption,
  evidenceHref,
}: Omit<FileResults, "takeaway"> & { evidenceHref?: string }) {
  const t = useT();
  const translate = useEvidenceLabel();
  const results = columns.map((_, i) =>
    rows.some(({ cells = [] }) => hasStatus(cells[i])),
  );
  const checked = results.includes(true);
  const alone = results.filter(Boolean).length === 1;
  const look = (i: number) =>
    i === graded
      ? "bg-white/8 font-semibold text-[var(--b-text-primary)] light:bg-black/5 max-sm:-mx-2 max-sm:rounded-md max-sm:px-2 max-sm:py-1 "
      : results[i]
        ? "text-[var(--b-text-primary)] "
        : muted;
  // Where a cell goes on a phone.
  const onPhone = (i: number) =>
    alone && results[i]
      ? "max-sm:col-start-2 max-sm:row-start-1 "
      : "max-sm:col-span-2 ";
  return (
    <figure className="m-0 grid gap-3">
      {caption && (
        <figcaption className={"text-sm " + muted}>
          {translate(caption)}
        </figcaption>
      )}
      <div className="border-[var(--b-border-subtle)] max-sm:border-b sm:overflow-hidden sm:rounded-xl sm:border">
        <table className="my-0 w-full border-separate border-spacing-0 text-start text-sm tabular-nums max-sm:block">
          <thead className="max-sm:hidden">
            <tr className="text-xs">
              {rowLabel ? (
                <th
                  scope="col"
                  className={"text-start font-medium " + place + muted}
                >
                  {translate(rowLabel)}
                </th>
              ) : (
                <td className={place} />
              )}
              {columns.map((column, i) => (
                <th
                  key={column}
                  scope="col"
                  className={"text-start font-medium " + place + look(i)}
                >
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="max-sm:block">
            {rows.map(({ app, cells = [], note }) => (
              <tr
                key={app}
                className="border-[var(--b-border-subtle)] max-sm:grid max-sm:grid-cols-[1fr_auto] max-sm:gap-x-4 max-sm:gap-y-2 max-sm:border-t max-sm:py-4"
              >
                <th
                  scope="row"
                  className={
                    "text-start font-medium max-sm:border-t-0 max-sm:text-base " +
                    (alone ? "" : "max-sm:col-span-2 ") +
                    (checked ? "align-top " : "") +
                    place +
                    above
                  }
                >
                  {rowLabel ? (
                    translate(app)
                  ) : (
                    <EditorLabel name={app} label={translate(app)} />
                  )}
                </th>
                {note ? (
                  <td
                    colSpan={columns.length}
                    className={
                      "max-sm:col-span-2 max-sm:border-t-0 " +
                      place +
                      above +
                      muted
                    }
                  >
                    <Highlights text={translate(note)} />
                  </td>
                ) : (
                  columns.map((column, i) => {
                    const cell = cells[i];
                    return (
                      <td
                        key={column}
                        className={
                          "max-sm:border-t-0 " +
                          onPhone(i) +
                          (checked ? "align-top leading-relaxed " : "") +
                          place +
                          above +
                          look(i)
                        }
                      >
                        <span
                          className={
                            checked && (alone || !results[i])
                              ? "sr-only sm:hidden"
                              : "mb-0.5 block text-xs font-medium text-[var(--b-text-secondary)] sm:hidden"
                          }
                        >
                          {column}
                        </span>
                        {typeof cell === "object" ? (
                          <span className="inline-flex items-start gap-2 font-medium">
                            <Mark status={cell.status} />
                            <span>
                              <Highlights text={translate(cell.text)} />
                              {cell.source && cell.source !== evidenceHref && (
                                <a
                                  className={
                                    "block text-xs font-normal underline " +
                                    muted
                                  }
                                  href={cell.source}
                                >
                                  {t("features.source")}
                                </a>
                              )}
                            </span>
                          </span>
                        ) : typeof cell === "string" ? (
                          <Highlights text={translate(cell)} />
                        ) : (
                          cell
                        )}
                      </td>
                    );
                  })
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}
