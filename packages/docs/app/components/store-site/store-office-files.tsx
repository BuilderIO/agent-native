import { IconCheck, IconDownload } from "@tabler/icons-react";

import { fileResult, officeCases } from "./store-benchmark-compatibility";
import { EditorLabel } from "./store-editor-label";
import { FileDetails } from "./store-file-fidelity";
import { evidenceUrl } from "./store-photo-report-data";

const tests = [
  {
    slug: "excel",
    app: "GridCraft",
    format: "XLSX",
    version: "0.20.0",
    finding:
      "We set C6 to 158 in each workbook. All 160 formulas survived, and the saved results matched our independent calculations. We then changed C6 to 200 outside GridCraft. The formulas stayed intact. We checked recalculation only in GridCraft.",
    tip: "Before switching, change a number that feeds several totals in your own workbook. Reopen it and check that those totals update.",
  },
  {
    slug: "word",
    app: "WordCraft",
    format: "DOCX",
    version: "0.21.0",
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
    version: "0.20.0",
    finding:
      "We deleted the middle slide from each three-slide deck. Outside DeckCraft, we could still edit all 40 remaining slide titles and replace the numbers behind four charts. P17 lost a link color setting but kept the destination.",
    sample: "P15",
    expected: "Montréal · 東京 · São Paulo",
    tip: "Use Export to save a PowerPoint copy, then present it on the computer you’ll use in the room.",
  },
];
function contentScore(app: string) {
  const result = fileResult(app);
  if (!result) throw new Error("Missing file checks for " + app);
  return result.passed + " of " + result.total + " " + copy.passed;
}

const copy = {
  heading: "Office file compatibility", // i18n-ignore: English research article.
  // i18n-ignore: English research article.
  summary:
    "We could still edit all 60 exports with separate tools. Two files showed boxes instead of the Japanese characters for Tokyo on our Mac, even though the text was still there.",
  scope:
    "We tested synthetic files in the browser. We checked each export before editing, after saving an edit and after reopening in a fresh session. We used a separate library to edit each final export. Visual spot checks can miss layout changes. We didn’t open these files in Microsoft Office.",
  note: "The file kept 東京, but the characters appeared as boxes both times we opened it. We couldn’t isolate whether the app or the available fonts caused this.",
  source: "Test method and results for each file",
  originals: "Originals",
  exports: "Edited exports",
  passed: "passed the content checks",
  stages: ["Unedited export", "After editing", "After reopening"],
  checkCount: "checks across",
  file: "file",
  files: "files",
  checkPassed: "Passed the file check",
  visual: "Display issue",
  method:
    "These files share templates. Each file must pass all three content checks to count toward the score. We record display issues separately.",
  expected: "Expected text",
  workbookAlt:
    "GridCraft after reopening X13 with 158 in C6 and a final total of 586 in F9",
  workbook:
    "X13 · Changing C6 from 102 to 158 updated all four running totals.",
  before: "Before",
  after: "After reopening",
};
const base = "/store-preview/samples/office/";
function OfficeChecks({ format }: { format: string }) {
  const rows = officeCases(format);
  const heading = format + " " + copy.file;
  const summary = [
    rows.length * copy.stages.length,
    copy.checkCount,
    rows.length,
    format,
    copy.files,
  ].join(" ");
  const label =
    "sticky start-0 w-32 bg-[var(--b-bg-page)] py-2 pe-2 text-start font-medium";
  return (
    <FileDetails summary={summary}>
      <div
        className="overflow-x-auto"
        role="region"
        aria-label={summary}
        tabIndex={0}
      >
        <table className="w-full min-w-[42rem] table-fixed text-center text-xs tabular-nums">
          <thead>
            <tr>
              <th scope="col" className={label}>
                {heading}
              </th>
              {rows.map(({ file, name, issue }) => (
                <th
                  key={file}
                  scope="col"
                  title={file + " · " + name}
                  className={
                    issue
                      ? "bg-amber-400/15 text-amber-200 light:text-amber-800"
                      : "font-medium"
                  }
                >
                  {file.slice(1, 3)}
                  <span className="sr-only"> · {name}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {copy.stages.map((stage, i) => (
              <tr
                key={stage}
                className="border-t border-[var(--b-border-subtle)]"
              >
                <th scope="row" className={label}>
                  {stage}
                </th>
                {rows.map(({ file, name, checks, issue }) => (
                  <td
                    key={file}
                    className={issue ? "bg-amber-400/10" : undefined}
                    title={name + " · " + checks[i]}
                  >
                    {checks[i] === "pass" ? (
                      <>
                        <IconCheck
                          aria-hidden
                          size={17}
                          className="mx-auto text-emerald-300 light:text-emerald-800"
                        />
                        <span className="sr-only">{copy.checkPassed}</span>
                      </>
                    ) : (
                      checks[i]
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="my-4 flex flex-wrap gap-x-6 gap-y-2 text-xs">
        <span className="inline-flex items-center gap-1">
          <IconCheck
            aria-hidden
            size={16}
            className="text-emerald-300 light:text-emerald-800"
          />
          {copy.checkPassed}
        </span>
        {rows
          .filter((row) => row.issue)
          .map(({ file, issue }) => (
            <span key={file} className="text-amber-200 light:text-amber-800">
              {copy.visual} · {file} · {issue}
            </span>
          ))}
      </div>
      <ul className="m-0 grid list-none gap-x-5 gap-y-2 p-0 text-sm sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
        {rows.map(({ file, name, differences }) => (
          <li
            key={file}
            className="grid grid-cols-[2rem_1fr] items-baseline gap-x-2"
          >
            <span className="font-medium text-[var(--b-text-primary)] tabular-nums">
              {file.slice(0, 3)}
            </span>
            <span>
              {name}
              {differences && " · " + differences}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-5 mb-0 max-w-[85ch]">{copy.method}</p>
    </FileDetails>
  );
}

export function OfficeFiles({ slug }: { slug?: string }) {
  const selected = tests.filter((t) => !slug || t.slug === slug);
  const first = selected.at(0);
  if (!first) return null;
  return (
    <section
      id="office-files"
      className="min-w-0 scroll-mt-28 border-t border-[var(--b-border-subtle)] pt-8"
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
                {contentScore(app)}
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
        {slug && first.app + " " + first.version + " · "}
        {copy.scope}
      </p>
      {slug && <OfficeChecks format={first.format} />}
      <a
        className="mt-4 inline-block text-sm underline underline-offset-4"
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
