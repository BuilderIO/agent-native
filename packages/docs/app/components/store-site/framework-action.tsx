import { trackEvent } from "@agent-native/core/client/analytics";
import { useT } from "@agent-native/core/client/i18n";
import {
  IconApi,
  IconAppWindow,
  IconArrowsExchange,
  IconMessage,
  IconPlugConnected,
  IconTerminal2,
} from "@tabler/icons-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import type { FrameworkSample } from "./framework-samples";
import colored from "./framework-samples.generated.json";
import { prefersReducedMotion } from "./store-section-nav";

const surfaces = {
  ui: IconAppWindow,
  chat: IconMessage,
  http: IconApi,
  mcp: IconPlugConnected,
  a2a: IconArrowsExchange,
  cli: IconTerminal2,
} as const;
type Surface = keyof typeof surfaces;

export function Code({
  sample,
  label,
  className = "",
}: {
  sample: FrameworkSample;
  label?: string;
  className?: string;
}) {
  const wraps = sample !== "action" && sample !== "ui" && sample !== "a2a";
  return (
    <figure
      className={`m-0 min-w-0 overflow-hidden rounded-xl border border-solid border-[var(--b-border-default)] bg-[var(--code-bg)] ${className}`}
    >
      {label && (
        <figcaption className="border-b border-solid border-[var(--b-border-default)] px-4 py-2.5 text-[13px] text-[var(--b-text-secondary)]">
          {label}
        </figcaption>
      )}
      <div
        dir="ltr"
        className={`text-start font-[family-name:var(--b-font-mono)] text-[13px] leading-6 [&_.shiki]:m-0 [&_.shiki]:rounded-none ${wraps ? "[&_code]:whitespace-pre-wrap [&_code]:[overflow-wrap:anywhere]" : ""}`}
        dangerouslySetInnerHTML={{ __html: colored[sample] }}
      />
    </figure>
  );
}

export function ThemedShot({
  name,
  width,
  height,
  sizes,
  alt,
  small = false,
}: {
  name: string;
  width: number;
  height: number;
  sizes: string;
  alt: string;
  small?: boolean;
}) {
  return (
    <div className="relative overflow-hidden rounded-xl border border-solid border-[var(--b-border-default)]">
      {(["dark", "light"] as const).map((theme) => {
        const src = `/store-preview/framework/${name}-${theme}.webp`;
        return (
          <img
            key={theme}
            src={src}
            srcSet={
              small
                ? `${src.replace(".webp", "-960.webp")} 960w, ${src} ${width}w`
                : undefined
            }
            sizes={sizes}
            width={width}
            height={height}
            alt={alt}
            loading="lazy"
            decoding="async"
            className={`theme-img-${theme} block h-auto w-full ${theme === "light" ? "absolute inset-0" : ""}`}
          />
        );
      })}
    </div>
  );
}

function SurfaceButton({
  id,
  side,
  selected,
  onSelect,
}: {
  id: Surface;
  side: "left" | "right";
  selected: boolean;
  onSelect: () => void;
}) {
  const t = useT();
  const Icon = surfaces[id];
  const line = selected
    ? "border-solid border-[var(--b-text-primary)]"
    : "border-dashed border-[var(--b-text-secondary)] opacity-60";
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-controls="framework-surface"
      onClick={onSelect}
      className={`group flex cursor-pointer items-center gap-3 border-0 bg-transparent p-0 font-[family-name:var(--b-font-mono)] text-[var(--b-text-primary)] max-lg:flex-col max-lg:gap-2 max-lg:text-[13px] lg:text-lg ${side === "left" ? "lg:flex-row" : "lg:flex-row-reverse"}`}
    >
      <span
        className={`whitespace-nowrap max-lg:order-1 lg:flex-1 ${side === "left" ? "lg:text-end" : "lg:text-start"} ${selected ? "" : "text-[var(--b-text-secondary)] group-hover:text-[var(--b-text-primary)]"}`}
      >
        {t(`frameworkPage.surfaces.${id}`)}
      </span>
      <span
        className={`grid size-14 shrink-0 place-items-center rounded-xl border border-solid transition-colors ${selected ? "border-[var(--b-text-primary)] bg-[var(--b-text-primary)] text-[var(--b-bg-page)]" : "border-[var(--b-border-default)] bg-[var(--b-bg-raised)] group-hover:border-[var(--b-text-secondary)]"}`}
      >
        <Icon size={24} stroke={1.75} aria-hidden />
      </span>
      <span
        aria-hidden
        className={`w-10 border-0 border-t max-lg:hidden xl:w-16 ${line}`}
      />
    </button>
  );
}

