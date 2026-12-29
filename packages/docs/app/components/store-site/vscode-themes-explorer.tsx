// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import {
  ThemeExplorer,
  type ThemeExplorerItem,
  type ThemeExplorerPreview,
} from "./theme-explorer";
import {
  MARKETPLACE_TOP_COLOR_EXTENSIONS,
  VSCODE_CONFIG_SAMPLE,
  VSCODE_GALLERY_MEDIA,
  VSCODE_THEME_DEFAULT_COUNT,
  VSCODE_THEME_VARIANTS,
  type VsCodeCodeColors,
  type VsCodeThemeVariant,
} from "./vscode-themes-data";

export {
  MARKETPLACE_TOP_COLOR_EXTENSIONS,
  VSCODE_CONFIG_SAMPLE,
  VSCODE_GALLERY_MEDIA,
  VSCODE_THEME_DEFAULT_COUNT,
  VSCODE_THEME_VARIANTS,
  type VsCodeCodeColors,
  type VsCodeThemeVariant,
};

export function vsCodeThemeSetting(name: string) {
  return `"workbench.colorTheme": "${name}"`;
}

export function vsCodeInstallCommand(extensionId: string) {
  return `code --install-extension ${extensionId}`;
}

export function vsCodeMarketplaceUrl(extensionId: string) {
  return `https://marketplace.visualstudio.com/items?itemName=${encodeURIComponent(extensionId)}`;
}

const VARIANT_BY_NAME = new Map<string, VsCodeThemeVariant>(
  VSCODE_THEME_VARIANTS.map((item) => [item.settingName, item]),
);

function toExplorerItem(item: VsCodeThemeVariant): ThemeExplorerItem {
  const origin = item.builtin
    ? "Built-in"
    : `Extension (${item.extensionId ?? "Marketplace"})`;
  const mediaLabel = item.still
    ? `VS Code ${VSCODE_CONFIG_SAMPLE.vsCodeVersion} capture`
    : "Official theme palette";
  const baseHelp = item.builtin
    ? "Built into VS Code. Press Command+K Command+T (Ctrl+K Ctrl+T) or paste into settings.json to apply."
    : `Install ${item.extensionId} via Extensions (Command+Shift+X / Ctrl+Shift+X), the VS Marketplace link, or the command above, then add the settings.json line.`;

  return {
    id: item.id,
    name: item.settingName,
    mode: item.mode,
    count: item.owners,
    share: item.share,
    configText: vsCodeThemeSetting(item.settingName),
    copyLabel: vsCodeThemeSetting(item.settingName),
    sourceLabel: `${origin} · ${mediaLabel}`,
    helpText: item.aliasNote ? `${baseHelp} ${item.aliasNote}` : baseHelp,
    ...(item.extensionId
      ? {
          actionLink: {
            href: vsCodeMarketplaceUrl(item.extensionId),
            label: "VS Marketplace",
          },
          installCommand: {
            text: vsCodeInstallCommand(item.extensionId),
            copyLabel: vsCodeInstallCommand(item.extensionId),
          },
        }
      : {}),
    ...(item.still
      ? {
          still: item.still,
          stillAlt: `VS Code ${VSCODE_CONFIG_SAMPLE.vsCodeVersion} showing src/pricing.ts TypeScript code and inline Git diff in ${item.settingName}.`,
          stillWidth: 1280,
          stillHeight: 800,
        }
      : {}),
    palette: item.palette,
  };
}

const [FIRST_VSCODE_VARIANT, ...REST_VSCODE_VARIANTS] = VSCODE_THEME_VARIANTS;

const VSCODE_EXPLORER_ITEMS: readonly [
  ThemeExplorerItem,
  ...ThemeExplorerItem[],
] = [
  toExplorerItem(FIRST_VSCODE_VARIANT),
  ...REST_VSCODE_VARIANTS.map(toExplorerItem),
];

