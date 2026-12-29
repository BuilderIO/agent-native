import { useT } from "@agent-native/core/client/i18n";
import { useMemo } from "react";

import {
  GHOSTTY_DOTFILES_SAMPLE,
  GHOSTTY_PAIR_MATES,
  GHOSTTY_THEME_DEFAULT_COUNT,
  GHOSTTY_THEME_VARIANTS,
  type GhosttyPalette,
  type GhosttyThemePreview,
  type GhosttyThemeVariant,
} from "./ghostty-themes-data";
import { GuideInstructions as Text } from "./guide-instructions";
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

function buildItems(t: ReturnType<typeof useT>) {
  function toExplorerPreview(
    variant: GhosttyThemePreview,
  ): ThemeExplorerPreview {
    return {
      name: variant.configName,
      mode: variant.mode,
      still: variant.still,
      stillAlt: t("store.howto.ghosttyThemes.preview", {
        name: variant.configName,
      }),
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
                ? t("store.howto.ghosttyThemes.captures")
                : t("store.howto.ghosttyThemes.palettes"),
            helpText: t("store.howto.ghosttyThemes.autoHelp", {
              dark: darkMate.name,
              light: lightMate.name,
            }),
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
        ? t("store.howto.ghosttyThemes.capture")
        : t("store.howto.ghosttyThemes.palette"),
      helpText: autoPair
        ? t("store.howto.ghosttyThemes.pairHelp", {
            auto: t("store.howto.ghosttyThemes.auto"),
            dark: autoPair.dark.name,
            light: autoPair.light.name,
          })
        : t("store.howto.ghosttyThemes.singleHelp"),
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

  return GHOSTTY_EXPLORER_ITEMS;
}
const terminalPath = "~/shop-api";
/** Real-palette Ghostty preview matching the exact ~/shop-api capture scene and official ANSI colors. */
function PaletteTerminalPreview({
  preview,
  compact,
}: {
  preview: ThemeExplorerPreview;
  compact: boolean;
}) {
  const t = useT();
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
      <div dir="ltr" className="grid gap-2 overflow-hidden">
        <div>
          <span style={{ color: palette.blue }}>{terminalPath}</span>{" "}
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
              <span style={{ color: palette.blue }}>{terminalPath}</span>{" "}
              <span style={{ color: palette.magenta }}>(main)</span>{" "}
              <span style={{ color: palette.yellow }}>$</span>
              {" git diff -U1 src/pricing.mjs"}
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
              <span style={{ color: palette.blue }}>{terminalPath}</span>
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
          {t("store.howto.ghosttyThemes.colors")}
        </span>
        <span className="flex items-center gap-1.5" aria-hidden>
          {swatches.map(([name, color]) => (
            <span
              key={name}
              title={color}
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
  const t = useT();
  const items = useMemo(() => buildItems(t), [t]);
  return (
    <ThemeExplorer
      id="popular-themes"
      ariaLabel={t("store.howto.ghosttyThemes.gallery")}
      listAriaLabel={t("store.howto.ghosttyThemes.variants")}
      items={items}
      labels={{
        light: t("store.howto.ghosttyThemes.light"),
        dark: t("store.howto.ghosttyThemes.dark"),
        lightTheme: t("store.howto.ghosttyThemes.lightTheme"),
        darkTheme: t("store.howto.ghosttyThemes.darkTheme"),
        mode: t("store.howto.ghosttyThemes.mode"),
        single: t("store.howto.ghosttyThemes.single"),
        auto: t("store.howto.ghosttyThemes.auto"),
        follows: t("store.howto.ghosttyThemes.follows"),
        share: (count, total) =>
          t("store.howto.ghosttyThemes.share", { count, total }),
        copy: (name) => t("store.howto.ghosttyThemes.copy", { name }),
        copied: (name) => t("store.howto.ghosttyThemes.copied", { name }),
        error: (name) => t("store.howto.ghosttyThemes.error", { name }),
      }}
      initialCount={GHOSTTY_THEME_DEFAULT_COUNT}
      totalSample={GHOSTTY_DOTFILES_SAMPLE.uniqueOwners}
      miniWindowGlyph="$_"
      expandLabel={(total) =>
        t("store.howto.ghosttyThemes.expand", {
          total,
          min: GHOSTTY_DOTFILES_SAMPLE.minListedOwners,
        })
      }
      collapseLabel={(total) =>
        t("store.howto.ghosttyThemes.collapse", { total })
      }
      renderPalettePreview={(preview, compact) => (
        <PaletteTerminalPreview preview={preview} compact={compact} />
      )}
      methodologyTitle={t("store.howto.ghosttyThemes.method")}
      methodologyBody={
        <>
          <Text text={t("store.howto.ghosttyThemes.search")} />
          <Text text={t("store.howto.ghosttyThemes.count")} />
          <Text text={t("store.howto.ghosttyThemes.limits")} />
        </>
      }
    />
  );
}
