import { IconDownload } from "@tabler/icons-react";

import { EditorLabel } from "./store-editor-label";
import { evidenceUrl } from "./store-photo-report-data";

const tests = [
  {
    slug: "excel",
    app: "GridCraft",
    format: "XLSX",
    finding:
      "We changed one cell in each workbook. All 160 formulas survived, and the saved results matched our independent calculations. We then changed the input again outside GridCraft. The formulas stayed intact. We checked recalculation only in GridCraft.",
    tip: "Before switching, change a number that feeds several totals in your own workbook. Reopen it and check that those totals update.",
  },
  {
    slug: "word",
    app: "WordCraft",
    format: "DOCX",
    finding:
      "We added “Final” to each title. The documents kept the text and structure we checked, including nested lists, tables and links. Outside WordCraft, we replaced “Final” with “Approved” in all 20 titles and read them back.",
    sample: "W10",
    expected: "São Paulo — 東京 · €35",
    tip: "Check names and addresses in every language you use before sending a document.",
  },
  {
    slug: "powerpoint",
    app: "DeckCraft",
    format: "PPTX",
    finding:
      "We deleted the middle slide from each three-slide deck. Outside DeckCraft, we could still edit all 40 remaining slide titles and replace the numbers behind four charts. One deck lost a link color setting but kept the destination.",
    sample: "P15",
    expected: "Montréal · 東京 · São Paulo",
    tip: "Use Export to save a PowerPoint copy, then present it on the computer you’ll use in the room.",
  },
];
const copy = {
  heading: "What changed after we reopened 60 Office files?", // i18n-ignore: English research article.
  summary: // i18n-ignore: English research article.
    "We could still edit all 60 exports with separate tools. Two files showed boxes instead of the Japanese characters for Tokyo on our Mac, even though the text was still there.",
  scope:
    "We used synthetic files and checked the contents after an unedited export, an edit and a fresh reopen. After reopening in the same app, we exported again and made another edit using a separate software library for each format. We didn’t open these files in Microsoft Office.",
  note: "The file kept 東京, but the characters appeared as boxes both times we opened it. We couldn’t isolate whether the app or the available fonts caused this.",
  source: "Test method and results for each file",
  originals: "Originals",
  exports: "Edited exports",
  passed: "20 of 20 passed the content checks",
  expected: "Expected text",
  workbookAlt:
    "GridCraft after reopening X13 with 158 in C6 and a final total of 586 in F9",
  workbook:
    "X13 · Changing C6 from 102 to 158 updated all four running totals.",
  before: "Before",
  after: "After reopening",
};
const base = "/store-preview/samples/office/";
export function OfficeFiles({ slug }: { slug?: string }) {
  const selected = tests.filter((t) => !slug || t.slug === slug);
  const first = selected.at(0);
  if (!first) return null;
  return (
    <section
      id="office-files"
      className="scroll-mt-28 border-t border-[var(--b-border-subtle)] pt-8"
    >
      <h2 className="m-0 text-2xl font-medium tracking-tight">
        {slug ? "File compatibility · " + first.format : copy.heading}
      </h2>
      {!slug && (
        <p className="my-4 max-w-[75ch] leading-relaxed">{copy.summary}</p>
      )}
      <div className={slug ? "mt-5" : "mt-6 grid gap-7 lg:grid-cols-3"}>
        {selected.map(({ app, format, finding, tip, sample, expected }) => (
          <article
            key={format}
            className={
              slug
                ? "grid items-start gap-x-8 md:grid-cols-2"
                : "border-t border-[var(--b-border-default)] pt-4"
            }
          >
            <div>
              {!slug && (
                <h3 className="mt-0 mb-2 text-lg font-medium">
                  <EditorLabel name={app} label={app + " · " + format} />
                </h3>
              )}
              <p className="mt-0 text-sm text-emerald-300 light:text-emerald-800">
                {copy.passed}
              </p>
              <p className="leading-relaxed text-[var(--b-text-secondary)]">
                {finding}
              </p>
              <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
                {[
                  [copy.originals, ""],
                  [copy.exports, "-exports"],
                ].map(([label, suffix]) => (
                  <a
                    key={label}
                    className="inline-flex items-center gap-1.5 underline underline-offset-4"
                    aria-label={label + " · 20 " + format + " files"}
                    download
                    href={base + format.toLowerCase() + suffix + ".zip"}
                  >
                    <IconDownload size={16} aria-hidden />
                    {label}
                  </a>
                ))}
              </div>
            </div>
            <div>
              {format === "XLSX" && (
                <table className="my-4 w-full text-start text-sm tabular-nums">
                  <caption className="mb-2 text-start">{copy.workbook}</caption>
                  <thead>
                    <tr className="text-[var(--b-text-secondary)]">
                      <th scope="col">Cell</th>
                      <th scope="col">{copy.before}</th>
                      <th scope="col">{copy.after}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      [340, 396],
                      [459, 515],
                      [486, 542],
                      [530, 586],
                    ].map(([before, after], index) => (
                      <tr
                        key={before}
                        className="border-t border-[var(--b-border-subtle)] text-center"
                      >
                        <th scope="row" className="font-normal">
                          F{6 + index}
                        </th>
                        <td>{before}</td>
                        <td>{after}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {slug && format === "XLSX" && (
                <img
                  loading="lazy"
                  decoding="async"
                  className="w-full rounded-lg"
                  width={734}
                  height={324}
                  src={base + "xlsx.webp"}
                  alt={copy.workbookAlt}
                />
              )}
              {sample && (
                <figure className="mx-0 my-4">
                  <figcaption className="mb-2 text-sm">
                    {sample} · {copy.expected} “{expected}”
                  </figcaption>
                  <img
                    loading="lazy"
                    decoding="async"
                    className="w-full max-w-md rounded-lg"
                    width={format === "DOCX" ? 450 : 460}
                    height={format === "DOCX" ? 90 : 100}
                    src={base + format.toLowerCase() + ".png"}
                    alt={
                      app +
                      " showing boxes instead of 東京 after reopening " +
                      sample
                    }
                  />
                  {slug && (
                    <p className="text-sm leading-relaxed text-[var(--b-text-secondary)]">
                      {copy.note}
                    </p>
                  )}
                </figure>
              )}
              {slug && <p className="leading-relaxed">{tip}</p>}
            </div>
          </article>
        ))}
      </div>
      <p className="mt-6 mb-2 max-w-[85ch] text-sm leading-relaxed text-[var(--b-text-secondary)]">
        {copy.scope}
      </p>
      <a
        className="text-sm underline underline-offset-4"
        href={evidenceUrl.replace(
          "/README.md",
          "/fieldwork/office/fidelity/README.md",
        )}
      >
        {copy.source}
      </a>
    </section>
  );
}
