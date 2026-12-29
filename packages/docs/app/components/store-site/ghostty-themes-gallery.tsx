// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import {
  IconArrowsLeftRight,
  IconCheck,
  IconCopy,
  IconMoon,
  IconSun,
} from "@tabler/icons-react";
import { useState } from "react";

import { TaskClip } from "./task-guide";

export interface GhosttyThemePick {
  id: string;
  name: string;
  family: string;
  mode: "dark" | "light";
  rankBadge: string;
  note: string;
  pairWith: string;
  alt: string;
}

export interface GhosttyFamilyRank {
  rank: string;
  family: string;
  owners: number;
  share: number;
  corpus: string;
  variants: string;
}

export const GHOSTTY_GALLERY_MEDIA =
  "/store-preview/guides/ghostty-themes-gallery";

export const GHOSTTY_THEMES: readonly [
  GhosttyThemePick,
  ...GhosttyThemePick[],
] = [
  {
    id: "catppuccin-mocha",
    name: "Catppuccin Mocha",
    family: "Catppuccin",
    mode: "dark",
    rankBadge: "#1 family",
    note: "Warm charcoal canvas with soft pastel diffs and test output.",
    pairWith: "catppuccin-latte",
    alt: "Ghostty 1.4.0 running git status, git diff, and passing node --test in Catppuccin Mocha.",
  },
  {
    id: "tokyonight",
    name: "TokyoNight",
    family: "TokyoNight",
    mode: "dark",
    rankBadge: "#2 family",
    note: "Deep indigo background with crisp cyan, blue, and violet accents.",
    pairWith: "catppuccin-latte",
    alt: "Ghostty 1.4.0 running git status, git diff, and passing node --test in TokyoNight.",
  },
  {
    id: "rose-pine",
    name: "Rose Pine",
    family: "Rose Pine",
    mode: "dark",
    rankBadge: "#3 family",
    note: "Muted plum-slate palette tuned for low glare in long sessions.",
    pairWith: "rose-pine-dawn",
    alt: "Ghostty 1.4.0 running git status, git diff, and passing node --test in Rose Pine.",
  },
  {
    id: "gruvbox-dark",
    name: "Gruvbox Dark",
    family: "Gruvbox",
    mode: "dark",
    rankBadge: "#4 family",
    note: "Warm retro palette with earthy amber, green, and coral contrast.",
    pairWith: "catppuccin-latte",
    alt: "Ghostty 1.4.0 running git status, git diff, and passing node --test in Gruvbox Dark.",
  },
  {
    id: "nord",
    name: "Nord",
    family: "Nord",
    mode: "dark",
    rankBadge: "Tied #8",
    note: "Calm arctic slate with frost-blue highlights and gentle contrast.",
    pairWith: "catppuccin-latte",
    alt: "Ghostty 1.4.0 running git status, git diff, and passing node --test in Nord.",
  },
  {
    id: "dracula",
    name: "Dracula",
    family: "Dracula",
    mode: "dark",
    rankBadge: "Tied #8",
    note: "High-contrast purple, emerald, and pink tokens on dark slate.",
    pairWith: "catppuccin-latte",
    alt: "Ghostty 1.4.0 running git status, git diff, and passing node --test in Dracula.",
  },
  {
    id: "catppuccin-latte",
    name: "Catppuccin Latte",
    family: "Catppuccin",
    mode: "light",
    rankBadge: "#1 light in pairs",
    note: "Warm paper-white background that keeps git diffs readable in daylight.",
    pairWith: "catppuccin-mocha",
    alt: "Ghostty 1.4.0 running git status, git diff, and passing node --test in Catppuccin Latte.",
  },
  {
    id: "rose-pine-dawn",
    name: "Rose Pine Dawn",
    family: "Rose Pine",
    mode: "light",
    rankBadge: "#2 light in pairs",
    note: "Soft cream light mode designed to pair seamlessly with Rose Pine.",
    pairWith: "rose-pine",
    alt: "Ghostty 1.4.0 running git status, git diff, and passing node --test in Rose Pine Dawn.",
  },
];

