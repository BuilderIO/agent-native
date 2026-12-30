// i18n-raw-literal-disable-file: English defaults for callers without localized explorer labels.
import {
  IconCheck,
  IconChevronDown,
  IconCopy,
  IconExternalLink,
} from "@tabler/icons-react";
import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";

export interface ThemeExplorerPalette {
  bg: string;
  fg: string;
  cursor: string;
  red: string;
  green: string;
  yellow: string;
  blue: string;
  magenta: string;
  cyan: string;
}

export interface ThemeExplorerPreview {
  name: string;
  mode: "dark" | "light";
  still?: string;
  stillAlt?: string;
  stillWidth?: number;
  stillHeight?: number;
  palette: ThemeExplorerPalette;
}

export interface ThemeExplorerAutoPair {
  dark: ThemeExplorerPreview;
  light: ThemeExplorerPreview;
  configText: string;
  copyLabel: string;
  sourceLabel: string;
  helpText: string;
}

export interface ThemeExplorerItem extends ThemeExplorerPreview {
  id: string;
  count: number;
  share: number;
  configText?: string;
  copyLabel?: string;
  sourceLabel?: string;
  helpText?: string;
  actionLink?: { href: string; label: string };
  installCommand?: { text: string; copyLabel?: string };
  autoPair?: ThemeExplorerAutoPair;
}

interface ThemeExplorerLabels {
  light: string;
  dark: string;
  lightTheme: string;
  darkTheme: string;
  mode: string;
  single: string;
  auto: string;
  follows: string;
  share: (count: number, total: number) => string;
  copy: (name: string) => string;
  copied: (name: string) => string;
  error: (name: string) => string;
}
export interface ThemeExplorerProps {
  labels?: ThemeExplorerLabels | undefined;
  id: string;
  ariaLabel: string;
  listAriaLabel: string;
  items: readonly [ThemeExplorerItem, ...ThemeExplorerItem[]];
  initialCount?: number;
  totalSample: number;
  countUnit?: string;
  miniWindowGlyph?: string;
  expandLabel?: (total: number) => string;
  collapseLabel?: (initialCount: number) => string;
  renderPalettePreview: (
    preview: ThemeExplorerPreview,
    compact: boolean,
  ) => ReactNode;
  methodologyTitle: string;
  methodologyBody: ReactNode;
}

export function ThemeCopyIconButton({
  value,
  label,
  labels,
}: {
  labels?: ThemeExplorerLabels | undefined;
  value: string;
  label: string;
}) {
  const [status, setStatus] = useState<"idle" | "copied" | "error">("idle");

  function handleCopy() {
    try {
      void navigator.clipboard.writeText(value).then(
        () => {
          setStatus("copied");
          window.setTimeout(() => setStatus("idle"), 2000);
        },
        () => {
          setStatus("error");
          window.setTimeout(() => setStatus("idle"), 2000);
        },
      );
    } catch {
      setStatus("error");
      window.setTimeout(() => setStatus("idle"), 2000);
    }
  }

  const accessibleLabel =
    status === "copied"
      ? (labels?.copied(label) ?? `Copied ${label}`)
      : status === "error"
        ? (labels?.error(label) ??
          `Unable to copy ${label}; select the text to copy`)
        : (labels?.copy(label) ?? `Copy ${label}`);

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={accessibleLabel}
      title={accessibleLabel}
      className="inline-grid size-8 shrink-0 cursor-pointer place-items-center rounded-md text-[var(--b-text-secondary)] transition hover:bg-current/10 hover:text-[var(--b-text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      {status === "copied" ? (
        <IconCheck size={16} aria-hidden />
      ) : (
        <IconCopy size={16} aria-hidden />
      )}
      <span className="sr-only" role="status">
        {status === "idle" ? "" : accessibleLabel}
      </span>
    </button>
  );
}

