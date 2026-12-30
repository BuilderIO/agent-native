import { useT } from "@agent-native/core/client/i18n";
import {
  IconArrowRight,
  IconCheck,
  IconCopy,
  IconPlayerPause,
  IconPlayerPlay,
  IconRefresh,
} from "@tabler/icons-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import highlighted from "virtual:task-code";

import { attachVideo } from "../../../../mods/desktop/store/videoPlayback";
import { GridInner, PageSection } from "../website-redesign/page-grid";
import { FeaturedMod } from "./store-guide-mods";
import { Highlights } from "./store-highlights";
import { guideModSelection } from "./store-mod-order";
import { ModRows } from "./store-mod-rows";
import { useModCopy } from "./store-mods-copy";
import { modsForApp } from "./store-mods-data";
import { StoreActions } from "./store-open";
import { modsHub } from "./store-pages";
import { useStorePath } from "./store-site-flag";
import { snippets } from "./task-snippets";

export function TaskGuide({ children }: { children: ReactNode }) {
  return (
    <div className="builder-brand-tokens font-[family-name:var(--b-font-sans)] text-[var(--b-text-primary)]">
      <PageSection gridLines="edges" className="overflow-clip!">
        <GridInner className="px-[var(--b-hero-px)] py-8 md:py-12">
          <article className="mx-auto w-full max-w-[1150px] leading-relaxed [&_p_a]:underline! [&_a]:underline-offset-4">
            {children}
          </article>
        </GridInner>
      </PageSection>
    </div>
  );
}

const icons = {
  audacity: "icons/audacity.png",
  webui: "icons/open-webui.png",
  comfyui: "icons/comfyui.svg",
  opencode: "icons/opencode.png",
  vectorcraft: "icons/vectorcraft.png",
  ghostty: "icons/ghostty.png",
  claude: "brands/claude-code.png",
  terminal: "brands/terminal.png",
  obsidian: "brands/obsidian.png",
  "vs-code": "brands/vs-code.png",
  drawio: "icons/drawio.svg",
  mermaid: "icons/mermaid.svg",
  excalidraw: "icons/excalidraw.svg",
  pdfcraft: "icons/pdfcraft.png",
  photocraft: "icons/photocraft.png",
  drawdb: "icons/drawdb.png",
  lightcraft: "icons/lightcraft.png",
};
export function TaskHero({
  app,
  title,
  clip,
  children,
}: {
  app: keyof typeof icons;
  title: string;
  /** Shown beside the title on wide screens and below the introduction on phones. */
  clip?: ClipProps;
  children: ReactNode;
}) {
  const intro = (
    <div className={clip ? "grid min-w-0 gap-3" : "grid gap-3 pb-5"}>
      <img
        decoding="async"
        loading="lazy"
        width={46}
        height={46}
        alt=""
        src={"/store-preview/" + icons[app]}
      />
      <h1 className="max-w-[30ch] text-balance text-[clamp(1.875rem,3.25vw,2.75rem)] font-semibold leading-tight tracking-tight text-[var(--b-text-primary)]">
        {title}
      </h1>
      <div className="max-w-[78ch] space-y-3 text-lg [&_a:not([aria-haspopup])]:underline!">
        {children}
      </div>
    </div>
  );
  if (!clip) return <header>{intro}</header>;
  return (
    <header className="grid items-center gap-7 pb-8 md:grid-cols-2 md:gap-10 lg:gap-14">
      {intro}
      <TaskClip {...clip} />
    </header>
  );
}

