import {
  photoRows as rows,
  project,
  reportCopy,
} from "./store-photo-report-data";
const colors = {
  "Built in": "text-emerald-300",

  Partial: "text-amber-300",
  Unsupported: "text-[var(--b-text-primary)]",
  Unverified: "text-[var(--b-text-secondary)]",
};
const proof =
  "text-sm underline underline-offset-4 decoration-white/30 hover:decoration-current";
const cell = "align-top py-4 text-left pe-3";
export function PhotoReport() {
  return (
    <section
      id="matrix"
      className="scroll-mt-24 border-t border-[var(--b-border-subtle)] pt-8"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="m-0 text-3xl font-medium tracking-tight">
          {reportCopy.heading}
        </h2>
        <a className={proof} href="#method-note">
          {reportCopy.method}
        </a>
      </div>
      <p className="mt-3 mb-5 max-w-prose text-[var(--b-text-secondary)]">
        {reportCopy.intro}
      </p>
      <table className="w-full wrap-anywhere table-fixed text-sm leading-relaxed md:text-base">
        <thead>
          <tr>
            <th scope="col" className={cell}>
              Task
            </th>
            <th scope="col" className={cell}>
              PhotoCraft
            </th>
            <th scope="col" className={cell}>
              Photoshop
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map(
            ([slug, task, state, label, url, note, ps, source, detail]) => (
              <tr
                key={task}
                id={"matrix-" + slug}
                className="group scroll-mt-24 border-t border-[var(--b-border-subtle)]"
              >
                <th scope="row" className={cell + " font-normal"}>
                  <a className="hover:underline" href={"#matrix-" + slug}>
                    {task}
                  </a>
                </th>
                {(
                  [
                    [state, label, url, note],
                    [ps, "Adobe docs", source, detail],
                  ] as const
                ).map(([status, sourceName, href, text]) => (
                  <td key={href} className={cell}>
                    <span className="hidden group-target:block mb-2">
                      {href === source ? "Photoshop" : "PhotoCraft"}
                    </span>
                    <div className={colors[status]}>{status}</div>
                    <div className="my-1 max-w-[34ch] text-[var(--b-text-secondary)]">
                      {text}
                    </div>
                    <a href={href} className={proof}>
                      {sourceName}
                    </a>
                    {slug === "history" && href === project && (
                      <a
                        className="mt-2 block text-sm text-teal-200 underline underline-offset-4"
                        href="#history-wipe"
                      >
                        {reportCopy.addon}
                      </a>
                    )}
                  </td>
                ))}
              </tr>
            ),
          )}
        </tbody>
      </table>
      <details
        id="method"
        className="scroll-mt-24 border-y border-[var(--b-border-subtle)] py-4"
      >
        <summary id="method-note" className="cursor-pointer scroll-mt-24">
          {reportCopy.date}
        </summary>
        <p className="max-w-prose leading-relaxed text-[var(--b-text-secondary)]">
          {reportCopy.order}
        </p>
        <p className="max-w-prose leading-relaxed text-[var(--b-text-secondary)]">
          {reportCopy.test}
        </p>
        <p className="max-w-prose leading-relaxed text-[var(--b-text-secondary)]">
          {reportCopy.scope}
        </p>
      </details>
    </section>
  );
}
