// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import {
  GHOSTTY_DOTFILES_SAMPLE,
  GHOSTTY_PAIR_MATES,
  GHOSTTY_THEME_DEFAULT_COUNT,
  GHOSTTY_THEME_VARIANTS,
  type GhosttyPalette,
  type GhosttyThemePreview,
  type GhosttyThemeVariant,
} from "./ghostty-themes-data";
import {
  ThemeExplorer,
  type ThemeExplorerItem,
  type ThemeExplorerPreview,
} from "./theme-explorer";

export {
  GHOSTTY_DOTFILES_SAMPLE,
  GHOSTTY_THEME_DEFAULT_COUNT,
  GHOSTTY_THEME_VARIANTS,
  type GhosttyPalette,
  type GhosttyThemePreview,
  type GhosttyThemeVariant,
};

export function singleThemeConfig(name: string) {
  return `theme = ${name}`;
}

export function autoPairConfig(darkName: string, lightName: string) {
  return `theme = dark:${darkName},light:${lightName}`;
}

function toExplorerPreview(variant: GhosttyThemePreview): ThemeExplorerPreview {
  return {
    name: variant.configName,
    mode: variant.mode,
    still: variant.still,
    stillAlt: `Ghostty 1.4.0 running git status and git diff in ${variant.configName}.`,
    stillWidth: 960,
    stillHeight: 600,
    palette: variant.palette,
  };
}

const PREVIEW_BY_NAME = new Map<string, ThemeExplorerPreview>([
  ...GHOSTTY_THEME_VARIANTS.map(
    (item) =>
      [item.configName, toExplorerPreview(item)] as readonly [
        string,
        ThemeExplorerPreview,
      ],
  ),
  ...Object.entries(GHOSTTY_PAIR_MATES).map(
    ([name, mate]) =>
      [name, toExplorerPreview(mate)] as readonly [
        string,
        ThemeExplorerPreview,
      ],
  ),
]);

function toExplorerItem(item: GhosttyThemeVariant): ThemeExplorerItem {
  const darkMate = item.autoPair
    ? PREVIEW_BY_NAME.get(item.autoPair.dark)
    : undefined;
  const lightMate = item.autoPair
    ? PREVIEW_BY_NAME.get(item.autoPair.light)
    : undefined;
  const autoPair =
    darkMate && lightMate
      ? {
          dark: darkMate,
          light: lightMate,
          configText: autoPairConfig(darkMate.name, lightMate.name),
          copyLabel: autoPairConfig(darkMate.name, lightMate.name),
          sourceLabel:
            darkMate.still && lightMate.still
              ? "Ghostty 1.4.0 captures"
              : "Built-in Ghostty palettes",
          helpText: `Auto-switch follows your OS appearance: Ghostty switches between ${darkMate.name} and ${lightMate.name} automatically whenever macOS or your desktop changes between dark and light mode.`,
        }
      : undefined;

  return {
    ...toExplorerPreview(item),
    id: item.id,
    count: item.owners,
    share: item.share,
    configText: singleThemeConfig(item.configName),
    copyLabel: singleThemeConfig(item.configName),
    sourceLabel: item.still
      ? "Ghostty 1.4.0 capture"
      : "Built-in Ghostty palette",
    helpText: autoPair
      ? `Choose Auto dark + light above to follow your OS appearance automatically (${autoPair.dark.name} in dark mode, ${autoPair.light.name} in light mode).`
      : "Paste into config.ghostty and reload Ghostty to apply. Pair any dark and light theme with dark:Name,light:Name to follow your OS appearance automatically.",
    autoPair,
  };
}

const [FIRST_GHOSTTY_VARIANT, ...REST_GHOSTTY_VARIANTS] =
  GHOSTTY_THEME_VARIANTS;

const GHOSTTY_EXPLORER_ITEMS: readonly [
  ThemeExplorerItem,
  ...ThemeExplorerItem[],
] = [
  toExplorerItem(FIRST_GHOSTTY_VARIANT),
  ...REST_GHOSTTY_VARIANTS.map(toExplorerItem),
];

