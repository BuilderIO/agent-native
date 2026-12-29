// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { IconCheck, IconCopy } from "@tabler/icons-react";
import { useRef, useState, type KeyboardEvent } from "react";

export interface GhosttyPalette {
  bg: string;
  fg: string;
  red: string;
  green: string;
  yellow: string;
  blue: string;
  magenta: string;
  cyan: string;
}

export interface GhosttyThemeVariant {
  id: string;
  label: string;
  configName: string;
  mode: "dark" | "light";
  still?: string;
  palette: GhosttyPalette;
}

export interface GhosttyThemeFamily {
  id: string;
  family: string;
  owners: number;
  share: number;
  summary: string;
  observedVariants: string;
  autoPair?: {
    darkId: string;
    lightId: string;
  };
  variants: readonly [GhosttyThemeVariant, ...GhosttyThemeVariant[]];
}

export const GHOSTTY_GALLERY_MEDIA =
  "/store-preview/guides/ghostty-themes-gallery";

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

// Official built-in Ghostty palette hex values from mbadolato/iTerm2-Color-Schemes/ghostty/.
export const GHOSTTY_THEME_FAMILIES: readonly [
  GhosttyThemeFamily,
  ...GhosttyThemeFamily[],
] = [
  {
    id: "catppuccin",
    family: "Catppuccin",
    owners: 202,
    share: 28.8,
    summary:
      "Warm charcoal dark mode and soft paper-white light mode with balanced pastel diffs.",
    observedVariants:
      "Catppuccin Mocha, Catppuccin Latte, Catppuccin Macchiato, Catppuccin Frappe",
    autoPair: { darkId: "catppuccin-mocha", lightId: "catppuccin-latte" },
    variants: [
      {
        id: "catppuccin-mocha",
        label: "Mocha",
        configName: "Catppuccin Mocha",
        mode: "dark",
        still: `${GHOSTTY_GALLERY_MEDIA}/catppuccin-mocha.webp`,
        palette: {
          bg: "#1e1e2e",
          fg: "#cdd6f4",
          red: "#f38ba8",
          green: "#a6e3a1",
          yellow: "#f9e2af",
          blue: "#89b4fa",
          magenta: "#f5c2e7",
          cyan: "#94e2d5",
        },
      },
      {
        id: "catppuccin-latte",
        label: "Latte",
        configName: "Catppuccin Latte",
        mode: "light",
        still: `${GHOSTTY_GALLERY_MEDIA}/catppuccin-latte.webp`,
        palette: {
          bg: "#eff1f5",
          fg: "#4c4f69",
          red: "#d20f39",
          green: "#40a02b",
          yellow: "#df8e1d",
          blue: "#1e66f5",
          magenta: "#ea76cb",
          cyan: "#179299",
        },
      },
    ],
  },
  {
    id: "tokyonight",
    family: "TokyoNight",
    owners: 72,
    share: 10.3,
    summary:
      "Deep indigo canvas with crisp cyan, blue, and violet syntax highlights.",
    observedVariants:
      "TokyoNight, TokyoNight Storm, TokyoNight Night, TokyoNight Moon",
    variants: [
      {
        id: "tokyonight",
        label: "TokyoNight",
        configName: "TokyoNight",
        mode: "dark",
        still: `${GHOSTTY_GALLERY_MEDIA}/tokyonight.webp`,
        palette: {
          bg: "#1a1b26",
          fg: "#c0caf5",
          red: "#f7768e",
          green: "#9ece6a",
          yellow: "#e0af68",
          blue: "#7aa2f7",
          magenta: "#bb9af7",
          cyan: "#7dcfff",
        },
      },
    ],
  },
  {
    id: "rose-pine",
    family: "Rose Pine",
    owners: 35,
    share: 5.0,
    summary:
      "Muted plum-slate dark theme paired with a soft cream daylight theme.",
    observedVariants: "Rose Pine, Rose Pine Dawn, Rose Pine Moon",
    autoPair: { darkId: "rose-pine", lightId: "rose-pine-dawn" },
    variants: [
      {
        id: "rose-pine",
        label: "Rose Pine",
        configName: "Rose Pine",
        mode: "dark",
        still: `${GHOSTTY_GALLERY_MEDIA}/rose-pine.webp`,
        palette: {
          bg: "#191724",
          fg: "#e0def4",
          red: "#eb6f92",
          green: "#31748f",
          yellow: "#f6c177",
          blue: "#9ccfd8",
          magenta: "#c4a7e7",
          cyan: "#ebbcba",
        },
      },
      {
        id: "rose-pine-dawn",
        label: "Dawn",
        configName: "Rose Pine Dawn",
        mode: "light",
        still: `${GHOSTTY_GALLERY_MEDIA}/rose-pine-dawn.webp`,
        palette: {
          bg: "#faf4ed",
          fg: "#575279",
          red: "#b4637a",
          green: "#286983",
          yellow: "#ea9d34",
          blue: "#56949f",
          magenta: "#907aa9",
          cyan: "#d7827e",
        },
      },
    ],
  },
  {
    id: "gruvbox",
    family: "Gruvbox",
    owners: 34,
    share: 4.9,
    summary:
      "Warm retro charcoal background with earthy amber, green, and coral contrast.",
    observedVariants: "Gruvbox Dark, Gruvbox Dark Hard, Gruvbox Material",
    variants: [
      {
        id: "gruvbox-dark",
        label: "Gruvbox Dark",
        configName: "Gruvbox Dark",
        mode: "dark",
        still: `${GHOSTTY_GALLERY_MEDIA}/gruvbox-dark.webp`,
        palette: {
          bg: "#282828",
          fg: "#ebdbb2",
          red: "#cc241d",
          green: "#98971a",
          yellow: "#d79921",
          blue: "#458588",
          magenta: "#b16286",
          cyan: "#689d6a",
        },
      },
    ],
  },
  {
    id: "github",
    family: "GitHub",
    owners: 24,
    share: 3.4,
    summary:
      "High-clarity GitHub code colors in both dark and crisp white light themes.",
    observedVariants:
      "GitHub Dark, GitHub Light Default, GitHub Light High Contrast",
    autoPair: { darkId: "github-dark", lightId: "github-light-default" },
    variants: [
      {
        id: "github-dark",
        label: "Dark",
        configName: "GitHub Dark",
        mode: "dark",
        palette: {
          bg: "#101216",
          fg: "#8b949e",
          red: "#f78166",
          green: "#56d364",
          yellow: "#e3b341",
          blue: "#6ca4f8",
          magenta: "#db61a2",
          cyan: "#2b7489",
        },
      },
      {
        id: "github-light-default",
        label: "Light",
        configName: "GitHub Light Default",
        mode: "light",
        palette: {
          bg: "#ffffff",
          fg: "#1f2328",
          red: "#cf222e",
          green: "#116329",
          yellow: "#4d2d00",
          blue: "#0969da",
          magenta: "#8250df",
          cyan: "#1b7c83",
        },
      },
    ],
  },
  {
    id: "one-dark",
    family: "One Dark / Atom One",
    owners: 23,
    share: 3.3,
    summary:
      "Familiar Atom and VS Code neutral slate paired with coral red and soft green.",
    observedVariants: "Atom One Dark, Atom One Light, One Half Dark",
    autoPair: { darkId: "atom-one-dark", lightId: "atom-one-light" },
    variants: [
      {
        id: "atom-one-dark",
        label: "Atom One Dark",
        configName: "Atom One Dark",
        mode: "dark",
        palette: {
          bg: "#21252b",
          fg: "#abb2bf",
          red: "#e06c75",
          green: "#98c379",
          yellow: "#e5c07b",
          blue: "#61afef",
          magenta: "#c678dd",
          cyan: "#56b6c2",
        },
      },
      {
        id: "atom-one-light",
        label: "Atom One Light",
        configName: "Atom One Light",
        mode: "light",
        palette: {
          bg: "#fafafa",
          fg: "#383a42",
          red: "#de3e35",
          green: "#3f953a",
          yellow: "#d2b67c",
          blue: "#2f5af3",
          magenta: "#950095",
          cyan: "#0184bc",
        },
      },
    ],
  },
  {
    id: "solarized",
    family: "Solarized",
    owners: 19,
    share: 2.7,
    summary:
      "Classic deep teal dark and warm parchment light with calibrated accent hues.",
    observedVariants:
      "Solarized Dark Higher Contrast, iTerm2 Solarized Dark, iTerm2 Solarized Light",
    autoPair: {
      darkId: "solarized-dark-hc",
      lightId: "iterm2-solarized-light",
    },
    variants: [
      {
        id: "solarized-dark-hc",
        label: "Dark HC",
        configName: "Solarized Dark Higher Contrast",
        mode: "dark",
        palette: {
          bg: "#001e27",
          fg: "#9cc2c3",
          red: "#d11c24",
          green: "#6cbe6c",
          yellow: "#a57706",
          blue: "#2176c7",
          magenta: "#c61c6f",
          cyan: "#259286",
        },
      },
      {
        id: "iterm2-solarized-light",
        label: "Light",
        configName: "iTerm2 Solarized Light",
        mode: "light",
        palette: {
          bg: "#fdf6e3",
          fg: "#657b83",
          red: "#dc322f",
          green: "#859900",
          yellow: "#b58900",
          blue: "#268bd2",
          magenta: "#d33682",
          cyan: "#2aa198",
        },
      },
    ],
  },
  {
    id: "nord",
    family: "Nord",
    owners: 18,
    share: 2.6,
    summary:
      "Cool arctic slate background with calm frost-blue and muted sage tones.",
    observedVariants: "Nord",
    variants: [
      {
        id: "nord",
        label: "Nord",
        configName: "Nord",
        mode: "dark",
        still: `${GHOSTTY_GALLERY_MEDIA}/nord.webp`,
        palette: {
          bg: "#2e3440",
          fg: "#d8dee9",
          red: "#bf616a",
          green: "#a3be8c",
          yellow: "#ebcb8b",
          blue: "#81a1c1",
          magenta: "#b48ead",
          cyan: "#88c0d0",
        },
      },
    ],
  },
  {
    id: "kanagawa",
    family: "Kanagawa",
    owners: 18,
    share: 2.6,
    summary:
      "Warm ink-wash dark palette inspired by Japanese woodblock prints.",
    observedVariants: "Kanagawa Wave, Kanagawa Dragon",
    variants: [
      {
        id: "kanagawa-wave",
        label: "Wave",
        configName: "Kanagawa Wave",
        mode: "dark",
        palette: {
          bg: "#1f1f28",
          fg: "#dcd7ba",
          red: "#c34043",
          green: "#76946a",
          yellow: "#c0a36e",
          blue: "#7e9cd8",
          magenta: "#957fb8",
          cyan: "#6a9589",
        },
      },
      {
        id: "kanagawa-dragon",
        label: "Dragon",
        configName: "Kanagawa Dragon",
        mode: "dark",
        palette: {
          bg: "#181616",
          fg: "#c5c9c5",
          red: "#c4746e",
          green: "#8a9a7b",
          yellow: "#c4b28a",
          blue: "#8ba4b0",
          magenta: "#a292a3",
          cyan: "#8ea4a2",
        },
      },
    ],
  },
  {
    id: "dracula",
    family: "Dracula",
    owners: 18,
    share: 2.6,
    summary: "High-contrast purple, emerald, and pink tokens on dark slate.",
    observedVariants: "Dracula, Dracula+",
    variants: [
      {
        id: "dracula",
        label: "Dracula",
        configName: "Dracula",
        mode: "dark",
        still: `${GHOSTTY_GALLERY_MEDIA}/dracula.webp`,
        palette: {
          bg: "#282a36",
          fg: "#f8f8f2",
          red: "#ff5555",
          green: "#50fa7b",
          yellow: "#f1fa8c",
          blue: "#bd93f9",
          magenta: "#ff79c6",
          cyan: "#8be9fd",
        },
      },
    ],
  },
];