/** Tiny theme-background window with real foreground text and four highlight swatches. */
export function ThemeMiniWindow({
  palette,
  mode,
  glyph = "$_",
}: {
  palette: ThemeExplorerPalette;
  mode: "dark" | "light";
  glyph?: string;
}) {
  const accents = [palette.blue, palette.green, palette.red, palette.yellow];
  return (
    <span
      aria-hidden
      className={`flex h-10 w-[64px] shrink-0 flex-col justify-between rounded-lg border px-1.5 py-1.5 font-mono text-[10px] font-semibold leading-none shadow-2xs ${
        mode === "light" ? "border-black/20" : "border-black/15"
      }`}
      style={{ backgroundColor: palette.bg, color: palette.fg }}
    >
      <span className="flex items-center justify-between">
        <span>Aa</span>
        <span style={{ color: palette.cyan }}>{glyph}</span>
      </span>
      <span className="flex gap-1">
        {accents.map((color, index) => (
          <span
            key={index}
            className="h-1.5 flex-1 rounded-[2px]"
            style={{ backgroundColor: color }}
          />
        ))}
      </span>
    </span>
  );
}

function ThemePreviewMedia({
  preview,
  compact,
  renderPalettePreview,
}: {
  preview: ThemeExplorerPreview;
  compact: boolean;
  renderPalettePreview: (
    preview: ThemeExplorerPreview,
    compact: boolean,
  ) => ReactNode;
}) {
  if (preview.still) {
    return (
      <img
        src={preview.still}
        loading="lazy"
        width={preview.stillWidth ?? 960}
        height={preview.stillHeight ?? 600}
        decoding="async"
        alt={preview.stillAlt ?? `${preview.name} theme preview.`}
        className="block aspect-[8/5] h-auto w-full rounded-xl border border-[var(--b-border-subtle)] object-cover"
      />
    );
  }
  return <>{renderPalettePreview(preview, compact)}</>;
}

