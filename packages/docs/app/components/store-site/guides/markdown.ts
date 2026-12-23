import { reviewCopy } from "../store-review-data";
import type { FileResults, Inline, StoryStudy, Study, Verdict } from "./types";

const link = (text: string, href: string) => "[" + text + "](" + href + ")";
/** Puts a dot between two links in a row, so their names don't run together. */
export const separateLinks = (parts: Inline[]) =>
  parts.flatMap((part, i): Inline[] =>
    typeof part === "object" && typeof parts[i - 1] === "object"
      ? [" · ", part]
      : [part],
  );

export const inlineMarkdown = (parts: Inline[]) =>
  separateLinks(parts)
    .map((part) =>
      typeof part === "string" ? part : link(part.text, part.href),
    )
    .join("");

export function fileTableMarkdown({ columns, rows, caption }: FileResults) {
  const row = (cells: (string | number)[]) => "| " + cells.join(" | ") + " |";
  const table = [
    row(["App", ...columns]),
    row(["App", ...columns].map(() => "---")),
    ...rows.map(({ app, cells = [], note }) => {
      const shown = note ? [note] : cells;
      return row([app, ...columns.map((_, i) => shown.at(i) ?? "")]);
    }),
  ].join("\n");
  return caption ? table + "\n\n" + caption : table;
}

/** The good and bad points, on a review and on an alternatives page. */
export function pointsMarkdown({ good, bad }: Verdict, level: string) {
  const list = (label: string, points: string[]) =>
    points.length
      ? [level + " " + label, points.map((point) => "- " + point).join("\n")]
      : [];
  return [...list(reviewCopy.good, good), ...list(reviewCopy.bad, bad)];
}

export function studyMarkdown(study: Study | StoryStudy) {
  if (study.kind === "story")
    return [
      "## " + study.heading,
      ...study.blocks.flatMap((block) =>
        "text" in block
          ? [inlineMarkdown(block.text)]
          : block.images.map((image) =>
              link(
                [image.label, image.detail].filter(Boolean).join(" "),
                image.src,
              ),
            ),
      ),
      ...(study.credit ? [inlineMarkdown(study.credit)] : []),
    ].join("\n\n");
  return (
    study.kind === "edit"
      ? [
          "## " + study.heading,
          study.result,
          study.advice,
          link(study.original.action, study.original.download),
          ...study.images.map((image) => link(image.label, image.src)),
          link(study.evidence.label, study.evidence.href),
          ...(study.more
            ? [
                "### " + study.more.heading,
                study.more.body,
                link(study.more.label, study.more.href),
              ]
            : []),
        ]
      : [
          "## " + study.heading,
          ...(study.prompt ? ["> " + study.prompt] : []),
          study.body,
          ...(study.models ? [study.models] : []),
          ...study.images.map((image) =>
            link(image.label + " detail", image.src),
          ),
          inlineMarkdown(study.credit),
        ]
  ).join("\n\n");
}