export const GHOSTTY_DOTFILES_SAMPLE = {
  checkedDate: "December 29, 2026",
  corpusFiles: 8256,
  sampledFiles: 1000,
  activeFiles: 912,
  uniqueOwners: 701,
  autoPairOwners: 112,
  autoPairShare: 16.0,
  lattePairOwners: 34,
  dawnPairOwners: 13,
} as const;

export const GHOSTTY_THEME_RANKINGS: readonly GhosttyFamilyRank[] = [
  {
    rank: "1",
    family: "Catppuccin",
    owners: 202,
    share: 28.8,
    corpus: "2,296 (27.8%)",
    variants:
      "Catppuccin Mocha, Catppuccin Latte, Catppuccin Macchiato, Catppuccin Frappe",
  },
  {
    rank: "2",
    family: "TokyoNight",
    owners: 72,
    share: 10.3,
    corpus: "1,076 (13.0%)",
    variants: "TokyoNight, TokyoNight Storm, TokyoNight Night, TokyoNight Moon",
  },
  {
    rank: "3",
    family: "Rose Pine",
    owners: 35,
    share: 5.0,
    corpus: "333 (4.0%)*",
    variants: "Rose Pine, Rose Pine Dawn, Rose Pine Moon",
  },
  {
    rank: "4",
    family: "Gruvbox",
    owners: 34,
    share: 4.9,
    corpus: "630 (7.6%)",
    variants: "Gruvbox Dark, Gruvbox Dark Hard, Gruvbox Material",
  },
  {
    rank: "5",
    family: "GitHub",
    owners: 24,
    share: 3.4,
    corpus: "Omitted*",
    variants: "GitHub Dark, GitHub Light Default, GitHub Light High Contrast",
  },
  {
    rank: "6",
    family: "One Dark / Atom One",
    owners: 23,
    share: 3.3,
    corpus: "Partial*",
    variants: "Atom One Dark, Atom One Light, One Half Dark",
  },
  {
    rank: "7",
    family: "Solarized",
    owners: 19,
    share: 2.7,
    corpus: "181 (2.2%)",
    variants:
      "Solarized Dark Higher Contrast, iTerm2 Solarized Dark, iTerm2 Solarized Light",
  },
  {
    rank: "8 (tie)",
    family: "Nord",
    owners: 18,
    share: 2.6,
    corpus: "215 (2.6%)",
    variants: "Nord",
  },
  {
    rank: "8 (tie)",
    family: "Kanagawa",
    owners: 18,
    share: 2.6,
    corpus: "268 (3.2%)",
    variants: "Kanagawa Wave, Kanagawa Dragon",
  },
  {
    rank: "8 (tie)",
    family: "Dracula",
    owners: 18,
    share: 2.6,
    corpus: "288 (3.5%)",
    variants: "Dracula, Dracula+",
  },
];

const COMPARE_PRESETS = [
  {
    label: "Mocha vs TokyoNight",
    left: "catppuccin-mocha",
    right: "tokyonight",
  },
  {
    label: "Catppuccin dark / light",
    left: "catppuccin-mocha",
    right: "catppuccin-latte",
  },
  {
    label: "Rose Pine dark / light",
    left: "rose-pine",
    right: "rose-pine-dawn",
  },
  {
    label: "Gruvbox vs Dracula",
    left: "gruvbox-dark",
    right: "dracula",
  },
] as const;

export function singleThemeConfig(name: string) {
  return `theme = ${name}`;
}

export function autoPairConfig(darkName: string, lightName: string) {
  return `theme = dark:${darkName},light:${lightName}`;
}

