import { benchmarkMethodology } from "./benchmark-pages";
import {
  DesignGallery,
  DesignHandoff,
  designGrades,
} from "./store-file-fidelity";
import { evidenceUrl } from "./store-photo-report-data";
import { useStorePath } from "./store-site-flag";

// English benchmark edition.
const copy = {
  grade: "Compatibility", // i18n-ignore: English benchmark edition.
  rule: "A file passes if at least 95% of its pixels match the saved Figma preview within 16 levels of red, green and blue on a 0–255 scale. The score is the percentage of files that passed.",
  files: "files passed",
  caveat:
    "We compared command-line renders to embedded previews, which can be out of date. Three files lacked previews and one other was blank. Fonts and smoothing can change the result.",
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
  const row = designGrades.find(({ app }) => app === editor);
  return (
    <section
      id="file-compatibility"
      className="flex min-w-0 scroll-mt-32 flex-col gap-5"
    >
      <div className={"grid gap-5 pt-8 sm:grid-cols-[1fr_auto] " + rule}>
        <div className="flex flex-col gap-3">
          <h2 className={heading}>{copy.grade}</h2>
          <p className={note}>{copy.rule}</p>
        </div>
        {row && (
          <div className="flex flex-wrap items-center gap-x-4 text-sm tabular-nums text-emerald-300 sm:block sm:text-right light:text-emerald-800">
            <strong className="block text-2xl font-medium tracking-tight">
              {row.grade}
              <span className="text-sm">/100</span>
            </strong>
            <span className="font-medium">
              {row.passed}/{row.total}
            </span>{" "}
            <span className="text-[var(--b-text-secondary)]">{copy.files}</span>
          </div>
        )}
      </div>
      <DesignGallery editor={editor} />
      <DesignHandoff />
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
    </section>
  );
}