export function singleThemeConfig(name: string) {
  return `theme = ${name}`;
}

export function autoPairConfig(darkName: string, lightName: string) {
  return `theme = dark:${darkName},light:${lightName}`;
}

function CopyButton({ value, label }: { value: string; label: string }) {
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
      <span>
        {status === "copied"
          ? "Copied"
          : status === "error"
            ? "Select to copy"
            : "Copy"}
      </span>
      <span className="sr-only" role="status">
        {status === "copied" ? `Copied ${label}` : ""}
      </span>
    </button>
  );
}

/** Tiny theme-background window with real foreground text and four highlight swatches. */
function ThemeMiniWindow({ palette }: { palette: GhosttyPalette }) {
  const accents = [palette.blue, palette.green, palette.red, palette.yellow];
  return (
    <span
      aria-hidden
      className="flex h-11 w-[68px] shrink-0 flex-col justify-between rounded-lg border border-black/15 px-2 py-1.5 font-mono text-[11px] font-semibold leading-none shadow-2xs"
      style={{ backgroundColor: palette.bg, color: palette.fg }}
    >
      <span className="flex items-center justify-between">
        <span>Aa</span>
        <span style={{ color: palette.cyan }}>$_</span>
      </span>
      <span className="flex gap-1">
        {accents.map((color, index) => (
          <span
            key={index}
            className="h-2 flex-1 rounded-[2px]"
            style={{ backgroundColor: color }}
          />
        ))}
      </span>
    </span>
  );
}