export function ActionDiagram() {
  const t = useT();
  const [current, setCurrent] = useState<Surface>("chat");
  const [picked, setPicked] = useState(0);
  const result = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (picked)
      result.current?.scrollIntoView({
        block: "nearest",
        behavior: prefersReducedMotion() ? "auto" : "smooth",
      });
  }, [picked]);
  const side = (name: "left" | "right", ids: Surface[]) => (
    <div className="contents lg:flex lg:flex-col lg:justify-around">
      {ids.map((id) => (
        <SurfaceButton
          key={id}
          id={id}
          side={name}
          selected={current === id}
          onSelect={() => {
            setCurrent(id);
            setPicked((count) => count + 1);
            trackEvent("select_framework_surface", { surface: id });
          }}
        />
      ))}
    </div>
  );
  const results: Record<Surface, ReactNode> = {
    ui: (
      <div className="grid gap-4">
        <Code sample="ui" />
        <ThemedShot
          name="table"
          width={1432}
          height={430}
          sizes="(min-width: 1024px) 760px, 90vw"
          alt={t("frameworkPage.tableAlt")}
        />
      </div>
    ),
    chat: (
      <>
        <div className="max-sm:hidden">
          <ThemedShot
            small
            name="chat"
            width={2320}
            height={1320}
            sizes="(min-width: 1024px) 800px, 90vw"
            alt={t("frameworkPage.chatAlt")}
          />
        </div>
        <div className="sm:hidden">
          <ThemedShot
            name="chat-close"
            width={764}
            height={780}
            sizes="90vw"
            alt={t("frameworkPage.chatAlt")}
          />
        </div>
      </>
    ),
    http: (
      <div className="grid gap-4">
        <Code sample="http" />
        <Code sample="httpReply" label={t("frameworkPage.reply")} />
      </div>
    ),
    mcp: (
      <div className="grid gap-4">
        <Code sample="mcp" />
        <Code sample="mcpCall" label={t("frameworkPage.toolCall")} />
        <Code sample="mcpReply" label={t("frameworkPage.reply")} />
      </div>
    ),
    a2a: <Code sample="a2a" />,
    cli: (
      <div className="grid gap-4">
        <Code sample="cli" />
        <Code sample="cliReply" label={t("frameworkPage.reply")} />
      </div>
    ),
  };
  return (
    <section
      aria-label={t("frameworkPage.actionTitle")}
      className="flex flex-col gap-10 lg:gap-12"
    >
      <div className="grid grid-cols-3 gap-x-3 gap-y-5 lg:grid-cols-[1fr_minmax(0,620px)_1fr] lg:gap-0">
        {side("left", ["ui", "chat", "http"])}
        <Code
          sample="action"
          label="actions/refund-order.ts"
          className="max-lg:-order-1 max-lg:col-span-3 lg:[&_figcaption]:font-[family-name:var(--b-font-mono)]"
        />
        {side("right", ["mcp", "a2a", "cli"])}
      </div>
      <div ref={result} id="framework-surface" className="scroll-my-10">
        {(Object.keys(surfaces) as Surface[]).map((id) => (
          <div
            key={id}
            hidden={current !== id}
            className="grid gap-x-12 gap-y-6 [&:not([hidden])]:grid [&[hidden]]:hidden lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]"
          >
            <div className="flex flex-col gap-3">
              <h2 className="m-0 text-balance text-[clamp(24px,2.2vw,32px)] font-medium leading-[1.12] tracking-[-0.035em]">
                {t(`frameworkPage.surfaceTitle.${id}`)}
              </h2>
              <p className="m-0 text-pretty text-base leading-relaxed text-[var(--b-text-secondary)]">
                {t(`frameworkPage.surfaceBody.${id}`)}
              </p>
              <p className="m-0 text-pretty text-base leading-relaxed text-[var(--b-text-secondary)]">
                {t("frameworkPage.actionBody")}
              </p>
            </div>
            <div className="min-w-0">{results[id]}</div>
          </div>
        ))}
      </div>
    </section>
  );
}
