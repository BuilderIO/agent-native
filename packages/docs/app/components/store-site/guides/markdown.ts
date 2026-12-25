import { storeApps } from "../store-content";
import { storeDestination } from "../store-destination";
import { reviewCopy } from "../store-review-data";
import { pictureCredit } from "./picture-credits";
import type { Switching } from "./switching";
import type {
  Credit,
  FileResults,
  Inline,
  StoryStudy,
  Study,
  StudyClip,
  Verdict,
} from "./types";

const link = (text: string, href: string) => "[" + text + "](" + href + ")";
/** A free app gets a Store link. A paid price links to its publisher. */
export function priceMarkdown(
  name: string,
  price: { label: string; url: string; note: string },
  origin: string,
) {
  if (price.label !== "Free")
    return link(name + " · " + price.label, price.url) + " " + price.note;
  const app = storeApps.find(
    (item) => item.name === name || item.name === name + " Browser",
  );
  const target = app && storeDestination({ type: "app", id: app.id });
  return (
    name +
    " · Free. " +
    price.note +
    (target
      ? " " + link("Get " + name, origin + "/download" + target.hash)
      : "")
  );
}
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

export function fileTableMarkdown({
  rowLabel = "App",
  takeaway,
  columns,
  rows,
  caption,
}: FileResults) {
  const row = (cells: (string | number)[]) => "| " + cells.join(" | ") + " |";
  const table = [
    row([rowLabel, ...columns]),
    row([rowLabel, ...columns].map(() => "---")),
    ...rows.map(({ app, cells = [], note }) => {
      const shown = note ? [note] : cells;
      return row([
        app,
        ...columns.map((_, i) => {
          const cell = shown.at(i) ?? "";
          return typeof cell === "object" ? cell.text : cell;
        }),
      ]);
    }),
  ].join("\n");
  return [takeaway, table, caption].filter(Boolean).join("\n\n");
}

/** The Compatibility answer for people who switch. */
export const switchingMarkdown = ({
  heading,
  table,
  rest,
  notes,
}: Switching) => [
  "## " + heading,
  fileTableMarkdown(table),
  ...(rest ? [fileTableMarkdown(rest)] : []),
  ...notes.map(inlineMarkdown),
];

/** The good and bad points, on a review and on an alternatives page. */
export function pointsMarkdown({ good, bad }: Verdict, level: string) {
  const list = (label: string, points: string[]) =>
    points.length
      ? [level + " " + label, points.map((point) => "- " + point).join("\n")]
      : [];
  return [...list(reviewCopy.good, good), ...list(reviewCopy.bad, bad)];
}

export const creditText = (src: string) => {
  const credit = pictureCredit(src);
  if (!credit) return "";
  const sources = [credit, ...(credit.more ?? [])].map(
    ({ prefix, maker, href, suffix = "" }) =>
      prefix + (href ? link(maker, href) : maker) + suffix,
  );
  return " · " + sources.join("");
};

/** A picture’s link, with its caption when it has one. */
export const captioned = (picture: string, caption?: string) =>
  caption ? picture + " · " + caption : picture;

/** The longer credit of a picture already links to its maker. */
export const creditsLink = (credits: Inline[] | undefined, href?: string) =>
  credits?.some((part) => typeof part !== "string" && part.href === href);

export function galleryMarkdown(
  pictures: (
    | {
        src: string;
        alt: string;
        caption?: string | undefined;
        credit?: Credit;
        credits?: Inline[];
        clip?: StudyClip;
      }
    | undefined
  )[],
) {
  // A gallery slide can add a photographer and a license to the opening shot.
  const entries = new Map<string, string>();
  for (const picture of pictures) {
    if (!picture) continue;
    const { src, alt, caption, credit, credits, clip } = picture;
    if (clip) {
      entries.set(src, clipMarkdown(clip));
      continue;
    }
    const maker = pictureCredit(src);
    if (!maker && !credit && !credits) continue;
    let line = captioned(link(alt, src), caption);
    if (credit) {
      line +=
        " · " + (credit.href ? link(credit.text, credit.href) : credit.text);
      if (credit.license) line += " · " + credit.license;
    }
    if (credits?.length) line += " · " + inlineMarkdown(credits);
    if (credit?.href !== maker?.href && !creditsLink(credits, maker?.href))
      line += creditText(src);
    entries.set(src, line);
  }
  return Array.from(entries.values());
}

export const clipMarkdown = ({ alt, caption, src }: StudyClip) =>
  captioned(link(alt, src), caption) + creditText(src.split("?")[0] ?? src);

/** The studies, under the heading the page gives them. */
export const studiesMarkdown = (studies: (Study | StoryStudy)[]) =>
  studies.length
    ? ["## What’s it like to use?", ...studies.map(studyMarkdown)]
    : [];

export function studyMarkdown(study: Study | StoryStudy) {
  if (study.kind === "story")
    return [
      "### " + study.heading,
      ...study.blocks.flatMap((block) =>
        "text" in block
          ? [inlineMarkdown(block.text)]
          : block.images.map(
              (image) =>
                link(
                  [image.label, image.detail].filter(Boolean).join(" "),
                  image.src,
                ) + creditText(image.src),
            ),
      ),
      ...(study.credit ? [inlineMarkdown(study.credit)] : []),
      ...(study.clip ? [clipMarkdown(study.clip)] : []),
    ].join("\n\n");
  return (
    study.kind === "edit"
      ? [
          "### " + study.heading,
          study.result,
          study.advice,
          link(study.original.action, study.original.download),
          ...study.images.map(
            (image) => link(image.label, image.src) + creditText(image.src),
          ),
          link(study.evidence.label, study.evidence.href),
          ...(study.more
            ? [
                "#### " + study.more.heading,
                study.more.body,
                link(study.more.label, study.more.href),
              ]
            : []),
        ]
      : [
          "### " + study.heading,
          ...(study.prompt ? ["> " + study.prompt] : []),
          study.body,
          ...(study.models ? [study.models] : []),
          ...study.images.map(
            (image) =>
              link(image.label + " detail", image.src) + creditText(image.src),
          ),
          inlineMarkdown(study.credit),
          ...(study.clip ? [clipMarkdown(study.clip)] : []),
        ]
  ).join("\n\n");
}
