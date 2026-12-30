// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { useRef, useState, type KeyboardEvent } from "react";

import { GHOSTTY_SHADERS, GHOSTTY_SHADERS_DIR } from "./ghostty-shaders-data";
import { TaskClip } from "./task-guide";
import { ThemeCopyIconButton } from "./theme-explorer";

export function GhosttyShaderExplorer() {
  const [selectedId, setSelectedId] = useState<string>(GHOSTTY_SHADERS[0].id);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const selectedIndex = Math.max(
    0,
    GHOSTTY_SHADERS.findIndex((shader) => shader.id === selectedId),
  );
  const selected = GHOSTTY_SHADERS[selectedIndex] ?? GHOSTTY_SHADERS[0];

  function selectByIndex(index: number, focusOption = false) {
    const bounded = (index + GHOSTTY_SHADERS.length) % GHOSTTY_SHADERS.length;
    const next = GHOSTTY_SHADERS[bounded] ?? GHOSTTY_SHADERS[0];
    setSelectedId(next.id);
    if (focusOption) optionRefs.current[bounded]?.focus();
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
      selectByIndex(GHOSTTY_SHADERS.length - 1, true);
    }
  }

  const isLocalDownload = selected.downloadHref.startsWith("/");

  return (
    <section
      id="shaders"
      aria-labelledby="shaders-heading"
      className="grid min-w-0 gap-5"
    >
      <h2
        id="shaders-heading"
        className="m-0 text-xl font-semibold tracking-tight sm:text-2xl"
      >
        Ghostty shaders in motion
      </h2>

      <div className="grid min-w-0 grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,21rem)_minmax(0,1fr)]">
        <div
          id="ghostty-shaders-list"
          role="listbox"
          aria-label="Ghostty shaders"
          onKeyDown={handleListKeyDown}
          className="grid min-w-0 gap-2"
        >
          {GHOSTTY_SHADERS.map((shader, index) => {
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
                <span className="grid min-w-0 flex-1 gap-0.5">
                  <span className="truncate text-sm font-medium text-[var(--b-text-primary)]">
                    {shader.name}
                  </span>
                  <span className="line-clamp-2 text-xs leading-snug text-[var(--b-text-secondary)]">
                    {shader.summary}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        <div
          data-testid="ghostty-shader-preview"
          className="grid min-w-0 grid-cols-1 gap-4 rounded-2xl border border-[var(--b-border-subtle)] bg-[var(--b-bg-elevated)]/35 p-4 sm:p-5 lg:sticky lg:top-24 lg:self-start"
        >
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="m-0 min-w-0 text-xl font-semibold tracking-tight sm:text-2xl">
              {selected.name}
            </h3>
            <a
              href={selected.sourceHref}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 text-sm text-[var(--b-text-secondary)] no-underline! transition hover:text-[var(--b-text-primary)] hover:underline!"
            >
              Source ↗
            </a>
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
            Save{" "}
            <a
              href={selected.downloadHref}
              download={isLocalDownload ? selected.fileName : undefined}
              target={isLocalDownload ? undefined : "_blank"}
              rel={isLocalDownload ? undefined : "noopener noreferrer"}
              className="font-medium text-[var(--b-text-primary)] underline underline-offset-4"
            >
              {selected.fileName}
            </a>{" "}
            into <code>{GHOSTTY_SHADERS_DIR}/</code>. {selected.animationNote}
          </p>
        </div>
      </div>
    </section>
  );
}
