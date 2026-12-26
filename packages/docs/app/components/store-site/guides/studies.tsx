import { useT } from "@agent-native/core/client/i18n";
import { Fragment } from "react";

import { Highlights } from "../store-highlights";
import { ImageRow } from "../store-image-row";
import { ClipCredit, creditText } from "../store-picture-credit";
import { StoreVideo } from "../store-video";
import { separateLinks } from "./markdown";
import type {
  EditStudy,
  ImageStudy,
  Inline,
  StoryStudy,
  Study,
  StudyClip,
} from "./types";

const heading = "m-0 text-xl font-medium tracking-tight leading-snug";
// Text stays first in DOM for mobile flow and screen readers; desktop can flip
// successive illustrated stories so media alternates sides cleanly.
const beside =
  "grid min-w-0 scroll-mt-32 gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start lg:gap-x-12";
const besideFlipped =
  "grid min-w-0 scroll-mt-32 gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-start lg:gap-x-12";
const column = "grid min-w-0 content-start gap-3.5";
const textColumn = (flip: boolean) =>
  column +
  (flip ? " lg:col-start-2 lg:row-start-1" : " lg:col-start-1 lg:row-start-1");
const mediaColumn = (flip: boolean) =>
  "grid min-w-0 content-start gap-4 " +
  (flip ? "lg:col-start-1 lg:row-start-1" : "lg:col-start-2 lg:row-start-1");
const paragraph =
  "m-0 max-w-[68ch] leading-relaxed text-[var(--b-text-secondary)]";
const studyDivider = "border-t border-[var(--b-border-subtle)] pt-8 md:pt-10";

export function InlineText({ parts }: { parts: Inline[] }) {
  return separateLinks(parts).map((part, i) => (
    <Fragment key={i}>
      {typeof part === "string" ? (
        <Highlights text={part} />
      ) : (
        <a href={part.href}>{part.text}</a>
      )}
    </Fragment>
  ));
}

function isTextOnlyStory(study: Study | StoryStudy): study is StoryStudy {
  return (
    study.kind === "story" &&
    !study.clip &&
    !study.blocks.some((block) => "images" in block)
  );
}

function groupStudies(studies: (Study | StoryStudy)[]) {
  const groups: (
    | { kind: "single"; study: Study | StoryStudy }
    | { kind: "text-pair"; studies: StoryStudy[] }
  )[] = [];
  for (const study of studies) {
    const last = groups.at(-1);
    if (isTextOnlyStory(study)) {
      if (last?.kind === "text-pair") last.studies.push(study);
      else groups.push({ kind: "text-pair", studies: [study] });
    } else {
      groups.push({ kind: "single", study });
    }
  }
  return groups;
}

/** Each story answers one question a reader has before switching. */
export function GuideStudies({ studies }: { studies: (Study | StoryStudy)[] }) {
  const t = useT();
  if (!studies.length) return null;
  const groups = groupStudies(studies);
  let illustratedIndex = 0;
  return (
    <section
      id="workflows"
      className="grid min-w-0 scroll-mt-32 gap-8 border-t border-[var(--b-border-subtle)] pt-10 md:gap-10 md:pt-12"
    >
      <h2 className="m-0 text-2xl font-medium tracking-tight">
        {t("section.workflows")}
      </h2>
      {groups.map((group, index) => {
        const divider = index > 0 ? studyDivider : "";
        if (group.kind === "text-pair") {
          if (group.studies.length === 1) {
            const solo = group.studies.at(0);
            if (!solo) throw new Error("Missing text study");
            return (
              <div key={solo.id} className={divider}>
                <StorySection study={solo} soloText />
              </div>
            );
          }
          return (
            <div
              key={group.studies.map((s) => s.id).join("-")}
              className={
                "grid min-w-0 gap-8 lg:grid-cols-2 lg:gap-x-12 lg:gap-y-10 " +
                divider
              }
            >
              {group.studies.map((study) => (
                <StorySection key={study.id} study={study} />
              ))}
            </div>
          );
        }
        const { study } = group;
        const flip = illustratedIndex++ % 2 === 1;
        return (
          <div key={study.id} className={divider}>
            {study.kind === "edit" ? (
              <EditSection study={study} flip={flip} />
            ) : study.kind === "story" ? (
              <StorySection study={study} flip={flip} />
            ) : (
              <ImageSection study={study} flip={flip} />
            )}
          </div>
        );
      })}
    </section>
  );
}

export function ClipFigure({ clip }: { clip: StudyClip }) {
  return (
    <figure className="m-0 grid w-full min-w-0 gap-2">
      <div className="rounded-lg">
        <StoreVideo clip={clip} poster={clip.poster} alt={clip.alt} />
      </div>
      <figcaption className="leading-relaxed text-[var(--b-text-secondary)] empty:hidden">
        {clip.caption}
        <ClipCredit src={clip.src} className="mt-1" />
      </figcaption>
    </figure>
  );
}

export function paragraphs(parts: Inline[]): Inline[][] {
  const all: Inline[][] = [];
  let current: Inline[] = [];
  for (const part of parts) {
    if (typeof part !== "string") {
      current.push(part);
      continue;
    }
    part.split("\n\n").forEach((segment, i) => {
      if (i > 0) {
        all.push(current);
        current = [];
      }
      if (segment) current.push(segment);
    });
  }
  all.push(current);
  return all.filter((part) => part.length);
}

