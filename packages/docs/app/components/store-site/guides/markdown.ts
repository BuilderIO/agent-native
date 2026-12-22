import type { FileResults, Inline, StoryStudy, Study } from "./types";

const link = (text: string, href: string) => "[" + text + "](" + href + ")";
export const inlineMarkdown = (parts: Inline[]) =>
  parts
    .map((part) =>
      typeof part === "string" ? part : link(part.text, part.href),
    )
    .join("");

export function fileTableMarkdown({ columns, rows, caption }: FileResults) {
  const row = (cells: (string | number)[]) => "| " + cells.join(" | ") + " |";
  const table = [
    row(["App", ...columns]),
    row(["App", ...columns].map(() => "---")),
    ...rows.map(({ app, cells = [], note }) =>
      row([
        app,
        ...columns.map((_, i) => (i ? cells[i] : (note ?? cells[i])) ?? ""),
      ]),
    ),
  ].join("\n");
  return caption ? table + "\n\n" + caption : table;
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
