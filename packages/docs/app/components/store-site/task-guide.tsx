// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import type { ReactNode } from "react";

import { GridInner, PageSection } from "../website-redesign/page-grid";
import { StoreActions } from "./store-open";

export function TaskGuide({ children }: { children: ReactNode }) {
  return (
    <div className="builder-brand-tokens font-[family-name:var(--b-font-sans)] text-[var(--b-text-primary)]">
      <PageSection gridLines="edges">
        <GridInner className="px-[var(--b-hero-px)] py-8 md:py-12">
          <article className="mx-auto w-full max-w-[1150px] leading-relaxed [&_p_a]:underline! [&_a]:underline-offset-4">
            {children}
          </article>
        </GridInner>
      </PageSection>
    </div>
  );
}
export function TaskHero({
  app,
  title,
  children,
}: {
  app: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <header className="grid gap-3 pb-6">
      <img
        decoding="async"
        loading="lazy"
        width={46}
        height={46}
        alt=""
        src={`/store-preview/icons/${app}.png`}
      />
      <h1 className="text-[clamp(2rem,3.25vw,2.75rem)] font-semibold leading-tight tracking-tight">
        {title}
      </h1>
      <p className="max-w-[78ch] text-lg">{children}</p>
    </header>
  );
}
export function TaskGet({ app }: { app: string }) {
  return (
    <div className="my-1 flex flex-wrap items-center gap-x-3 gap-y-2">
      <StoreActions type="app" id={app} guide />
      <span className="text-sm text-[var(--b-text-secondary)]">
        Free and open source
      </span>
    </div>
  );
}
export function TaskStep({
  title,
  src,
  poster,
  caption,
  children,
  width = 1280,
  height = 800,
}: {
  title: string;
  src: string;
  poster?: string;
  caption: ReactNode;
  children: ReactNode;
  width?: number;
  height?: number;
}) {
  return (
    <section className="grid items-start gap-5 border-t border-[var(--b-border-subtle)] py-7 md:grid-cols-2 md:gap-10 lg:gap-14 md:py-9">
      <div className="grid gap-4">
        <h2 className="text-2xl font-semibold leading-tight tracking-tight">
          {title}
        </h2>
        {children}
      </div>
      <figure
        className={width < height ? "mx-auto w-full max-w-[345px]" : "w-full"}
      >
        <video
          className="h-auto w-full rounded-lg border border-[var(--b-border-subtle)]"
          aria-label={title}
          controls
          playsInline
          muted
          preload="none"
          width={width}
          height={height}
          poster={poster ?? src + ".webp"}
          src={src + ".mp4"}
        />
        <figcaption className="mt-2 text-sm text-[var(--b-text-secondary)] [&_a]:underline!">
          {caption}
          {width < height && (
            <a
              className="ms-2"
              href={src + ".mp4"}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open full size
            </a>
          )}
        </figcaption>
      </figure>
    </section>
  );
}