/** Real-palette Ghostty preview matching the exact ~/shop-api capture scene and official ANSI colors. */
function PaletteTerminalPreview({
  preview,
  compact,
}: {
  preview: ThemeExplorerPreview;
  compact: boolean;
}) {
  const { palette } = preview;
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
          : "p-4 text-xs leading-relaxed sm:p-5 sm:text-[13px]"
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
          <span>
            ## <span style={{ color: palette.green }}>main</span>
          </span>
          <span>
            <span style={{ color: palette.green }}>A</span>
            {"  src/currency.mjs"}
          </span>
          <span>
            {" "}
            <span style={{ color: palette.red }}>M</span> src/pricing.mjs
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
            <span className="font-semibold">--- a/src/pricing.mjs</span>
            <span className="font-semibold">+++ b/src/pricing.mjs</span>
            <span className="truncate">
              <span style={{ color: palette.cyan }}>@@ -15,4 +15,4 @@</span>{" "}
              export function calculateOrderTotal(items, coupon = null) {"{"}
            </span>
            <span className="truncate" style={{ color: palette.red }}>
              - const shipping = subtotal &gt;= FREE_SHIPPING ? 0 : STANDARD;
            </span>
            <span className="truncate" style={{ color: palette.green }}>
              + const shipping = discounted &gt;= FREE_SHIPPING ? 0 : STANDARD;
            </span>
            <div className="mt-1.5 flex items-center gap-1">
              <span style={{ color: palette.blue }}>~/shop-api</span>
              <span style={{ color: palette.magenta }}>(main)</span>
              <span style={{ color: palette.yellow }}>$</span>
              <span
                aria-hidden
                className="inline-block h-3.5 w-2 align-middle"
                style={{ backgroundColor: palette.cursor }}
              />
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-current/15 pt-2 text-[11px]">
        <span className="opacity-80">
          Built-in Ghostty palette preview (official theme colors)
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

export function GhosttyThemeExplorer() {
  return (
    <ThemeExplorer
      id="popular-themes"
      ariaLabel="Most popular built-in Ghostty themes"
      listAriaLabel="Most popular Ghostty theme variants"
      items={GHOSTTY_EXPLORER_ITEMS}
      initialCount={GHOSTTY_THEME_DEFAULT_COUNT}
      totalSample={GHOSTTY_DOTFILES_SAMPLE.uniqueOwners}
      countUnit="sampled owner configs"
      miniWindowGlyph="$_"
      expandLabel={(total) =>
        `Show all ${total} built-in themes (${GHOSTTY_DOTFILES_SAMPLE.minListedOwners}+ configs)`
      }
      collapseLabel={(initial) => `Show top ${initial} themes`}
      renderPalettePreview={(preview, compact) => (
        <PaletteTerminalPreview preview={preview} compact={compact} />
      )}
      methodologyTitle={`Methodology and sample limits (n = ${GHOSTTY_DOTFILES_SAMPLE.uniqueOwners} unique GitHub owners)`}
      methodologyBody={
        <>
          <p className="m-0">
            We queried GitHub Code Search for{" "}
            <code>filename:config path:ghostty "theme ="</code> on{" "}
            {GHOSTTY_DOTFILES_SAMPLE.checkedDate} (
            {GHOSTTY_DOTFILES_SAMPLE.corpusFiles.toLocaleString()} matching
            public files; GitHub returns up to{" "}
            {GHOSTTY_DOTFILES_SAMPLE.sampledFiles.toLocaleString()} files per
            query). Stripping commented <code># theme =</code> lines and empty
            values left {GHOSTTY_DOTFILES_SAMPLE.activeFiles} configs,
            deduplicated to one config per unique GitHub owner (
            {GHOSTTY_DOTFILES_SAMPLE.uniqueOwners} owners; no usernames or
            repository URLs are published). When a config contained multiple
            uncommented <code>theme =</code> lines, we kept the last uncommented
            line to match Ghostty’s own precedence.
          </p>
          <p className="m-0">
            Each row counts unique owners whose final uncommented{" "}
            <code>theme =</code> line names that built-in variant, either
            directly or inside a <code>dark:...,light:...</code> OS auto-switch
            pair (configured in {GHOSTTY_DOTFILES_SAMPLE.autoPairOwners} of{" "}
            {GHOSTTY_DOTFILES_SAMPLE.uniqueOwners} sampled configs,{" "}
            {GHOSTTY_DOTFILES_SAMPLE.autoPairShare.toFixed(1)}%). Case
            differences and custom theme filenames matching an upstream built-in
            name (such as <code>catppuccin-mocha.conf</code> or{" "}
            <code>tokyonight_night</code>) are grouped with that built-in name
            by filename only; a custom file can still override colors and does
            not guarantee the exact built-in palette.
          </p>
          <p className="m-0">
            Across the sample, {GHOSTTY_DOTFILES_SAMPLE.ownersWithBuiltin} of{" "}
            {GHOSTTY_DOTFILES_SAMPLE.uniqueOwners} owner configs match{" "}
            {GHOSTTY_DOTFILES_SAMPLE.distinctBuiltins} distinct built-in Ghostty
            theme names; expanding the list shows all{" "}
            {GHOSTTY_DOTFILES_SAMPLE.listedBuiltins} built-in variants appearing
            in {GHOSTTY_DOTFILES_SAMPLE.minListedOwners} or more sampled
            configs. The remaining{" "}
            {GHOSTTY_DOTFILES_SAMPLE.uniqueOwners -
              GHOSTTY_DOTFILES_SAMPLE.ownersWithBuiltin}{" "}
            owner configs reference other custom or generated theme names. A
            public config on GitHub only records what was committed, not active
            daily terminal usage, and public dotfiles skew toward developers who
            customize and publish configs rather than people who keep Ghostty’s
            default appearance.
          </p>
        </>
      }
    />
  );
}
