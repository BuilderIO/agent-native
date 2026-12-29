// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { IconDownload, IconExternalLink } from "@tabler/icons-react";
import { useRef, useState, type KeyboardEvent } from "react";

import {
  GHOSTTY_SHADER_CATEGORIES,
  GHOSTTY_SHADERS,
  type GhosttyShaderCategory,
} from "./ghostty-shaders-data";
import { TaskClip } from "./task-guide";
import { ThemeCopyIconButton } from "./theme-explorer";

export function GhosttyShaderExplorer() {
  const [category, setCategory] = useState<"all" | GhosttyShaderCategory>(
    "all",
  );
  const [selectedId, setSelectedId] = useState<string>(GHOSTTY_SHADERS[0].id);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const visibleShaders =
    category === "all"
      ? GHOSTTY_SHADERS
      : GHOSTTY_SHADERS.filter((shader) => shader.category === category);

  const selectedIndex = Math.max(
    0,
    visibleShaders.findIndex((shader) => shader.id === selectedId),
  );
  const selected = visibleShaders[selectedIndex] ?? GHOSTTY_SHADERS[0];

  function selectByIndex(index: number, focusOption = false) {
    const bounded = (index + visibleShaders.length) % visibleShaders.length;
    const next = visibleShaders[bounded] ?? GHOSTTY_SHADERS[0];
    setSelectedId(next.id);
    if (focusOption) optionRefs.current[bounded]?.focus();
  }

  function handleCategoryChange(next: "all" | GhosttyShaderCategory) {
    setCategory(next);
    const nextList =
      next === "all"
        ? GHOSTTY_SHADERS
        : GHOSTTY_SHADERS.filter((shader) => shader.category === next);
    if (!nextList.some((shader) => shader.id === selectedId)) {
      setSelectedId((nextList.at(0) ?? GHOSTTY_SHADERS[0]).id);
    }
  }

  function handleListKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      selectByIndex(selectedIndex + 1, true);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      selectByIndex(selectedIndex - 1, true);
    } else if (event.key === "Home") {
      event.preventDefault();
      selectByIndex(0, true);
    } else if (event.key === "End") {
      event.preventDefault();
      selectByIndex(visibleShaders.length - 1, true);
    }
  }

  const isLocalDownload = selected.downloadHref.startsWith("/");

  const pillBase =
    "cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2";
  const pillActive =
    "border-[var(--b-text-primary)] bg-[var(--b-text-primary)] text-[var(--b-bg-page)]";
  const pillIdle =
    "border-[var(--b-border-default)] bg-[var(--b-bg-page)] text-[var(--b-text-secondary)] hover:text-[var(--b-text-primary)]";

  return (
    <section
      id="shaders"
      aria-labelledby="shaders-heading"
      className="grid min-w-0 gap-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="shaders-heading"
          className="m-0 text-xl font-semibold tracking-tight sm:text-2xl"
        >
          Ghostty shaders in motion
        </h2>
        <div
          className="flex flex-wrap gap-1.5"
          role="group"
          aria-label="Filter shaders by effect type"
        >
          {GHOSTTY_SHADER_CATEGORIES.map((item) => {
            const active = category === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => handleCategoryChange(item.id)}
                className={`${pillBase} ${active ? pillActive : pillIdle}`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid min-w-0 grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,23rem)_minmax(0,1fr)]">
        <div
          id="ghostty-shaders-list"
          role="listbox"
          aria-label="Ghostty shaders"
          onKeyDown={handleListKeyDown}
          className="grid min-w-0 gap-2"
        >
          {visibleShaders.map((shader, index) => {
            const isSelected = shader.id === selected.id;
            return (
              <button
                key={shader.id}
                ref={(el) => {
                  optionRefs.current[index] = el;
                }}
                type="button"
                role="option"
                tabIndex={isSelected ? 0 : -1}
                aria-selected={isSelected}
                onClick={() => setSelectedId(shader.id)}
                className={`flex w-full min-w-0 cursor-pointer items-center gap-3 rounded-xl border px-2.5 py-2.5 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 ${
                  isSelected
                    ? "border-[var(--b-text-primary)] bg-[var(--b-bg-page)] shadow-2xs"
                    : "border-transparent bg-[var(--b-bg-elevated)]/45 hover:border-[var(--b-border-default)] hover:bg-[var(--b-bg-elevated)]/80"
                }`}
              >
                <img
                  src={`${shader.mediaBase}.webp`}
                  alt=""
                  aria-hidden
                  width={68}
                  height={42}
                  loading="lazy"
                  decoding="async"
                  className="h-[42px] w-[68px] shrink-0 rounded-md border border-black/15 object-cover"
                />
                <span className="grid min-w-0 flex-1 gap-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium text-[var(--b-text-primary)]">
                      {shader.name}
                    </span>
                    <span className="shrink-0 rounded-full border border-[var(--b-border-subtle)] bg-[var(--b-bg-page)] px-1.5 py-0.5 text-[10px] font-medium leading-none text-[var(--b-text-secondary)]">
                      {shader.shortTag}
                    </span>
                  </span>
                  <span className="line-clamp-2 text-xs leading-snug text-[var(--b-text-secondary)]">
                    {shader.summary}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid min-w-0 grid-cols-1 gap-4 overflow-hidden rounded-2xl border border-[var(--b-border-subtle)] bg-[var(--b-bg-elevated)]/35 p-4 sm:p-5 lg:sticky lg:top-24">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="m-0 text-xl font-semibold tracking-tight sm:text-2xl">
                {selected.name}
              </h3>
              <p className="m-0 mt-1 text-sm text-[var(--b-text-secondary)]">
                {selected.categoryLabel} ·{" "}
                {selected.origin === "community" ? "Community" : "Original"} ·
                By {selected.author} ·{" "}
                <a
                  href={selected.licenseHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline underline-offset-4"
                >
                  {selected.license} license
                </a>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={selected.downloadHref}
                download={isLocalDownload ? selected.fileName : undefined}
                target={isLocalDownload ? undefined : "_blank"}
                rel={isLocalDownload ? undefined : "noopener noreferrer"}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--b-text-primary)] bg-[var(--b-text-primary)] px-3 py-1.5 text-xs font-medium text-[var(--b-bg-page)] no-underline! transition hover:opacity-90"
              >
                <IconDownload size={14} aria-hidden />
                {isLocalDownload ? "Download .glsl" : "Raw .glsl file"}
              </a>
              <a
                href={selected.sourceHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--b-border-default)] bg-[var(--b-bg-page)] px-3 py-1.5 text-xs font-medium text-[var(--b-text-primary)] no-underline! transition hover:border-[var(--b-text-primary)]"
              >
                {selected.sourceLabel}
                <IconExternalLink size={13} aria-hidden />
              </a>
            </div>
          </div>

          <p className="m-0 text-sm leading-relaxed text-[var(--b-text-primary)]">
            {selected.details}
          </p>

          <TaskClip
            key={selected.id}
            title={`${selected.name} Ghostty shader`}
            src={selected.mediaBase}
            poster={`${selected.mediaBase}.webp`}
            width={selected.width}
            height={selected.height}
            caption={selected.caption}
          />

          <div className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-[var(--b-border-subtle)] bg-[var(--b-bg-page)] py-2 pe-2 ps-3.5">
            <code className="min-w-0 overflow-x-auto whitespace-nowrap text-xs sm:text-sm">
              {selected.configLine}
            </code>
            <ThemeCopyIconButton
              value={selected.configLine}
              label={`${selected.name} Ghostty config line`}
            />
          </div>

          <p className="m-0 text-xs leading-relaxed text-[var(--b-text-secondary)]">
            {selected.animationNote}
          </p>
        </div>
      </div>

      <details className="rounded-xl border border-[var(--b-border-subtle)] px-4 py-3 text-sm text-[var(--b-text-secondary)]">
        <summary className="cursor-pointer font-medium text-[var(--b-text-primary)]">
          Recording setup and shader credits
        </summary>
        <div className="mt-3 grid gap-2 leading-relaxed">
          <p className="m-0">
            Every clip above is a direct screen recording of Ghostty 1.4.0 using
            its Metal renderer with Catppuccin Mocha, Menlo 16pt, and the same
            coding session so each shader can be compared like for like.
          </p>
          <p className="m-0">
            Community shaders: Cursor Warp by Sahaj Bhatt (
            <a
              href="https://github.com/sahaj-b/cursor-shaders"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-4"
            >
              sahaj-b/cursor-shaders
            </a>
            , MIT) and Cursor Blaze by Krone Corylus (
            <a
              href="https://github.com/KroneCorylus/ghostty-shader-playground"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-4"
            >
              KroneCorylus/ghostty-shader-playground
            </a>
            , MIT). Original shaders: Subtle Bloom, Cursor Spotlight, Legible
            CRT, and Phosphor Sweep (MIT, published with this guide). For more
            community examples directly from their authors, browse{" "}
            <a
              href="https://github.com/hackrdotsh/ghostty-shaders"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-4"
            >
              hackrdotsh/ghostty-shaders
            </a>{" "}
            and check each file’s license before reusing it.
          </p>
        </div>
      </details>
    </section>
  );
}
