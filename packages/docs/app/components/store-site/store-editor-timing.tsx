import measurements from "../../../scripts/store-evidence/vscode/results.json";
import figcraft from "../../../scripts/store-evidence/figcraft/results.json";
import { evidenceUrl } from "./store-photo-report-data";

export function EditorTiming({ slug }: { slug: string }) {
  const code = slug === "vs-code";
  const cases = code
    ? measurements.medians.map(
        (row) => [row.MiB + " MiB", row.openMs, row.insertMs] as const,
      )
    : [
        [
          "Six frames",
          Number(figcraft.median_openMs.toFixed(1)),
          Number(figcraft.median_exportMs.toFixed(1)),
        ] as const,
      ];
  const labels = code
    ? ["Plain text", "Open file", "Insert one character"]
    : ["Design", "Open file", "Export PDF"];
  return (
    <section className="border-t border-[var(--b-border-subtle)] pt-8">
      <h2 className="mb-3 text-2xl font-medium tracking-tight">
        {code ? "Large files in Microsoft VS Code" : "PDF export in FigCraft"}
      </h2>
      <p className="max-w-[72ch] leading-relaxed text-[var(--b-text-secondary)]">
        {code
          ? "How much does file size matter when you edit a log? With Microsoft VS Code already running, we opened three plain text files and inserted a character at the start of each. These are baseline timings for Microsoft’s editor only."
          : "We opened the six-frame Fieldwork design in FigCraft and exported every frame to a single PDF. The timer started with the editor ready and the file in memory."}
      </p>
      <table className="my-5 w-full table-fixed text-start tabular-nums">
        <thead>
          <tr>
            {labels.map((label, i) => (
              <th
                key={label}
                scope="col"
                className={
                  "pb-3 font-normal text-[var(--b-text-secondary)] " +
                  (i ? "text-end" : "text-start")
                }
              >
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {cases.map(([name, open, edit]) => (
            <tr key={name} className="border-t border-[var(--b-border-subtle)]">
              <th className="py-3 text-start font-normal" scope="row">
                {name}
              </th>
              {[open, edit].map((value, i) => (
                <td className="relative py-3 text-end" key={i}>
                  {code && (
                    <span
                      aria-hidden
                      className="absolute inset-y-2 start-3 rounded-sm bg-sky-300/15"
                      style={{
                        width:
                          (90 * value) /
                            Math.max(
                              ...cases.map((row) => row[i === 0 ? 1 : 2]),
                            ) +
                          "%",
                      }}
                    />
                  )}
                  <span className="relative">{value} ms</span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="max-w-[85ch] text-sm leading-relaxed text-[var(--b-text-secondary)]">
        {code
          ? "Apple M4 Max · VS Code 1.148.0 · Each column has its own scale. Medians of five opens and 55 edits per size. We timed editor commands, so these figures exclude keyboard and display latency."
          : "Apple M4 Max · FigCraft in Chromium · Median of seven runs, excluding startup, disk access and screen paint. We haven’t timed Figma on an equivalent file."}{" "}
        <a
          className="underline underline-offset-4"
          href={evidenceUrl.replace(
            "/README.md",
            "/" + (code ? "vscode" : "figcraft") + "/README.md",
          )}
        >
          Method and raw results
        </a>
      </p>
    </section>
  );
}