export function ThemeExplorer({
  id,
  labels,
  ariaLabel,
  listAriaLabel,
  items,
  initialCount = 8,
  totalSample,
  countUnit = "active owner configs",
  miniWindowGlyph = "$_",
  expandLabel,
  collapseLabel,
  renderPalettePreview,
  methodologyTitle,
  methodologyBody,
}: ThemeExplorerProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [showPair, setShowPair] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const canExpand = items.length > initialCount;
  const visibleItems =
    showAll || !canExpand ? items : items.slice(0, initialCount);

  const selectedItem = visibleItems[selectedIndex] ?? items[0];
  const maxShare = items[0].share;
  const activePair = selectedItem.autoPair;
  const isPairView = showPair && activePair !== undefined;

  const activeConfigText =
    showPair && activePair ? activePair.configText : selectedItem.configText;
  const activeCopyLabel =
    showPair && activePair
      ? activePair.copyLabel
      : (selectedItem.copyLabel ??
        selectedItem.configText ??
        selectedItem.name);

  function selectItem(index: number, focusOption = false) {
    const bounded = (index + visibleItems.length) % visibleItems.length;
    setSelectedIndex(bounded);
    setShowPair(false);
    if (focusOption) optionRefs.current[bounded]?.focus();
  }

  function toggleShowAll() {
    if (showAll && selectedIndex >= initialCount) {
      setSelectedIndex(0);
      setShowPair(false);
    }
    setShowAll((prev) => !prev);
  }

  function handleListKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      selectItem(selectedIndex + 1, true);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      selectItem(selectedIndex - 1, true);
    } else if (event.key === "Home") {
      event.preventDefault();
      selectItem(0, true);
    } else if (event.key === "End") {
      event.preventDefault();
      selectItem(visibleItems.length - 1, true);
    }
  }

  const pillBase =
    "cursor-pointer rounded-full border px-2.5 py-1 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2";
  const pillActive =
    "border-[var(--b-text-primary)] bg-[var(--b-text-primary)] text-[var(--b-bg-page)]";
  const pillIdle =
    "border-[var(--b-border-default)] bg-[var(--b-bg-page)] text-[var(--b-text-secondary)] hover:text-[var(--b-text-primary)]";

  return (
    <section id={id} aria-label={ariaLabel} className="grid min-w-0 gap-5">
      <div className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,24.5rem)_minmax(0,1fr)]">
        <div className="grid min-w-0 gap-2">
          <div
            id={`${id}-list`}
            role="listbox"
            aria-label={listAriaLabel}
            onKeyDown={handleListKeyDown}
            className="grid min-w-0 gap-1.5"
          >
            {visibleItems.map((item, index) => {
              const selected = index === selectedIndex;
              const barPct = Math.max(
                4,
                Math.round((item.share / maxShare) * 100),
              );
              return (
                <button
                  key={item.id}
                  ref={(el) => {
                    optionRefs.current[index] = el;
                  }}
                  type="button"
                  role="option"
                  tabIndex={selected ? 0 : -1}
                  aria-selected={selected}
                  onClick={() => selectItem(index)}
                  className={`flex w-full min-w-0 cursor-pointer items-center gap-3 rounded-xl border px-2.5 py-2 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 ${
                    selected
                      ? "border-[var(--b-text-primary)] bg-[var(--b-bg-page)] shadow-2xs"
                      : "border-transparent bg-[var(--b-bg-elevated)]/45 hover:border-[var(--b-border-default)] hover:bg-[var(--b-bg-elevated)]/80"
                  }`}
                >
                  <ThemeMiniWindow
                    palette={item.palette}
                    mode={item.mode}
                    glyph={miniWindowGlyph}
                  />
                  <span className="grid min-w-0 flex-1 gap-1.5">
                    <span className="flex items-center justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span className="truncate text-sm font-medium text-[var(--b-text-primary)]">
                          <bdi>{item.name}</bdi>
                        </span>
                        <span className="shrink-0 rounded-full border border-[var(--b-border-subtle)] bg-[var(--b-bg-page)] px-1.5 py-0.5 text-[10px] font-medium leading-none text-[var(--b-text-secondary)]">
                          {labels?.[item.mode] ??
                            (item.mode === "light" ? "Light" : "Dark")}
                        </span>
                      </span>
                      <span className="shrink-0 text-xs tabular-nums text-[var(--b-text-secondary)]">
                        <strong className="font-semibold text-[var(--b-text-primary)]">
                          {item.share.toFixed(1)}%
                        </strong>{" "}
                        ({item.count})
                      </span>
                    </span>
                    <span
                      aria-hidden
                      className="h-1.5 w-full overflow-hidden rounded-full bg-current/10"
                    >
                      <span
                        className="block h-full rounded-full bg-[var(--b-text-primary)]"
                        style={{ width: `${barPct}%` }}
                      />
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          {canExpand && (
            <button
              type="button"
              aria-expanded={showAll}
              aria-controls={`${id}-list`}
              onClick={toggleShowAll}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[var(--b-border-default)] bg-[var(--b-bg-page)] px-3 py-2 text-xs font-medium text-[var(--b-text-primary)] transition hover:bg-[var(--b-bg-elevated)] focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <span>
                {showAll
                  ? collapseLabel
                    ? collapseLabel(initialCount)
                    : "Show less"
                  : expandLabel
                    ? expandLabel(items.length)
                    : "Show more"}
              </span>
              <IconChevronDown
                size={14}
                aria-hidden
                className={showAll ? "rotate-180 transition" : "transition"}
              />
            </button>
          )}
        </div>

        <div className="grid min-w-0 gap-4 rounded-2xl border border-[var(--b-border-subtle)] bg-[var(--b-bg-elevated)]/35 p-4 sm:p-5 lg:sticky lg:top-24 lg:self-start">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h2
                dir="ltr"
                className="m-0 text-xl font-semibold tracking-tight sm:text-2xl"
              >
                {showPair && activePair
                  ? `${activePair.dark.name} + ${activePair.light.name}`
                  : selectedItem.name}
              </h2>
              <p className="m-0 mt-0.5 text-sm text-[var(--b-text-secondary)]">
                {labels?.share(selectedItem.count, totalSample) ??
                  `${selectedItem.count} of ${totalSample} ${countUnit}`}{" "}
                ({selectedItem.share.toFixed(1)}%) ·{" "}
                {isPairView
                  ? (labels?.follows ?? "Follows OS dark/light mode")
                  : selectedItem.mode === "light"
                    ? (labels?.lightTheme ?? "Light theme")
                    : (labels?.darkTheme ?? "Dark theme")}
                {showPair && activePair
                  ? ` · ${activePair.sourceLabel}`
                  : selectedItem.sourceLabel
                    ? ` · ${selectedItem.sourceLabel}`
                    : ""}
              </p>
            </div>
            {!activePair && selectedItem.actionLink && activeConfigText && (
              <a
                href={selectedItem.actionLink.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--b-border-default)] bg-[var(--b-bg-page)] px-3 py-1.5 text-xs font-medium text-[var(--b-text-primary)] no-underline! transition hover:border-[var(--b-text-primary)]"
              >
                {selectedItem.actionLink.label}
                <IconExternalLink size={13} aria-hidden />
              </a>
            )}
            {activePair && (
              <div
                className="flex flex-wrap gap-1.5"
                role="group"
                aria-label={labels?.mode ?? "Theme config mode"}
              >
                <button
                  type="button"
                  aria-pressed={!isPairView}
                  onClick={() => setShowPair(false)}
                  className={`${pillBase} ${!isPairView ? pillActive : pillIdle}`}
                >
                  {labels?.single ?? "Single theme"}
                </button>
                <button
                  type="button"
                  aria-pressed={isPairView}
                  onClick={() => setShowPair(true)}
                  className={`${pillBase} ${isPairView ? pillActive : pillIdle}`}
                >
                  {labels?.auto ?? "Auto dark + light"}
                </button>
              </div>
            )}
          </div>

          {showPair && activePair ? (
            <div className="grid min-w-0 gap-3 sm:grid-cols-2">
              <figure className="m-0 grid gap-1.5">
                <ThemePreviewMedia
                  preview={activePair.dark}
                  compact
                  renderPalettePreview={renderPalettePreview}
                />
                <figcaption className="text-xs text-[var(--b-text-secondary)]">
                  {labels?.dark ?? "Dark"}:{" "}
                  <code dir="ltr">{activePair.dark.name}</code>
                </figcaption>
              </figure>
              <figure className="m-0 grid gap-1.5">
                <ThemePreviewMedia
                  preview={activePair.light}
                  compact
                  renderPalettePreview={renderPalettePreview}
                />
                <figcaption className="text-xs text-[var(--b-text-secondary)]">
                  {labels?.light ?? "Light"}:{" "}
                  <code dir="ltr">{activePair.light.name}</code>
                </figcaption>
              </figure>
            </div>
          ) : (
            <ThemePreviewMedia
              preview={selectedItem}
              compact={false}
              renderPalettePreview={renderPalettePreview}
            />
          )}

          {!isPairView && selectedItem.installCommand && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--b-border-subtle)] bg-[var(--b-bg-page)] py-2 pe-2 ps-3.5">
              <code
                dir="ltr"
                className="min-w-0 overflow-x-auto whitespace-nowrap text-xs sm:text-sm"
              >
                {selectedItem.installCommand.text}
              </code>
              <ThemeCopyIconButton
                key={selectedItem.installCommand.text}
                value={selectedItem.installCommand.text}
                label={
                  selectedItem.installCommand.copyLabel ??
                  selectedItem.installCommand.text
                }
                labels={labels}
              />
            </div>
          )}

          {!activePair && selectedItem.actionLink && !activeConfigText && (
            <div className="flex flex-wrap items-center gap-3">
              <a
                href={selectedItem.actionLink.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--b-text-primary)] px-4 py-2 text-sm font-medium text-[var(--b-bg-page)] no-underline! transition hover:opacity-90"
              >
                {selectedItem.actionLink.label}
                <IconExternalLink size={15} aria-hidden />
              </a>
            </div>
          )}

          {activeConfigText && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--b-border-subtle)] bg-[var(--b-bg-page)] py-2 pe-2 ps-3.5">
              <code
                dir="ltr"
                className="min-w-0 overflow-x-auto whitespace-nowrap text-xs sm:text-sm"
              >
                {activeConfigText}
              </code>
              <ThemeCopyIconButton
                key={activeConfigText}
                value={activeConfigText}
                label={activeCopyLabel}
                labels={labels}
              />
            </div>
          )}

          {(showPair && activePair
            ? activePair.helpText
            : selectedItem.helpText) && (
            <p className="m-0 text-xs text-[var(--b-text-secondary)]">
              {showPair && activePair
                ? activePair.helpText
                : selectedItem.helpText}
            </p>
          )}
        </div>
      </div>

      <details className="rounded-xl border border-[var(--b-border-subtle)] px-4 py-3 text-sm text-[var(--b-text-secondary)]">
        <summary className="cursor-pointer font-medium text-[var(--b-text-primary)]">
          {methodologyTitle}
        </summary>
        <div className="mt-3 grid gap-2 leading-relaxed">{methodologyBody}</div>
      </details>
    </section>
  );
}