function CopyLineButton({
  value,
  label,
  compact = false,
}: {
  value: string;
  label: string;
  compact?: boolean;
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

  const text =
    status === "copied"
      ? "Copied"
      : status === "error"
        ? "Select to copy"
        : compact
          ? "Copy"
          : "Copy config";

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={status === "copied" ? `Copied ${label}` : `Copy ${label}`}
      className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--b-border-default)] bg-[var(--b-bg-page)] px-3 py-1.5 text-xs font-medium text-[var(--b-text-primary)] transition hover:bg-[var(--b-bg-elevated)] focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      {status === "copied" ? (
        <IconCheck size={14} aria-hidden />
      ) : (
        <IconCopy size={14} aria-hidden />
      )}
      <span>{text}</span>
      <span className="sr-only" role="status">
        {status === "copied" ? `Copied ${label}` : ""}
      </span>
    </button>
  );
}

function ModePill({ mode }: { mode: "dark" | "light" }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-current/5 px-2.5 py-0.5 text-xs font-medium text-[var(--b-text-secondary)]">
      {mode === "dark" ? (
        <IconMoon size={12} aria-hidden />
      ) : (
        <IconSun size={12} aria-hidden />
      )}
      {mode === "dark" ? "Dark" : "Light"}
    </span>
  );
}

function themeById(id: string): GhosttyThemePick {
  return GHOSTTY_THEMES.find((item) => item.id === id) ?? GHOSTTY_THEMES[0];
}

