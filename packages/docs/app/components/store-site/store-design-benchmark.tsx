import { benchmarkMethodology } from "./benchmark-pages";
import { EditorLabel } from "./store-editor-label";
import { DesignGallery, designGrades } from "./store-file-fidelity";
import { evidenceUrl } from "./store-photo-report-data";
import { useStorePath } from "./store-site-flag";

// English benchmark edition.
const copy = {
  grade: "Compatibility", // i18n-ignore: English benchmark edition.
  rule: "The grade is the percentage of files that passed. A file passes if at most 5% of pixels differ from the embedded .fig preview by more than 16 out of 255 in any RGB channel.",
  files: "files passed",
  caveat:
    "We compared command-line renders to embedded previews, which can be out of date. Three files lacked previews and one other was blank. Fonts and smoothing can change the result.",
  handoff: "Component edits",
  buttons:
    "In Figma, moving a label in a FigCraft component moved it in both copies. The red Cancel button kept its color and wording. We tested one button set.",
  handoffLink: "See the edit in Figma",
  method: "How we grade imports",
  code: "Pixel comparison code",
};

const heading = "m-0 text-2xl font-medium tracking-tight";
const note =
  "m-0 max-w-[78ch] text-sm leading-relaxed text-[var(--b-text-secondary)]";
const link = "underline! underline-offset-4";
const rule = "border-t border-[var(--b-border-subtle)]";
const evidence = evidenceUrl.replace("/README.md", "");

export function DesignBenchmark({ editor }: { editor: string }) {
  const path = useStorePath();
  return (
    <div className="flex min-w-0 flex-col gap-5">
      <div className={"grid gap-5 pt-8 sm:grid-cols-[1fr_auto] " + rule}>
        <div className="flex flex-col gap-3">
          <h2 className={heading}>{copy.grade}</h2>
          <p className={note}>{copy.rule}</p>
        </div>
        {designGrades
          .filter((row) => row.app === editor)
          .map(({ app, passed, total, grade }) => (
            <div
              key={app}
              className="flex flex-wrap items-center gap-x-4 text-sm tabular-nums sm:block"
            >
              <div className="font-medium">
                <EditorLabel name={app} />
              </div>
              <div className="text-emerald-300 light:text-emerald-800">
                <strong className="block text-2xl font-medium tracking-tight">
                  {grade}
                  <span className="text-sm">/100</span>
                </strong>
                <span className="font-medium">
                  {passed}/{total}
                </span>{" "}
                <span className="text-[var(--b-text-secondary)]">
                  {copy.files}
                </span>
              </div>
            </div>
          ))}
      </div>
      <DesignGallery editor={editor} />
      <p className={note}>
        {copy.caveat}{" "}
        <a
          className={link}
          href={path(benchmarkMethodology.path) + "#evidence"}
        >
          {copy.method}
        </a>
        {" · "}
        <a className={link} href={evidence + "/fig-files/compare.py"}>
          {copy.code}
        </a>
      </p>
      {editor === "FigCraft" && (
        <>
          <h2 className={heading}>{copy.handoff}</h2>
          <p className={note}>
            {copy.buttons}{" "}
            <a
              className={link}
              href={
                evidence +
                "/storefront/figma/README.md#a-component-handoff-from-figcraft"
              }
            >
              {copy.handoffLink}
            </a>
          </p>
        </>
      )}
    </div>
  );
}
