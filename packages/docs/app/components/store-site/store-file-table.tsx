import type { FileResults } from "./guides/types";
import { EditorLabel } from "./store-editor-label";

const above = "sm:border-t sm:border-t-[var(--b-border-subtle)] ";
const place = "sm:px-4 sm:py-3.5 ";
const muted = "text-[var(--b-text-secondary)] ";

/** How each app did with the test files. On a phone, each app is its own block. */
export function FileTable({ columns, graded, rows, caption }: FileResults) {
  const look = (i: number) =>
    i === graded
      ? "bg-white/8 font-semibold text-[var(--b-text-primary)] light:bg-black/5 max-sm:-mx-2 max-sm:rounded-md max-sm:px-2 max-sm:py-1 "
      : muted;
  return (
    <figure className="m-0 grid gap-3">
      {caption && (
        <figcaption className={"text-sm " + muted}>{caption}</figcaption>
      )}
      <div className="overflow-hidden rounded-xl border border-[var(--b-border-subtle)]">
        <table className="my-0 w-full border-separate border-spacing-0 text-start text-sm tabular-nums max-sm:block">
          <thead className="max-sm:hidden">
            <tr className="text-xs">
              <td className={place} />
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
                className="border-[var(--b-border-subtle)] max-sm:grid max-sm:gap-2 max-sm:p-4 max-sm:not-first:border-t"
              >
                <th
                  scope="row"
                  className={
                    "text-start font-medium max-sm:pb-1 max-sm:text-base " +
                    place +
                    above
                  }
                >
                  <EditorLabel name={app} />
                </th>
                {note ? (
                  <td
                    colSpan={columns.length}
                    className={place + above + muted}
                  >
                    {note}
                  </td>
                ) : (
                  columns.map((column, i) => (
                    <td
                      key={column}
                      className={
                        "max-sm:flex max-sm:justify-between max-sm:gap-4 " +
                        place +
                        above +
                        look(i)
                      }
                    >
                      <span className="sm:hidden">{column}</span>
                      {cells[i]}
                    </td>
                  ))
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}