export function GhosttyThemeGallery() {
  const [leftId, setLeftId] = useState("catppuccin-mocha");
  const [rightId, setRightId] = useState("tokyonight");
  const [filter, setFilter] = useState<"all" | "dark" | "light">("all");

  const left = themeById(leftId);
  const right = themeById(rightId);

  const hasDarkAndLight = left.mode !== right.mode;
  const activeDark = hasDarkAndLight
    ? left.mode === "dark"
      ? left
      : right
    : left.mode === "dark"
      ? left
      : themeById(left.pairWith);
  const activeLight = hasDarkAndLight
    ? left.mode === "light"
      ? left
      : right
    : left.mode === "light"
      ? left
      : themeById(left.pairWith);
  const pairLine = autoPairConfig(activeDark.name, activeLight.name);

  const filteredThemes =
    filter === "all"
      ? GHOSTTY_THEMES
      : GHOSTTY_THEMES.filter((item) => item.mode === filter);

  const pillBase =
    "cursor-pointer rounded-full border px-3 py-1.5 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2";
  const pillActive =
    "border-[var(--b-text-primary)] bg-[var(--b-text-primary)] text-[var(--b-bg-page)]";
  const pillIdle =
    "border-[var(--b-border-default)] bg-[var(--b-bg-page)] text-[var(--b-text-secondary)] hover:text-[var(--b-text-primary)]";

  return (
    <div className="grid min-w-0 gap-10">
      <section
        id="compare"
        aria-labelledby="compare-heading"
        className="grid min-w-0 gap-5 rounded-2xl border border-[var(--b-border-subtle)] bg-[var(--b-bg-elevated)]/40 p-4 sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="grid gap-1">
            <h2
              id="compare-heading"
              className="m-0 text-xl font-semibold tracking-tight sm:text-2xl"
            >
              Compare themes side by side
            </h2>
            <p className="m-0 text-sm text-[var(--b-text-secondary)]">
              Every clip runs the same <code>git status</code>,{" "}
              <code>git diff</code>, and <code>node --test</code> pass in
              Ghostty 1.4.0.
            </p>
          </div>
          <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label="Quick comparison presets"
          >
            {COMPARE_PRESETS.map((preset) => {
              const active = leftId === preset.left && rightId === preset.right;
              return (
                <button
                  key={preset.label}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setLeftId(preset.left);
                    setRightId(preset.right);
                  }}
                  className={`${pillBase} ${active ? pillActive : pillIdle}`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid min-w-0 gap-5 md:grid-cols-2">
          {(
            [
              { slot: "Left", theme: left, setId: setLeftId },
              { slot: "Right", theme: right, setId: setRightId },
            ] as const
          ).map(({ slot, theme, setId }) => {
            const configLine = singleThemeConfig(theme.name);
            return (
              <div
                key={slot}
                className="grid min-w-0 gap-3 rounded-xl border border-[var(--b-border-subtle)] bg-[var(--b-bg-page)] p-3 sm:p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <label className="sr-only" htmlFor={`compare-${slot}`}>
                      {slot} theme
                    </label>
                    <select
                      id={`compare-${slot}`}
                      value={theme.id}
                      onChange={(event) => setId(event.target.value)}
                      className="min-w-0 cursor-pointer rounded-lg border border-[var(--b-border-default)] bg-[var(--b-bg-page)] px-2.5 py-1.5 text-sm font-medium text-[var(--b-text-primary)] focus-visible:outline-2"
                    >
                      {GHOSTTY_THEMES.map((option) => (
                        <option key={option.id} value={option.id}>
                          {option.name}
                        </option>
                      ))}
                    </select>
                    <ModePill mode={theme.mode} />
                  </div>
                  {slot === "Left" && (
                    <button
                      type="button"
                      onClick={() => {
                        setLeftId(rightId);
                        setRightId(leftId);
                      }}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--b-border-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--b-text-secondary)] hover:text-[var(--b-text-primary)] focus-visible:outline-2"
                      aria-label="Swap left and right themes"
                    >
                      <IconArrowsLeftRight size={14} aria-hidden />
                      Swap
                    </button>
                  )}
                </div>

                <TaskClip
                  key={`${slot}-${theme.id}`}
                  src={`${GHOSTTY_GALLERY_MEDIA}/${theme.id}`}
                  width={960}
                  height={600}
                  title={`${theme.name} in Ghostty (${slot})`}
                  caption={theme.note}
                />

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--b-border-subtle)] bg-[var(--b-bg-elevated)]/60 px-3 py-2">
                  <code className="min-w-0 truncate text-xs sm:text-sm">
                    {configLine}
                  </code>
                  <CopyLineButton
                    value={configLine}
                    label={`${theme.name} config`}
                    compact
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--b-border-subtle)] bg-[var(--b-bg-page)] px-4 py-3">
          <div className="grid min-w-0 gap-1">
            <span className="text-xs font-medium text-[var(--b-text-secondary)]">
              {hasDarkAndLight
                ? "Auto dark/light pair for your current comparison"
                : `Auto dark/light pair (${activeDark.name} + ${activeLight.name})`}
              {" · "}
              {GHOSTTY_DOTFILES_SAMPLE.autoPairOwners} of{" "}
              {GHOSTTY_DOTFILES_SAMPLE.uniqueOwners} active dotfiles (
              {GHOSTTY_DOTFILES_SAMPLE.autoPairShare.toFixed(1)}%) auto-switch
            </span>
            <code className="min-w-0 overflow-x-auto text-xs sm:text-sm">
              {pairLine}
            </code>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!hasDarkAndLight && (
              <button
                type="button"
                onClick={() => {
                  setLeftId(activeDark.id);
                  setRightId(activeLight.id);
                }}
                className="cursor-pointer rounded-lg border border-[var(--b-border-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--b-text-secondary)] hover:text-[var(--b-text-primary)] focus-visible:outline-2"
              >
                Compare pair
              </button>
            )}
            <CopyLineButton
              value={pairLine}
              label={`auto pair ${activeDark.name} and ${activeLight.name}`}
            />
          </div>
        </div>
      </section>

      <section
        id="gallery"
        aria-labelledby="gallery-heading"
        className="grid min-w-0 gap-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="grid gap-1">
            <h2
              id="gallery-heading"
              className="m-0 text-2xl font-semibold tracking-tight"
            >
              Eight built-in editor picks
            </h2>
            <p className="m-0 text-sm text-[var(--b-text-secondary)]">
              All eight ship inside Ghostty 1.4.0 with zero downloads. Copy any{" "}
              <code>theme =</code> line or load two into the compare stage.
            </p>
          </div>
          <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label="Filter themes by appearance"
          >
            {(
              [
                ["all", "All (8)"],
                ["dark", "Dark (6)"],
                ["light", "Light (2)"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={filter === value}
                onClick={() => setFilter(value)}
                className={`${pillBase} ${filter === value ? pillActive : pillIdle}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid min-w-0 gap-6 md:grid-cols-2">
          {filteredThemes.map((theme) => {
            const configLine = singleThemeConfig(theme.name);
            const inLeft = leftId === theme.id;
            const inRight = rightId === theme.id;
            return (
              <article
                key={theme.id}
                className="grid min-w-0 content-start gap-3 rounded-2xl border border-[var(--b-border-subtle)] bg-[var(--b-bg-elevated)]/30 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="m-0 text-lg font-semibold tracking-tight">
                    {theme.name}
                  </h3>
                  <div className="flex items-center gap-1.5">
                    <span className="rounded-full bg-current/5 px-2.5 py-0.5 text-xs font-medium text-[var(--b-text-secondary)]">
                      {theme.rankBadge}
                    </span>
                    <ModePill mode={theme.mode} />
                  </div>
                </div>

                <TaskClip
                  src={`${GHOSTTY_GALLERY_MEDIA}/${theme.id}`}
                  width={960}
                  height={600}
                  title={`${theme.name} theme preview`}
                  caption={theme.note}
                />

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--b-border-subtle)] bg-[var(--b-bg-page)] px-3 py-2">
                  <code className="min-w-0 truncate text-xs sm:text-sm">
                    {configLine}
                  </code>
                  <div className="flex items-center gap-1.5">
                    <CopyLineButton
                      value={configLine}
                      label={`${theme.name} config`}
                      compact
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (inLeft || inRight) return;
                        setRightId(theme.id);
                      }}
                      aria-pressed={inLeft || inRight}
                      className={`cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-medium transition focus-visible:outline-2 ${
                        inLeft || inRight
                          ? "border-[var(--b-text-primary)] bg-[var(--b-text-primary)] text-[var(--b-bg-page)]"
                          : "border-[var(--b-border-default)] bg-[var(--b-bg-page)] text-[var(--b-text-secondary)] hover:text-[var(--b-text-primary)]"
                      }`}
                    >
                      {inLeft
                        ? "Left pane"
                        : inRight
                          ? "Right pane"
                          : "Compare"}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export function GhosttyRankingTable() {
  const maxShare = GHOSTTY_THEME_RANKINGS[0]?.share ?? 28.8;
  return (
    <section
      id="popularity"
      aria-labelledby="popularity-heading"
      className="mt-10 grid min-w-0 gap-4 border-t border-[var(--b-border-subtle)] pt-8"
    >
      <h2
        id="popularity-heading"
        className="m-0 text-2xl font-semibold tracking-tight"
      >
        Most used Ghostty theme families in public dotfiles
      </h2>
      <p className="m-0 max-w-[76ch] text-[var(--b-text-secondary)]">
        Rather than counting repository stars, we measured active{" "}
        <code>theme =</code> declarations across{" "}
        <strong className="font-semibold text-[var(--b-text-primary)]">
          {GHOSTTY_DOTFILES_SAMPLE.uniqueOwners} unique GitHub owners
        </strong>{" "}
        from a {GHOSTTY_DOTFILES_SAMPLE.sampledFiles.toLocaleString()}-file
        sample of {GHOSTTY_DOTFILES_SAMPLE.corpusFiles.toLocaleString()} public
        Ghostty configs ({GHOSTTY_DOTFILES_SAMPLE.checkedDate}). Public dotfiles
        skew toward developer power users rather than people who keep Ghostty’s
        default appearance.
      </p>

      <div className="overflow-x-auto rounded-xl border border-[var(--b-border-subtle)]">
        <table className="w-full min-w-[600px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--b-border-subtle)] bg-[var(--b-bg-elevated)]/60 text-xs font-medium text-[var(--b-text-secondary)]">
              <th className="px-3 py-3">Rank</th>
              <th className="px-3 py-3">Theme family</th>
              <th className="px-3 py-3">Sample share (n = 701)</th>
              <th className="px-3 py-3">Full corpus (/8,256)</th>
              <th className="px-3 py-3">Top built-in variants</th>
            </tr>
          </thead>
          <tbody>
            {GHOSTTY_THEME_RANKINGS.map((row) => {
              const barPct = Math.max(
                4,
                Math.round((row.share / maxShare) * 100),
              );
              return (
                <tr
                  key={row.family}
                  className="border-b border-[var(--b-border-subtle)] last:border-b-0"
                >
                  <td className="px-3 py-3 whitespace-nowrap text-[var(--b-text-secondary)]">
                    {row.rank}
                  </td>
                  <th
                    scope="row"
                    className="px-3 py-3 font-medium whitespace-nowrap"
                  >
                    {row.family}
                  </th>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-3">
                      <span className="w-24 shrink-0 tabular-nums">
                        <strong className="font-semibold">
                          {row.share.toFixed(1)}%
                        </strong>{" "}
                        <span className="text-xs text-[var(--b-text-secondary)]">
                          ({row.owners})
                        </span>
                      </span>
                      <span
                        aria-hidden
                        className="h-2 flex-1 overflow-hidden rounded-full bg-current/10"
                      >
                        <span
                          className="block h-full rounded-full bg-[var(--b-text-primary)]"
                          style={{ width: `${barPct}%` }}
                        />
                      </span>
                    </div>
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap tabular-nums text-[var(--b-text-secondary)]">
                    {row.corpus}
                  </td>
                  <td className="px-3 py-3 text-[var(--b-text-secondary)]">
                    {row.variants}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <details className="rounded-xl border border-[var(--b-border-subtle)] px-4 py-3 text-sm text-[var(--b-text-secondary)]">
        <summary className="cursor-pointer font-medium text-[var(--b-text-primary)]">
          Methodology and sample limits
        </summary>
        <div className="mt-3 grid gap-2 leading-relaxed">
          <p className="m-0">
            We queried GitHub Code Search for{" "}
            <code>filename:config path:ghostty "theme ="</code> on{" "}
            {GHOSTTY_DOTFILES_SAMPLE.checkedDate} (
            {GHOSTTY_DOTFILES_SAMPLE.corpusFiles.toLocaleString()} matching
            public files; GitHub returns up to{" "}
            {GHOSTTY_DOTFILES_SAMPLE.sampledFiles.toLocaleString()} files per
            query). Stripping commented <code># theme =</code> lines left{" "}
            {GHOSTTY_DOTFILES_SAMPLE.activeFiles} active configs, deduplicated
            to one config per unique GitHub owner (
            {GHOSTTY_DOTFILES_SAMPLE.uniqueOwners} owners; no usernames or
            repository URLs are published).
          </p>
          <p className="m-0">
            Each row counts unique owners who reference a family in either a
            single <code>theme =</code> line or a{" "}
            <code>dark:...,light:...</code> pair. A few owners combine two
            different families across dark and light modes (for example,
            Catppuccin Mocha with Rose Pine Dawn), so Rose Pine appears in 35
            owners overall (32 as primary or dark theme). Custom theme filenames
            such as <code>catppuccin-mocha.conf</code> are grouped with their
            family.
          </p>
          <p className="m-0">
            In the {GHOSTTY_DOTFILES_SAMPLE.autoPairOwners} auto-switching
            configs ({GHOSTTY_DOTFILES_SAMPLE.autoPairShare.toFixed(1)}% of the
            sample), <code>Catppuccin Latte</code> leads light-mode picks (
            {GHOSTTY_DOTFILES_SAMPLE.lattePairOwners} owners across built-in and
            custom filenames), followed by <code>Rose Pine Dawn</code> (
            {GHOSTTY_DOTFILES_SAMPLE.dawnPairOwners} owners).
          </p>
          <p className="m-0">
            *Full-corpus cross-check notes: raw keyword search for{" "}
            <code>github</code> is omitted because commented{" "}
            <code>github.com</code> links inside config files inflate the
            unparsed count; the <code>"rose pine"</code> corpus query excludes
            hyphenated custom filenames; and <code>"one dark"</code> omits Atom
            One Light and One Half variants.
          </p>
        </div>
      </details>
    </section>
  );
}