type Pictures = Extract<StoryStudy["blocks"][number], { images: unknown }>;
function turns(blocks: StoryStudy["blocks"]) {
  const rows: { text: Inline[][]; pictures: Pictures[] }[] = [];
  for (const block of blocks) {
    const last = rows.at(-1);
    if ("images" in block) {
      if (last) last.pictures.push(block);
      else rows.push({ text: [], pictures: [block] });
    } else if (last && !last.pictures.length) last.text.push(block.text);
    else rows.push({ text: [block.text], pictures: [] });
  }
  if (rows.length > 1) {
    const tail = rows.at(-1);
    const prev = rows.at(-2);
    if (
      tail &&
      prev &&
      tail.pictures.length === 0 &&
      prev.pictures.length > 0
    ) {
      prev.text.push(...tail.text);
      rows.pop();
    }
  }
  return rows;
}

function StorySection({
  study,
  soloText = false,
  flip = false,
}: {
  study: StoryStudy;
  soloText?: boolean;
  flip?: boolean;
}) {
  const rows = turns(study.blocks);
  const credit = study.credit && (
    <p className={"m-0 " + creditText}>
      <InlineText parts={study.credit} />
    </p>
  );
  if (soloText && rows.length === 1 && !study.clip) {
    const only = rows.at(0);
    if (!only) throw new Error("Missing study row");
    return (
      <section id={study.id} className={beside}>
        <h3 className={heading}>{study.heading}</h3>
        <div className={column}>
          {only.text.flatMap(paragraphs).map((parts, at) => (
            <p
              key={at}
              className={
                paragraph + " [&_a]:underline! [&_a]:underline-offset-4"
              }
            >
              <InlineText parts={parts} />
            </p>
          ))}
          {credit}
        </div>
      </section>
    );
  }
  return (
    <section id={study.id} className="grid min-w-0 scroll-mt-32 gap-8">
      {rows.map(({ text, pictures }, i) => {
        const last = i === rows.length - 1;
        const clip = last ? study.clip : undefined;
        const pictured = pictures.length > 0 || Boolean(clip);
        return (
          <div
            key={i}
            className={pictured ? (flip ? besideFlipped : beside) : column}
          >
            <div className={pictured ? textColumn(flip) : column}>
              {i === 0 && <h3 className={heading}>{study.heading}</h3>}
              {text.flatMap(paragraphs).map((parts, at) => (
                <p
                  key={at}
                  className={
                    paragraph + " [&_a]:underline! [&_a]:underline-offset-4"
                  }
                >
                  <InlineText parts={parts} />
                </p>
              ))}
            </div>
            {pictured && (
              <div className={mediaColumn(flip)}>
                {pictures.map(({ images, wide }, at) => (
                  <ImageRow key={at} beside images={images} wide={wide} />
                ))}
                {last && credit}
                {clip && <ClipFigure clip={clip} />}
              </div>
            )}
            {last && !pictured && credit}
          </div>
        );
      })}
    </section>
  );
}

function EditSection({
  study,
  flip = false,
}: {
  study: EditStudy;
  flip?: boolean;
}) {
  const { original, more } = study;
  return (
    <section id={study.id} className={flip ? besideFlipped : beside}>
      <div className={textColumn(flip)}>
        <h3 className={heading}>{study.heading}</h3>
        <p className={paragraph}>
          <Highlights text={study.result} />
        </p>
        <p className={paragraph}>{study.advice}</p>
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium [&_a]:underline! [&_a]:underline-offset-4">
          <a download href={original.download}>
            {original.action}
          </a>
          <a href={study.evidence.href}>{study.evidence.label}</a>
        </div>
        {more && (
          <div className="mt-2 grid max-w-[68ch] gap-2">
            <h4 className="m-0 text-lg font-medium">{more.heading}</h4>
            <p className="m-0 leading-relaxed text-[var(--b-text-secondary)]">
              {more.body}
            </p>
            <a
              className="text-sm underline! underline-offset-4"
              href={more.href}
            >
              {more.label}
            </a>
          </div>
        )}
      </div>
      <div className={mediaColumn(flip)}>
        <ImageRow
          beside
          wide
          images={[
            { label: "Original", src: original.src, alt: original.alt },
            ...study.images,
          ]}
        />
      </div>
    </section>
  );
}

function ImageSection({
  study,
  flip = false,
}: {
  study: ImageStudy;
  flip?: boolean;
}) {
  return (
    <section id={study.id} className={flip ? besideFlipped : beside}>
      <div className={textColumn(flip)}>
        <h3 className={heading}>{study.heading}</h3>
        {study.prompt && (
          <blockquote className="m-0 max-w-[68ch] border-l-2 border-[var(--b-border-subtle)] pl-4 leading-relaxed">
            {study.prompt}
          </blockquote>
        )}
        {study.body.split("\n\n").map((part) => (
          <p key={part} className={paragraph}>
            <Highlights text={part} />
          </p>
        ))}
        {study.models && <p className={paragraph}>{study.models}</p>}
      </div>
      <div className={mediaColumn(flip)}>
        {study.images.length > 0 && (
          <ImageRow beside images={study.images} pairs={study.pairs} />
        )}
        {study.credit && (
          <p className={"m-0 " + creditText}>
            <InlineText parts={study.credit} />
          </p>
        )}
        {study.clip && <ClipFigure clip={study.clip} />}
      </div>
    </section>
  );
}
