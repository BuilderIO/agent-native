import { Fragment } from "react";

import { StoreScreenshot } from "../store-tiles";
import type { EditStudy, ImageStudy, Inline, Study } from "./types";

const heading = "m-0 text-2xl font-medium tracking-tight";

function InlineText({ parts }: { parts: Inline[] }) {
  return parts.map((part, i) => (
    <Fragment key={i}>
      {typeof part === "string" ? part : <a href={part.href}>{part.text}</a>}
    </Fragment>
  ));
}

export function GuideStudies({ studies }: { studies: Study[] }) {
  return studies.map((study) =>
    study.kind === "edit" ? (
      <EditSection key={study.id} study={study} />
    ) : (
      <ImageSection key={study.id} study={study} />
    ),
  );
}

function EditSection({ study }: { study: EditStudy }) {
  const { original, more } = study;
  return (
    <section
      id={study.id}
      className="grid scroll-mt-32 gap-5 border-t border-[var(--b-border-subtle)] pt-8"
    >
      <h2 className={heading}>{study.heading}</h2>
      <div className="grid items-center gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:gap-9">
        <a
          href={original.src}
          className="mx-auto w-full max-w-[19rem] md:max-w-none"
        >
          <StoreScreenshot
            hero={false}
            src={original.src}
            alt={original.alt}
            width={1100}
            height={1260}
            className="block w-full rounded-lg"
          />
        </a>
        <div className="grid min-w-0 gap-5 text-base leading-relaxed text-[var(--b-text-secondary)]">
          <p className="m-0 max-w-[70ch]">{study.result}</p>
          <div
            className={
              study.images.length === 3
                ? "grid grid-cols-3 gap-2 sm:gap-4"
                : "grid grid-cols-2 gap-3 sm:gap-5"
            }
          >
            {study.images.map(({ src, label, alt }) => (
              <figure key={label} className="m-0 grid min-w-0 gap-2">
                <figcaption className="self-end text-xs font-medium text-[var(--b-text-primary)] sm:text-sm">
                  {label}
                </figcaption>
                <a href={src} className="overflow-hidden rounded-lg">
                  <StoreScreenshot
                    hero={false}
                    src={src}
                    alt={alt}
                    width={480}
                    height={268}
                    className="block w-full"
                  />
                </a>
              </figure>
            ))}
          </div>
          <p className="m-0 max-w-[70ch]">{study.advice}</p>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium text-[var(--b-text-primary)] [&_a]:underline! [&_a]:underline-offset-4">
            <a download href={original.download}>
              {original.action}
            </a>
            <a href={study.evidence.href}>{study.evidence.label}</a>
          </div>
        </div>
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
  const body =
    "m-0 max-w-[72ch] leading-relaxed text-[var(--b-text-secondary)]";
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
      <p className={body}>{study.body}</p>
      {study.models && <p className={body}>{study.models}</p>}
      <div
        className={
          study.images.length === 3
            ? "grid grid-cols-3 gap-2 sm:gap-5"
            : "grid grid-cols-2 gap-3 sm:gap-5"
        }
      >
        {study.images.map(({ label, src, alt }) => (
          <figure className="m-0 grid min-w-0 gap-2" key={src}>
            <figcaption className="text-sm font-medium">{label}</figcaption>
            <a href={src}>
              <StoreScreenshot
                hero={false}
                width={560}
                height={560}
                src={src}
                alt={alt}
                className="block w-full rounded-lg"
              />
            </a>
          </figure>
        ))}
      </div>
      <p className="m-0 text-sm leading-relaxed text-[var(--b-text-secondary)] [&_a]:underline! [&_a]:underline-offset-4">
        <InlineText parts={study.credit} />
      </p>
    </section>
  );
}
