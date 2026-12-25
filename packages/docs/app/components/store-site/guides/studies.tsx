import { Fragment } from "react";

import { Highlights } from "../store-highlights";
import { ImageRow } from "../store-image-row";
import { ClipCredit } from "../store-picture-credit";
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

const heading = "m-0 text-2xl font-medium tracking-tight";
const paragraph =
  "m-0 max-w-[72ch] leading-relaxed text-[var(--b-text-secondary)]";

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

export function GuideStudies({ studies }: { studies: (Study | StoryStudy)[] }) {
  return studies.map((study) =>
    study.kind === "edit" ? (
      <EditSection key={study.id} study={study} />
    ) : study.kind === "story" ? (
      <StorySection key={study.id} study={study} />
    ) : (
      <ImageSection key={study.id} study={study} />
    ),
  );
}

export function ClipFigure({ clip }: { clip: StudyClip }) {
  return (
    <figure className="m-0 mt-2 grid w-full max-w-3xl min-w-0 gap-2">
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

function StorySection({ study }: { study: StoryStudy }) {
  return (
    <section
      id={study.id}
      className="grid min-w-0 scroll-mt-32 gap-4 border-t border-[var(--b-border-subtle)] pt-8"
    >
      <h2 className={heading}>{study.heading}</h2>
      {study.blocks.map((block, i) =>
        "text" in block ? (
          <p
            key={i}
            className="m-0 max-w-[72ch] leading-relaxed text-[var(--b-text-secondary)] [&_a]:underline! [&_a]:underline-offset-4"
          >
            <InlineText parts={block.text} />
          </p>
        ) : (
          <ImageRow key={i} images={block.images} wide={block.wide} />
        ),
      )}
      {study.credit && (
        <p className="m-0 text-xs leading-relaxed text-[var(--b-text-secondary)] [&_a]:underline! [&_a]:underline-offset-4">
          <InlineText parts={study.credit} />
        </p>
      )}
      {study.clip && <ClipFigure clip={study.clip} />}
    </section>
  );
}

function EditSection({ study }: { study: EditStudy }) {
  const { original, more } = study;
  return (
    <section
      id={study.id}
      className="grid scroll-mt-32 gap-4 border-t border-[var(--b-border-subtle)] pt-8"
    >
      <h2 className={heading}>{study.heading}</h2>
      <p className={paragraph}>
        <Highlights text={study.result} />
      </p>
      <ImageRow
        wide
        images={[
          { label: "Original", src: original.src, alt: original.alt }, // i18n-ignore
          ...study.images,
        ]}
      />
      <p className={paragraph}>{study.advice}</p>
      <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium [&_a]:underline! [&_a]:underline-offset-4">
        <a download href={original.download}>
          {original.action}
        </a>
        <a href={study.evidence.href}>{study.evidence.label}</a>
      </div>
      {more && (
        <div className="mt-2 grid max-w-[72ch] gap-2">
          <h3 className="m-0 text-lg font-medium">{more.heading}</h3>
          <p className="m-0 leading-relaxed text-[var(--b-text-secondary)]">
            {more.body}
          </p>
          <a className="text-sm underline! underline-offset-4" href={more.href}>
            {more.label}
          </a>
        </div>
      )}
    </section>
  );
}

function ImageSection({ study }: { study: ImageStudy }) {
  return (
    <section
      id={study.id}
      className="grid gap-4 border-t border-[var(--b-border-subtle)] pt-8"
    >
      <h2 className={heading}>{study.heading}</h2>
      {study.prompt && (
        <blockquote className="m-0 max-w-[72ch] border-l-2 border-[var(--b-border-subtle)] pl-4 leading-relaxed">
          {study.prompt}
        </blockquote>
      )}
      <p className={paragraph}>
        <Highlights text={study.body} />
      </p>
      {study.models && <p className={paragraph}>{study.models}</p>}
      {study.images.length > 0 && (
        <ImageRow images={study.images} pairs={study.pairs} />
      )}
      <p className="m-0 text-sm leading-relaxed text-[var(--b-text-secondary)] [&_a]:underline! [&_a]:underline-offset-4">
        <InlineText parts={study.credit} />
      </p>
      {study.clip && <ClipFigure clip={study.clip} />}
    </section>
  );
}