type ReadingLink = [label: string, href: string];
export function FurtherReading({
  links,
}: {
  links: [ReadingLink, ReadingLink, ReadingLink?];
}) {
  const t = useT();
  const path = useStorePath();
  return (
    <section className="mt-8 grid gap-3 border-t border-[var(--b-border-subtle)] pt-6">
      <h2 className="text-2xl font-semibold tracking-tight text-[var(--b-text-primary)]">
        {t("store.howto.reading")}
      </h2>
      <ul className="grid gap-2">
        {links.map((item) => {
          if (!item) return null;
          const [label, href] = item;
          const external = href.startsWith("https://");
          return (
            <li key={href}>
              <a
                className="underline underline-offset-4"
                href={external ? href : path(href)}
                target={external ? "_blank" : undefined}
                rel={external ? "noopener noreferrer" : undefined}
              >
                {label}
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
export function PdfIntro({ text }: { text: string }) {
  const path = useStorePath();
  return (
    <TaskLinkedText
      text={text}
      label="PdfCraft"
      href={path("/apps/store/pdfcraft/")}
    />
  );
}
export function TaskLinkedText({
  text,
  label,
  href,
}: {
  text: string;
  label: string;
  href: string;
}) {
  const i = text.indexOf(label);
  if (i < 0) return <Instruction text={text} />;
  return (
    <p className="[&_strong]:font-semibold [&_strong]:[direction:ltr] [&_strong]:[unicode-bidi:isolate]">
      <Highlights text={text.slice(0, i)} />
      <a
        className="underline"
        href={href}
        target="_blank"
        rel="noopener noreferrer"
      >
        {label}
      </a>
      <Highlights text={text.slice(i + label.length)} />
    </p>
  );
}
export function Instruction({ text }: { text: string }) {
  return (
    <p className="[&_strong]:font-semibold [&_strong]:[direction:ltr] [&_strong]:[unicode-bidi:isolate]">
      <Highlights text={text} />
    </p>
  );
}
export function TaskGet({ app }: { app: string }) {
  const t = useT();
  return (
    <div className="my-1 flex flex-wrap items-center gap-x-3 gap-y-2">
      <StoreActions type="app" id={app} guide="task" />
      <span className="text-sm text-[var(--b-text-secondary)]">
        {t("store.howto.free")}
      </span>
    </div>
  );
}
type ClipProps = {
  title: string;
  src: string;
  poster?: string;
  caption: ReactNode;
  width?: number;
  height?: number;
};
type StillProps = {
  src: string;
  alt: string;
  width: number;
  height: number;
  caption?: ReactNode;
};
function TaskFrame({
  children,
  caption,
  portrait,
}: {
  children: ReactNode;
  caption?: ReactNode;
  portrait: boolean;
}) {
  return (
    <figure className={portrait ? "mx-auto w-full max-w-[345px]" : "w-full"}>
      {children}
      {caption && (
        <figcaption className="mt-2 flow-root text-sm text-[var(--b-text-secondary)] [&_a]:underline!">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}
const mediaClass =
  "block h-auto w-full rounded-lg border border-[var(--b-border-subtle)]";
export function TaskStill({ caption, src, alt, width, height }: StillProps) {
  return (
    <TaskFrame caption={caption} portrait={width < height}>
      <img
        loading="lazy"
        decoding="async"
        className={mediaClass}
        src={src}
        width={width}
        height={height}
        alt={alt}
      />
    </TaskFrame>
  );
}
export function TaskStep({
  children,
  badge,
  ...clip
}: (ClipProps | (StillProps & { title: string })) & {
  children: ReactNode;
  badge?: string;
}) {
  return (
    <section className="grid items-start gap-5 border-t border-[var(--b-border-subtle)] py-7 md:grid-cols-2 md:gap-10 lg:gap-14 md:py-9">
      <div className="grid min-w-0 gap-4">
        <h2 className="text-2xl font-semibold leading-tight tracking-tight">
          {clip.title}
          {badge && (
            <span className="ms-2 inline-block rounded-full bg-current/5 px-2 py-1 align-middle text-xs font-medium tracking-normal text-[var(--b-text-secondary)]">
              {badge}
            </span>
          )}
        </h2>
        {children}
      </div>
      {"alt" in clip ? <TaskStill {...clip} /> : <TaskClip {...clip} />}
    </section>
  );
}
export function TaskCustomization({
  app,
  id,
  mods,
  prompt,
  ...clip
}: (ClipProps | (StillProps & { title: string })) & {
  app: string;
  id: string;
  prompt: string;
  mods: readonly [string, string];
}) {
  const t = useT();
  const path = useStorePath();
  const copy = useModCopy();
  const { featured, rows } = guideModSelection(
    [id],
    modsForApp(id),
    undefined,
    mods,
  );
  const appDownload = (
    <StoreActions
      type="app"
      id={id}
      guide="task"
      agentNativeLabel={t("store.howto.customization.get", { app })}
      agentNativeDescription={t("store.howto.customization.description")}
    />
  );
  if (featured.length > 0) {
    return (
      <section className="grid min-w-0 gap-6 border-t border-[var(--b-border-subtle)] py-7 md:py-9">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="m-0 text-2xl font-semibold leading-tight tracking-tight">
            {clip.title}
            <span className="ms-2 inline-block rounded-full bg-current/5 px-2 py-1 align-middle text-xs font-medium tracking-normal text-[var(--b-text-secondary)]">
              {t("store.howto.optional")}
            </span>
          </h2>
          <Link
            to={path(modsHub.path, "?app=" + id)}
            className="inline-flex items-center gap-1.5 text-sm font-medium no-underline! underline-offset-4 hover:underline!"
          >
            {t("reviewMods.seeAllMods")}
            <IconArrowRight size={16} className="rtl:rotate-180" aria-hidden />
          </Link>
        </div>
        <div className="grid max-w-[78ch] gap-3">
          <TaskLinkedText
            label="Agent-Native"
            href={path("/")}
            text={t("store.howto.customization.agent", { app })}
          />
          <p className="m-0">
            {t("store.howto.customization.ask", { prompt })}
          </p>
        </div>
        <div data-mods="large" className="grid gap-x-8 gap-y-9 md:grid-cols-2">
          {featured.map((example) => (
            <FeaturedMod key={example.mod.id} example={example} />
          ))}
        </div>
        {rows.length > 0 && (
          <div
            className="min-w-0 border-t border-[var(--b-border-subtle)] pt-5"
            data-mods="rows"
          >
            <h3 className="m-0 mb-4 text-xl font-medium tracking-tight">
              {t("reviewMods.more")}
            </h3>
            <ModRows list={rows} scroll />
          </div>
        )}
        {appDownload}
      </section>
    );
  }
  const links = {
    community: [
      path("/apps/store/" + id + "/") + "#mods",
      t("store.howto.customization.community"),
    ],
    first: [path("/apps/mods/" + mods[0] + "/"), copy.name(mods[0])],
    second: [path("/apps/mods/" + mods[1] + "/"), copy.name(mods[1])],
  } as const;
  return (
    <TaskStep {...clip} badge={t("store.howto.optional")}>
      <TaskLinkedText
        label="Agent-Native"
        href={path("/")}
        text={t("store.howto.customization.agent", { app })}
      />
      <p>{t("store.howto.customization.ask", { prompt })}</p>
      <p>
        {t("store.howto.customization.mods")
          .split(/@(community|first|second)/)
          .map((part, i) => {
            if (i % 2 === 0) return part;
            const [href, label] = links[part as keyof typeof links];
            return (
              <a key={i} href={href} target="_blank" rel="noopener noreferrer">
                <bdi>{label}</bdi>
              </a>
            );
          })}
      </p>
      {appDownload}
    </TaskStep>
  );
}
export function TaskClip({
  title,
  src,
  poster,
  caption,
  width = 1280,
  height = 800,
}: ClipProps) {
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
  const Icon = paused ? IconPlayerPlay : IconPlayerPause;
  const t = useT();
  const action = paused ? t("store.howto.play") : t("store.howto.pause");
  const replay = t("store.howto.replay");
  const control =
    "inline-grid size-9 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-current/10 focus-visible:outline-2";
  return (
    <TaskFrame
      portrait={width < height}
      caption={
        <>
          {" "}
          <span className="float-end ms-2 flex items-center">
            <button
              type="button"
              className={control}
              ref={toggle}
              hidden
              aria-label={action + " " + title}
              title={action}
            >
              <Icon size={18} aria-hidden />
            </button>
            <button
              type="button"
              className={control}
              aria-label={replay + " " + title}
              title={replay}
              onClick={() => {
                const el = video.current;
                if (!el) return;
                el.currentTime = 0;
                if (el.paused) toggle.current?.click();
              }}
            >
              <IconRefresh size={18} aria-hidden />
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
              {t("store.howto.fullSize")}
            </a>
          )}
        </>
      }
    >
      {" "}
      <video
        className={mediaClass}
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
    </TaskFrame>
  );
}

export function TaskCode({
  name,
  label,
  framed = Boolean(label),
}: {
  name: keyof typeof highlighted;
  framed?: boolean;
  label?: string;
}) {
  const t = useT();
  const [status, setStatus] = useState("copy");
  const message =
    status === "copy"
      ? t("store.howto.copy")
      : status === "copied"
        ? t("store.howto.copied")
        : t("store.howto.select");
  // Only Shiki output from the checked-in examples enters this block.
  const code = (
    <div
      className={
        name === "reactSnippet"
          ? "task-code min-w-0 text-[13px]"
          : "task-code min-w-0 text-sm"
      }
      dangerouslySetInnerHTML={{ __html: highlighted[name] }}
    />
  );
  async function copy() {
    try {
      await navigator.clipboard.writeText(snippets[name].code);
      setStatus("copied");
    } catch {
      setStatus("select");
    }
    setTimeout(() => setStatus("copy"), 2000);
  }
  return (
    <div
      className={
        framed
          ? "group/code task-window min-w-0 rounded-xl border border-[var(--b-border-default)] bg-[var(--b-bg-raised)] px-4 pb-4 shadow-sm"
          : "group/code min-w-0"
      }
    >
      <div
        className={
          framed
            ? "relative flex h-9 items-center text-xs text-[var(--b-text-secondary)]"
            : "flex h-8 items-center"
        }
      >
        {framed && (
          <>
            <span aria-hidden className="flex gap-1.5">
              <span className="size-2.5 rounded-full bg-[#ff605c]" />
              <span className="size-2.5 rounded-full bg-[#ffbd44]" />
              <span className="size-2.5 rounded-full bg-[#00ca4e]" />
            </span>
            {label && (
              <span className="absolute inset-x-14 truncate text-center">
                {label}
              </span>
            )}
          </>
        )}
        <button
          type="button"
          className="ms-auto inline-grid size-8 cursor-pointer place-items-center rounded-md text-[var(--b-text-secondary)] hover:bg-current/10 hover:text-[var(--b-text-primary)] focus-visible:outline-2 [@media(hover:hover)_and_(pointer:fine)]:opacity-0 group-hover/code:opacity-100 focus-visible:opacity-100"
          aria-label={message}
          title={message}
          onClick={() => {
            void copy();
          }}
        >
          {status === "copied" ? (
            <IconCheck size={16} aria-hidden />
          ) : (
            <IconCopy size={16} aria-hidden />
          )}
          <span className="sr-only" role="status">
            {status === "copy" ? "" : message}
          </span>
        </button>
      </div>
      {code}
    </div>
  );
}
