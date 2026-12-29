import {
  IconPlayerPauseFilled,
  IconPlayerPlayFilled,
  IconRefresh,
} from "@tabler/icons-react";
// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { type ReactNode, useEffect, useRef, useState } from "react";
import highlighted from "virtual:task-code";

import { attachVideo } from "../../../../mods/desktop/store/videoPlayback";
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
  app?: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <header className="grid gap-3 pb-6">
      {app && (
        <img
          decoding="async"
          loading="lazy"
          width={46}
          height={46}
          alt=""
          src={`/store-preview/icons/${app}.png`}
        />
      )}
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
      <StoreActions type="app" id={app} guide="task" />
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
  const video = useRef<HTMLVideoElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const [paused, setPaused] = useState(true);
  useEffect(() => {
    if (!video.current || !toggle.current) return;
    return attachVideo(
      video.current,
      src + ".mp4",
      toggle.current,
      setPaused,
      true,
    );
  }, [src]);
  const Icon = paused ? IconPlayerPlayFilled : IconPlayerPauseFilled;
  const action = paused ? "Play" : "Pause";
  const control =
    "inline-grid size-9 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-black/10 focus-visible:outline-2";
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
          ref={video}
          loop
          suppressHydrationWarning
          playsInline
          muted
          preload="none"
          width={width}
          height={height}
          poster={poster ?? src + ".webp"}
        />
        <figcaption className="mt-2 flow-root text-sm text-[var(--b-text-secondary)] [&_a]:underline!">
          <span className="float-end ms-2 flex items-center">
            <button
              type="button"
              className={control}
              ref={toggle}
              hidden
              aria-label={action + " " + title}
              title={action}
            >
              <Icon size={17} aria-hidden />
            </button>
            <button
              type="button"
              className={control}
              aria-label={"Replay " + title}
              title="Replay"
              onClick={() => {
                const el = video.current;
                if (!el) return;
                el.currentTime = 0;
                if (el.paused) toggle.current?.click();
              }}
            >
              <IconRefresh size={17} aria-hidden />
            </button>
          </span>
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

export function TaskCode({ name }: { name: keyof typeof highlighted }) {
  // Only Shiki output from the checked-in examples enters this block.
  return (
    <div
      className="task-code min-w-0 text-sm"
      dangerouslySetInnerHTML={{ __html: highlighted[name] }}
    />
  );
}
