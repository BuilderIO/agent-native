import { IconArrowDownRight } from "@tabler/icons-react";

import { sentimentIndex } from "./store-community";
import { playerImport } from "./store-editor-timing";
import { designMatch } from "./store-file-fidelity";
import { evidenceUrl, type FeatureGrid } from "./store-photo-report-data";

const marks = [
  ["differences", "Price", "Free", "Open-source editor"],
  ["interface", "Interface", "A−", "Familiar layers and curves"],
  ["matrix", "Features", "B", "Gaps in actions and plug-ins"],
  ["file-compatibility", "PSD fidelity", "B", "12 of 22 exact matches"],
  ["performance", "Performance", "C", "Slower on our large edit"],
] as const;

type Mark = readonly [string, string, string, string];
export function PhotoQuickReview({ figma = false }: { figma?: boolean }) {
  const app = figma ? "FigCraft" : "PhotoCraft";
  const community = sentimentIndex(figma ? "figcraft" : "photocraft");
  const cards: readonly Mark[] = figma
    ? [
        marks[0],
        ["interface", "Interface", "A−", "Familiar frames and layers"],
        ["matrix", "Features", "B", "More work to share libraries"],
        [
          "file-compatibility",
          "Median pixel match",
          designMatch("figcraft").match,
          "Against 21 saved previews",
        ],
        [
          "performance",
          "Music player import",
          Math.round(playerImport) + " ms",
          "Before drawing the canvas",
        ],
      ]
    : marks;
  return (
    <section aria-label={app + " at a glance"} className="min-w-0">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="m-0 text-xl font-medium tracking-tight">
          {app} at a glance
        </h2>
        <a
          href={
            evidenceUrl +
            (figma ? "#how-we-grade-figcraft" : "#how-we-grade-photocraft")
          }
          className="text-sm text-[var(--b-text-secondary)] underline underline-offset-4 hover:text-white"
        >
          {article.grading}
        </a>
      </div>
      <div className="grid grid-cols-2 gap-x-5 gap-y-4 md:grid-cols-3 lg:grid-cols-6">
        {[
          ...cards,
          [
            "reports",
            "User sentiment",
            community.score == null ? "—" : community.score + "/100",
            community.total + " forum reports",
          ] as const,
        ].map(([id, label, grade, note]) => (
          <a
            key={id}
            href={
              figma && id === "differences"
                ? "https://github.com/storytold/figcraft#readme"
                : "#" + id
            }
            className="group border-t border-[var(--b-border-default)] pt-3 hover:border-white"
          >
            <span className="flex items-center justify-between gap-1 text-sm">
              {label}
              <IconArrowDownRight
                size={15}
                aria-hidden
                className="text-[var(--b-text-secondary)] group-hover:text-white"
              />
            </span>
            <span
              className={
                "my-1.5 block text-3xl tracking-tight " +
                (grade === "A−" || grade === "Free"
                  ? "text-emerald-300"
                  : grade === "B" ||
                      id === "file-compatibility" ||
                      (id === "performance" && figma)
                    ? "text-sky-300"
                    : "text-amber-200")
              }
            >
              {grade}
            </span>
            <span className="block text-sm text-[var(--b-text-secondary)]">
              {note}
            </span>
          </a>
        ))}
      </div>
    </section>
  );
}

const useCases: Record<string, string> = {
  Miro: "Facilitated workshops",
  Excalidraw: "Sketching together",
  "Mermaid Live Editor": "Diagrams in code",
  "VS Code": "Extension-heavy projects",
  "VS Code (OSS)": "Working in a browser",
  Lapce: "Keyboard-first editing",
  CodeEdit: "Native Mac editing",
  Zed: "Pair programming",
};
export function GroupQuickReview({ group }: { group: FeatureGrid }) {
  return (
    <section aria-label={article.coverage}>
      <h2 className="m-0 text-xl font-medium tracking-tight">
        {article.coverage}
      </h2>
      <p className="mt-2 mb-4 text-sm text-[var(--b-text-secondary)]">
        {article.supported}{" "}
        <a
          className="underline underline-offset-4"
          href={evidenceUrl + "#reading-the-alternatives-scorecards"}
        >
          Methodology
        </a>
      </p>
      <div
        className={
          group.apps.length === 3
            ? "grid gap-4 sm:grid-cols-3"
            : "grid gap-4 sm:grid-cols-3 lg:grid-cols-5"
        }
      >
        {group.apps.map((name, i) => {
          const count = (v: string) =>
            group.rows.filter((row) => row.values[i] === v).length;
          const unknown = count("unknown");
          return (
            <a
              key={name}
              href="#matrix"
              className="group border-t border-[var(--b-border-default)] pt-3 hover:border-white"
            >
              <span className="flex items-center justify-between">
                {name}
                <IconArrowDownRight size={15} aria-hidden />
              </span>
              <span className="mt-1 block text-sm text-[var(--b-text-secondary)]">
                {useCases[name]}
              </span>
              <span className="mt-2 block text-2xl text-sky-300 tabular-nums">
                {count("verified")}/{group.rows.length}
                <span className="ms-2 text-sm text-[var(--b-text-secondary)]">
                  supported{unknown ? " · " + unknown + " unknown" : ""}
                </span>
              </span>
            </a>
          );
        })}
      </div>
    </section>
  );
}

// Editorial content for the English comparison edition.
const article = {
  grading: "How we graded it",
  coverage: "Feature coverage at a glance",
  supported: "We count features marked Supported in the table below.",
};