function PaletteEditorPreview({
  preview,
  compact,
}: {
  preview: ThemeExplorerPreview;
  compact: boolean;
}) {
  const variant = VARIANT_BY_NAME.get(preview.name);
  const { palette } = preview;
  const code = variant?.codeColors ?? {
    keyword: palette.magenta,
    string: palette.green,
    func: palette.yellow,
    type: palette.cyan,
    comment: palette.fg,
  };
  const swatches = [
    ["Background", palette.bg],
    ["Foreground", palette.fg],
    ["Keyword", code.keyword],
    ["String", code.string],
    ["Function", code.func],
    ["Type", code.type],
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
      <div className="grid gap-1.5 overflow-hidden">
        <div className="flex items-center justify-between border-b border-current/15 pb-1.5 text-[11px] opacity-75">
          <span>src/pricing.ts (Working Tree)</span>
          <span>TypeScript</span>
        </div>
        <div className="grid gap-0.5 pt-1">
          <span className="truncate">
            <span style={{ color: code.keyword }}>export interface</span>{" "}
            <span style={{ color: code.type }}>Quote</span> {"{"} subtotal:{" "}
            <span style={{ color: code.type }}>number</span>; total:{" "}
            <span style={{ color: code.type }}>string</span>; {"}"}
          </span>
          <span className="truncate" style={{ color: code.comment }}>
            // Calculate totals before tax with clamped promo percentage
          </span>
          <span className="truncate">
            <span style={{ color: code.keyword }}>export function</span>{" "}
            <span style={{ color: code.func }}>calculateQuote</span>
            (items, promoPct = 0, currency ={" "}
            <span style={{ color: code.string }}>&quot;USD&quot;</span>) {"{"}
          </span>
          {!compact && (
            <>
              <span
                className="truncate rounded px-1.5 py-0.5"
                style={{
                  backgroundColor: `${palette.green}22`,
                  color: palette.fg,
                }}
              >
                <span style={{ color: palette.green }}>+</span>{" "}
                <span style={{ color: code.keyword }}>const</span> safePromo ={" "}
                <span style={{ color: code.type }}>Math</span>.
                <span style={{ color: code.func }}>min</span>(100,{" "}
                <span style={{ color: code.type }}>Math</span>.
                <span style={{ color: code.func }}>max</span>(0, promoPct));
              </span>
              <span
                className="truncate rounded px-1.5 py-0.5"
                style={{
                  backgroundColor: `${palette.red}22`,
                  color: palette.fg,
                }}
              >
                <span style={{ color: palette.red }}>-</span>{" "}
                <span style={{ color: code.keyword }}>const</span> shipping =
                subtotal &gt;= FREE_SHIPPING_CENTS ? 0 : STANDARD;
              </span>
              <span
                className="truncate rounded px-1.5 py-0.5"
                style={{
                  backgroundColor: `${palette.green}22`,
                  color: palette.fg,
                }}
              >
                <span style={{ color: palette.green }}>+</span>{" "}
                <span style={{ color: code.keyword }}>const</span> shipping =
                net &gt;= FREE_SHIPPING_CENTS ? 0 : STANDARD;
              </span>
            </>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-current/15 pt-2 text-[11px]">
        <span className="opacity-80">
          Verified theme palette preview (exact theme JSON colors)
        </span>
        <span className="flex items-center gap-1.5" aria-hidden>
          {swatches.map(([label, color]) => (
            <span
              key={label}
              title={label}
              className="size-3 rounded-[3px] ring-1 ring-black/15"
              style={{ backgroundColor: color }}
            />
          ))}
        </span>
      </div>
    </div>
  );
}

export function VsCodeThemeExplorer() {
  return (
    <ThemeExplorer
      id="popular-themes"
      ariaLabel="Most common VS Code themes in 654 public VS Code configs"
      listAriaLabel="Most common VS Code theme variants"
      items={VSCODE_EXPLORER_ITEMS}
      initialCount={VSCODE_THEME_DEFAULT_COUNT}
      totalSample={VSCODE_CONFIG_SAMPLE.uniqueOwners}
      countUnit="public VS Code configs"
      miniWindowGlyph="{}"
      renderPalettePreview={(preview, compact) => (
        <PaletteEditorPreview preview={preview} compact={compact} />
      )}
      methodologyTitle={`Methodology, sample limits, and Marketplace install totals (n = ${VSCODE_CONFIG_SAMPLE.uniqueOwners} public VS Code configs)`}
      methodologyBody={
        <>
          <p className="m-0">
            We queried GitHub Code Search for{" "}
            <code>&quot;workbench.colorTheme&quot; filename:settings.json</code>{" "}
            on {VSCODE_CONFIG_SAMPLE.checkedDate} (
            {VSCODE_CONFIG_SAMPLE.corpusFiles.toLocaleString()} matching public
            files; GitHub caps code search at{" "}
            {VSCODE_CONFIG_SAMPLE.sampledFiles.toLocaleString()}{" "}
            relevance-ordered files per query, which is nonrandom). We stripped
            JSONC comments, removed {VSCODE_CONFIG_SAMPLE.excludedOtherEditors}{" "}
            configs tied to VS Code forks (Cursor, Windsurf, or VSCodium paths
            or <code>cursor.*</code>/<code>windsurf.*</code> keys), and
            deduplicated the remaining {VSCODE_CONFIG_SAMPLE.validFiles} files (
            {VSCODE_CONFIG_SAMPLE.userOrDotfilesFiles} user/dotfiles and{" "}
            {VSCODE_CONFIG_SAMPLE.workspaceFiles} repository{" "}
            <code>.vscode/settings.json</code> files) to one config per unique
            GitHub owner ({VSCODE_CONFIG_SAMPLE.uniqueOwners} owners, preferring
            user dotfiles over workspace files; no usernames or repository URLs
            are published).
          </p>
          <p className="m-0">
            <strong>Verified renames and aliases only:</strong> We verified
            built-in theme IDs directly inside VS Code{" "}
            {VSCODE_CONFIG_SAMPLE.vsCodeVersion} (
            <code>theme-defaults/package.json</code>) and grouped only confirmed
            built-in aliases under their current setting names:{" "}
            <code>Dark+</code> (56 legacy <code>Default Dark+</code> + 10{" "}
            <code>Dark+</code> = 66), <code>Dark Modern</code> (37 legacy{" "}
            <code>Default Dark Modern</code> + 15 <code>Dark Modern</code> =
            52), <code>Light+</code> (14 legacy <code>Default Light+</code>),
            and <code>Light Modern</code> (8 legacy{" "}
            <code>Default Light Modern</code> + 1 <code>Light Modern</code> =
            9). We also verified the official{" "}
            <code>dracula-theme.theme-dracula</code> v2.25 rename (commit{" "}
            <code>ca5a2c45</code>, July 2024), which renamed{" "}
            <code>Dracula</code> to <code>Dracula Theme</code> and{" "}
            <code>Dracula Soft</code> to <code>Dracula Theme Soft</code>: we
            grouped legacy <code>Dracula</code> (
            {VSCODE_CONFIG_SAMPLE.legacyDraculaCount}) +{" "}
            <code>Dracula Theme</code> (9) = 29 configs under{" "}
            <code>Dracula Theme</code>, while keeping{" "}
            <code>Dracula Theme Soft</code> (
            {VSCODE_CONFIG_SAMPLE.legacyDraculaSoftCount} configs using legacy{" "}
            <code>Dracula Soft</code>) as its own distinct variant. Deprecated
            or invalid strings (such as deprecated{" "}
            <code>Material Theme Darker</code>, <code>undefined</code>, and
            template variables) are excluded from the ranked list.
          </p>
          <p className="m-0">
            <strong>Public configs vs. installs (and sampling limits):</strong>{" "}
            Committed <code>settings.json</code> files are public config
            snapshots, not live usage telemetry. Because GitHub’s 1,000-file
            search cap is nonrandom and {VSCODE_CONFIG_SAMPLE.workspaceFiles} of
            the {VSCODE_CONFIG_SAMPLE.validFiles} valid files are repository{" "}
            <code>.vscode/settings.json</code> workspace configs (which can
            reflect starter templates or copied boilerplate rather than personal
            preferences), counts are directional rather than a random census.
            Public configs also skew toward developers who version-control
            dotfiles, may still include generic root <code>settings.json</code>{" "}
            files shared with VS Code forks, and under-count people who keep VS
            Code’s default theme without writing{" "}
            <code>workbench.colorTheme</code>. Conversely, Marketplace install
            counts measure cumulative lifetime downloads of an extension pack
            since launch, omit built-in themes completely, inflate bundled
            dependencies (<code>ms-vscode.cpptools-themes</code> has 62.7M
            installs from the C/C++ pack) and icon packs (
            <code>PKief.material-icon-theme</code> at 36.6M;{" "}
            <code>vscode-icons</code> at 25.0M), and never show which individual
            variant inside a pack someone selected.
          </p>
          <div className="overflow-x-auto pt-1">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--b-border-subtle)] text-[var(--b-text-primary)]">
                  <th className="py-1.5 pe-3 font-semibold">Extension pack</th>
                  <th className="py-1.5 pe-3 font-semibold">VS Marketplace</th>
                  <th className="py-1.5 pe-3 font-semibold">Open VSX</th>
                  <th className="py-1.5 pe-3 font-semibold">Updated</th>
                  <th className="py-1.5 font-semibold">Notes</th>
                </tr>
              </thead>
              <tbody>
                {MARKETPLACE_TOP_COLOR_EXTENSIONS.map((ext) => (
                  <tr
                    key={ext.id}
                    className="border-b border-[var(--b-border-subtle)]/60 align-top"
                  >
                    <td className="py-1.5 pe-3">
                      <span className="font-medium text-[var(--b-text-primary)]">
                        {ext.name}
                      </span>{" "}
                      <code className="text-[11px]">{ext.id}</code>
                    </td>
                    <td className="py-1.5 pe-3 tabular-nums">
                      {ext.marketplaceInstalls}
                    </td>
                    <td className="py-1.5 pe-3 tabular-nums">
                      {ext.openVsxDownloads}
                    </td>
                    <td className="py-1.5 pe-3 whitespace-nowrap">
                      {ext.lastUpdated}
                    </td>
                    <td className="py-1.5">{ext.note ?? "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      }
    />
  );
}