/** Clearly labeled palette preview for top families without filmed Ghostty stills. */
function PaletteTerminalPreview({
  variant,
  compact = false,
}: {
  variant: GhosttyThemeVariant;
  compact?: boolean;
}) {
  const { palette } = variant;
  const swatches = [
    ["Red", palette.red],
    ["Green", palette.green],
    ["Yellow", palette.yellow],
    ["Blue", palette.blue],
    ["Magenta", palette.magenta],
    ["Cyan", palette.cyan],
  ] as const;

  return (
    <div
      className={`flex aspect-[8/5] w-full flex-col justify-between overflow-hidden rounded-xl border border-[var(--b-border-subtle)] font-mono ${
        compact
          ? "p-3 text-[11px] leading-snug"
          : "p-4 text-xs leading-relaxed sm:p-6 sm:text-[13px]"
      }`}
      style={{ backgroundColor: palette.bg, color: palette.fg }}
    >
      <div className="grid gap-2 overflow-hidden">
        <div>
          <span style={{ color: palette.blue }}>~/shop-api</span>{" "}
          <span style={{ color: palette.magenta }}>(main)</span>{" "}
          <span style={{ color: palette.yellow }}>$</span> git status -sb
        </div>
        <div className="grid">
          <span style={{ color: palette.cyan }}>## main</span>
          <span>
            <span style={{ color: palette.green }}>A</span> src/currency.mjs
          </span>
          <span>
            <span style={{ color: palette.red }}> M</span> src/pricing.mjs
          </span>
        </div>
        {!compact && (
          <div className="mt-1 grid">
            <div>
              <span style={{ color: palette.blue }}>~/shop-api</span>{" "}
              <span style={{ color: palette.magenta }}>(main)</span>{" "}
              <span style={{ color: palette.yellow }}>$</span> git diff -U1
              src/pricing.mjs
            </div>
            <span style={{ color: palette.cyan }}>
              @@ -15,4 +15,4 @@ export function calculateOrderTotal(items) {"{"}
            </span>
            <span style={{ color: palette.red }}>
              - const shipping = subtotal &gt;= FREE_SHIPPING ? 0 : STANDARD;
            </span>
            <span style={{ color: palette.green }}>
              + const shipping = discounted &gt;= FREE_SHIPPING ? 0 : STANDARD;
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-current/15 pt-2.5 text-[11px]">
        <span className="opacity-80">
          Built-in palette preview (exact Ghostty colors)
        </span>
        <span className="flex items-center gap-1.5" aria-hidden>
          {swatches.map(([name, color]) => (
            <span
              key={name}
              title={name}
              className="size-3 rounded-[3px] ring-1 ring-black/15"
              style={{ backgroundColor: color }}
            />
          ))}
        </span>
      </div>
    </div>
  );
}

function PreviewCanvas({
  variant,
  compact = false,
}: {
  variant: GhosttyThemeVariant;
  compact?: boolean;
}) {
  if (variant.still) {
    return (
      <img
        src={variant.still}
        loading="lazy"
        width={960}
        height={600}
        decoding="async"
        alt={`Ghostty 1.4.0 running git status and git diff in ${variant.configName}.`}
        className="block aspect-[8/5] h-auto w-full rounded-xl border border-[var(--b-border-subtle)] object-cover"
      />
    );
  }
  return <PaletteTerminalPreview variant={variant} compact={compact} />;
}

export function GhosttyThemeExplorer() {
  const [selectedFamilyIndex, setSelectedFamilyIndex] = useState(0);
  const [variantChoice, setVariantChoice] = useState<string>(
    GHOSTTY_THEME_FAMILIES[0].variants[0].id,
  );
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const family =
    GHOSTTY_THEME_FAMILIES[selectedFamilyIndex] ?? GHOSTTY_THEME_FAMILIES[0];
  const maxShare = GHOSTTY_THEME_FAMILIES[0].share;

  const isPairView = variantChoice === "pair" && family.autoPair !== undefined;
  const activeVariant =
    family.variants.find((item) => item.id === variantChoice) ??
    family.variants[0];

  const pairDark = family.autoPair
    ? (family.variants.find((v) => v.id === family.autoPair?.darkId) ??
      family.variants[0])
    : undefined;
  const pairLight = family.autoPair
    ? (family.variants.find((v) => v.id === family.autoPair?.lightId) ??
      family.variants[0])
    : undefined;

  const activeConfigLine =
    isPairView && pairDark && pairLight
      ? autoPairConfig(pairDark.configName, pairLight.configName)
      : singleThemeConfig(activeVariant.configName);

  const activeLabel =
    isPairView && pairDark && pairLight
      ? `${pairDark.configName} and ${pairLight.configName} auto pair`
      : `${activeVariant.configName} config`;

  function selectFamily(index: number, focusOption = false) {
    const bounded =
      (index + GHOSTTY_THEME_FAMILIES.length) % GHOSTTY_THEME_FAMILIES.length;
    const next = GHOSTTY_THEME_FAMILIES[bounded] ?? GHOSTTY_THEME_FAMILIES[0];
    setSelectedFamilyIndex(bounded);
    setVariantChoice(next.variants[0].id);
    if (focusOption) optionRefs.current[bounded]?.focus();
  }

  function handleListKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      selectFamily(selectedFamilyIndex + 1, true);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      selectFamily(selectedFamilyIndex - 1, true);
    } else if (event.key === "Home") {
      event.preventDefault();
      selectFamily(0, true);
    } else if (event.key === "End") {
      event.preventDefault();
      selectFamily(GHOSTTY_THEME_FAMILIES.length - 1, true);
    }
  }

  const pillBase =
    "cursor-pointer rounded-full border px-2.5 py-1 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2";
  const pillActive =
    "border-[var(--b-text-primary)] bg-[var(--b-text-primary)] text-[var(--b-bg-page)]";
  const pillIdle =
    "border-[var(--b-border-default)] bg-[var(--b-bg-page)] text-[var(--b-text-secondary)] hover:text-[var(--b-text-primary)]";

  return (
    <section
      id="popular-themes"
      aria-label="Most popular Ghostty themes"
      className="grid min-w-0 gap-5"
    >
      <div className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
        <div
          role="listbox"
          aria-label="Most popular Ghostty theme families"
          onKeyDown={handleListKeyDown}
          className="grid min-w-0 gap-1.5"
        >
          {GHOSTTY_THEME_FAMILIES.map((item, index) => {
            const selected = index === selectedFamilyIndex;
            const barPct = Math.max(
              5,
              Math.round((item.share / maxShare) * 100),
            );
            const leadVariant = item.variants[0];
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
                onClick={() => selectFamily(index)}
                className={`flex w-full min-w-0 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 ${
                  selected
                    ? "border-[var(--b-text-primary)] bg-[var(--b-bg-page)] shadow-2xs"
                    : "border-transparent bg-[var(--b-bg-elevated)]/45 hover:border-[var(--b-border-default)] hover:bg-[var(--b-bg-elevated)]/80"
                }`}
              >
                <ThemeMiniWindow palette={leadVariant.palette} />
                <span className="grid min-w-0 flex-1 gap-1.5">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate font-medium text-[var(--b-text-primary)]">
                      {item.family}
                    </span>
                    <span className="shrink-0 text-xs tabular-nums text-[var(--b-text-secondary)]">
                      <strong className="font-semibold text-[var(--b-text-primary)]">
                        {item.share.toFixed(1)}%
                      </strong>{" "}
                      ({item.owners})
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

        <div className="grid min-w-0 gap-4 rounded-2xl border border-[var(--b-border-subtle)] bg-[var(--b-bg-elevated)]/35 p-4 sm:p-5 lg:sticky lg:top-24">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="m-0 text-xl font-semibold tracking-tight sm:text-2xl">
                {isPairView
                  ? `${family.family} dark / light pair`
                  : activeVariant.configName}
              </h2>
              <p className="m-0 mt-0.5 text-sm text-[var(--b-text-secondary)]">
                {family.owners} of {GHOSTTY_DOTFILES_SAMPLE.uniqueOwners} owners
                ({family.share.toFixed(1)}%) ·{" "}
                {activeVariant.still
                  ? "Ghostty 1.4.0 capture"
                  : "Built-in Ghostty palette preview"}
              </p>
            </div>
            {family.variants.length > 1 && (
              <div
                className="flex flex-wrap gap-1.5"
                role="group"
                aria-label={`${family.family} variants`}
              >
                {family.variants.map((variant) => {
                  const active = !isPairView && activeVariant.id === variant.id;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setVariantChoice(variant.id)}
                      className={`${pillBase} ${active ? pillActive : pillIdle}`}
                    >
                      {variant.label}
                    </button>
                  );
                })}
                {family.autoPair && (
                  <button
                    type="button"
                    aria-pressed={isPairView}
                    onClick={() => setVariantChoice("pair")}
                    className={`${pillBase} ${isPairView ? pillActive : pillIdle}`}
                  >
                    Dark + Light
                  </button>
                )}
              </div>
            )}
          </div>

          {isPairView && pairDark && pairLight ? (
            <div className="grid min-w-0 gap-3 sm:grid-cols-2">
              <figure className="m-0 grid gap-1.5">
                <PreviewCanvas variant={pairDark} compact />
                <figcaption className="text-xs text-[var(--b-text-secondary)]">
                  Dark: <code>{pairDark.configName}</code>
                </figcaption>
              </figure>
              <figure className="m-0 grid gap-1.5">
                <PreviewCanvas variant={pairLight} compact />
                <figcaption className="text-xs text-[var(--b-text-secondary)]">
                  Light: <code>{pairLight.configName}</code>
                </figcaption>
              </figure>
            </div>
          ) : (
            <PreviewCanvas variant={activeVariant} />
          )}

          <p className="m-0 text-sm text-[var(--b-text-secondary)]">
            {family.summary}
          </p>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--b-border-subtle)] bg-[var(--b-bg-page)] px-3.5 py-2.5">
            <code className="min-w-0 overflow-x-auto text-xs sm:text-sm">
              {activeConfigLine}
            </code>
            <CopyButton value={activeConfigLine} label={activeLabel} />
          </div>

          <p className="m-0 text-xs text-[var(--b-text-secondary)]">
            Observed built-in variants: {family.observedVariants}.
          </p>
        </div>
      </div>

      <details className="rounded-xl border border-[var(--b-border-subtle)] px-4 py-3 text-sm text-[var(--b-text-secondary)]">
        <summary className="cursor-pointer font-medium text-[var(--b-text-primary)]">
          Methodology and sample limits (n = 701 unique GitHub owners)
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
            {GHOSTTY_DOTFILES_SAMPLE.dawnPairOwners} owners). Public GitHub
            dotfiles skew toward developers who customize and publish configs
            rather than people who keep Ghostty’s default appearance.
          </p>
        </div>
      </details>
    </section>
  );
}
