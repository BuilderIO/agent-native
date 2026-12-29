// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { useLoaderData } from "react-router";

import { ModRows } from "../components/store-site/store-mod-rows";
import {
  isReleasedMod,
  modsForApp,
} from "../components/store-site/store-mods-data";
import { StoreActions } from "../components/store-site/store-open";
import {
  FurtherReading,
  TaskCode,
  TaskGuide,
  TaskHero,
  TaskStep,
} from "../components/store-site/task-guide";
import { vsCodeThemesGuide } from "../components/store-site/task-pages";
import {
  VSCODE_CONFIG_SAMPLE,
  VSCODE_GALLERY_MEDIA,
  VsCodeThemeExplorer,
  vsCodeMarketplaceUrl,
} from "../components/store-site/vscode-themes-explorer";

export { storePageLoader as loader } from "../components/store-site/store-site-flag";

export const meta = () => [
  { title: vsCodeThemesGuide.title + " | Agent-Native" },
  { name: "description", content: vsCodeThemesGuide.description },
];

const highlightedModIds = new Set([
  "code-server-vertical-tabs",
  "code-server-modern-workbench",
]);

const extraVsCodeMods = modsForApp("code-server").filter(
  (mod) => isReleasedMod(mod) && !highlightedModIds.has(mod.id),
);

interface EditorialPick {
  label: string;
  theme: string;
  settingLabel: string;
  setting: string;
  extensionId?: string;
  reason: string;
  lightStill?: {
    src: string;
    alt: string;
    caption: string;
  };
}

const EDITORIAL_PICKS: readonly EditorialPick[] = [
  {
    label: "Best dark and light pair",
    theme: "Catppuccin Mocha + Catppuccin Latte",
    settingLabel: "Extension ID",
    setting: "Catppuccin.catppuccin-vsc",
    extensionId: "Catppuccin.catppuccin-vsc",
    reason:
      "Muted pastel tokens stay distinct across both deleted red and added green diff lines in our fresh-window VS Code 1.151.1 captures. Maintained in 2026 and published on both VS Marketplace and Open VSX.",
    lightStill: {
      src: `${VSCODE_GALLERY_MEDIA}/catppuccin-latte.webp`,
      alt: "VS Code 1.151.1 showing src/pricing.ts TypeScript code and inline Git diff in Catppuccin Latte.",
      caption:
        "Catppuccin Latte (light companion in Catppuccin.catppuccin-vsc)",
    },
  },
  {
    label: "Best match for GitHub web reviews",
    theme: "GitHub Dark Default + GitHub Light Default",
    settingLabel: "Extension ID",
    setting: "GitHub.github-vscode-theme",
    extensionId: "GitHub.github-vscode-theme",
    reason:
      "Mirrors GitHub.com’s default dark (#0d1117) and light (#ffffff) code views directly, with coral keywords, blue identifiers, lavender functions, and neutral gray comments (#9198a1) that stay crisp across red and green diff lines. Prefer GitHub Dark Dimmed (#212830) from the same pack for a softer dark canvas. Updated December 2026 and published on Open VSX.",
    lightStill: {
      src: `${VSCODE_GALLERY_MEDIA}/github-light-default.webp`,
      alt: "VS Code 1.151.1 showing src/pricing.ts TypeScript code and inline Git diff in GitHub Light Default.",
      caption:
        "GitHub Light Default (light companion in GitHub.github-vscode-theme)",
    },
  },
  {
    label: "Best built-in dark theme",
    theme: "Dark Modern",
    settingLabel: "Built-in setting",
    setting: '"workbench.colorTheme": "Dark Modern"',
    reason:
      "Ships built into VS Code with neutral dark chrome and clear separation between turquoise types, amber functions, and inline red/green Git diff lines, without installing an extension.",
  },
  {
    label: "Best low-glare classic dark",
    theme: "One Dark Pro",
    settingLabel: "Extension ID",
    setting: "zhuangtongfa.Material-theme",
    extensionId: "zhuangtongfa.Material-theme",
    reason:
      "Uses a neutral slate background (#282c34) instead of near-black, keeps salmon variables, violet keywords, blue functions, and inline diff hunks visually distinct, stays actively maintained (November 2026), and leads color theme downloads on Open VSX.",
  },
  {
    label: "Best deep-indigo dark",
    theme: "Tokyo Night",
    settingLabel: "Extension ID",
    setting: "enkia.tokyo-night",
    extensionId: "enkia.tokyo-night",
    reason:
      "Pairs a deep indigo canvas with crisp lavender keywords, sky-blue functions, and cyan types that stay easy to separate inside inline Git diffs in our VS Code 1.151.1 capture, and bundles Tokyo Night Light for daytime switching.",
  },
  {
    label: "Best warm daylight theme",
    theme: "Solarized Light",
    settingLabel: "Built-in setting",
    setting: '"workbench.colorTheme": "Solarized Light"',
    reason:
      "Built into VS Code with a warm parchment canvas (#fdf6e3) that avoids pure-white glare in bright rooms while keeping green additions and red deletions distinct. Pick Light Modern instead if you prefer a neutral white built-in editor.",
  },
];

const applyRow =
  "grid min-w-0 items-start gap-6 border-t border-[var(--b-border-subtle)] py-7 md:grid-cols-2 md:gap-10";

export default function Page() {
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <TaskHero app="vs-code" title={vsCodeThemesGuide.title}>
        <p>
          See which themes are{" "}
          <strong>
            most common in {VSCODE_CONFIG_SAMPLE.uniqueOwners} public VS Code
            configs
          </strong>{" "}
          on GitHub, captured inside fresh VS Code{" "}
          {VSCODE_CONFIG_SAMPLE.vsCodeVersion} windows on the same TypeScript
          file and inline Git diff. Click any dark or light theme on the left,
          or use the arrow keys, to inspect it and copy its{" "}
          <code>workbench.colorTheme</code> line.
        </p>
        <p className="text-base text-[var(--b-text-secondary)]">
          Public config snapshots are not live usage telemetry, and Marketplace
          install totals measure lifetime downloads of whole extension packs
          rather than individual built-in or third-party variants. Full sampling
          limits and extension pack totals are in the methodology note below.
        </p>
      </TaskHero>

      <VsCodeThemeExplorer />

      <section
        id="picks"
        aria-labelledby="picks-heading"
        className="mt-10 grid min-w-0 gap-5 border-t border-[var(--b-border-subtle)] pt-8"
      >
        <div className="grid max-w-[74ch] gap-2">
          <h2
            id="picks-heading"
            className="m-0 text-2xl font-semibold tracking-tight"
          >
            Editorial picks by workflow
          </h2>
          <p className="m-0 text-[var(--b-text-secondary)]">
            Every pick below was judged on our fresh-window VS Code{" "}
            {VSCODE_CONFIG_SAMPLE.vsCodeVersion} captures of the same TypeScript
            diff, plus four verifiable checks: whether syntax stays distinct on
            red/green diff backgrounds, whether a matching light/dark companion
            exists, how recently the extension was updated, and whether it runs
            without license nags.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {EDITORIAL_PICKS.map((pick) => (
            <div
              key={pick.theme}
              className="grid content-start gap-2.5 rounded-xl border border-[var(--b-border-subtle)] bg-[var(--b-bg-elevated)]/30 p-4"
            >
              <span className="text-xs font-medium uppercase tracking-wide text-[var(--b-text-secondary)]">
                {pick.label}
              </span>
              <h3 className="m-0 text-lg font-semibold tracking-tight">
                {pick.theme}
              </h3>
              <p className="m-0 text-sm leading-relaxed text-[var(--b-text-secondary)]">
                {pick.reason}
              </p>
              {pick.lightStill && (
                <figure className="m-0 grid gap-1.5 pt-1">
                  <img
                    src={pick.lightStill.src}
                    alt={pick.lightStill.alt}
                    width={1280}
                    height={800}
                    loading="lazy"
                    decoding="async"
                    className="aspect-[8/5] w-full rounded-lg border border-[var(--b-border-subtle)] object-cover"
                  />
                  <figcaption className="text-xs text-[var(--b-text-secondary)]">
                    {pick.lightStill.caption}
                  </figcaption>
                </figure>
              )}
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--b-text-secondary)]">
                <span>{pick.settingLabel}:</span>
                <code className="rounded bg-[var(--b-bg-page)] px-2 py-0.5 text-[var(--b-text-primary)]">
                  {pick.setting}
                </code>
                {pick.extensionId && (
                  <a
                    href={vsCodeMarketplaceUrl(pick.extensionId)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline underline-offset-4"
                  >
                    VS Marketplace
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>

        <p className="m-0 max-w-[74ch] text-sm text-[var(--b-text-secondary)]">
          <strong>What to check before installing:</strong> Monokai Pro shows a
          paid license prompt after evaluation despite 4.22M Marketplace
          downloads; Atom One Dark (last updated October 2022) and Nord (last
          updated September 2021) still load cleanly in VS Code{" "}
          {VSCODE_CONFIG_SAMPLE.vsCodeVersion} but no longer receive frequent
          semantic-token updates; Dracula Theme Official renamed its labels from{" "}
          <code>Dracula</code> and <code>Dracula Soft</code> to{" "}
          <code>Dracula Theme</code> and <code>Dracula Theme Soft</code> in
          v2.25; and Min Dark (<code>miguelsolorio.min-theme</code>) is
          published officially on VS Marketplace only (not on Open VSX).
        </p>
      </section>

      <section
        id="apply"
        aria-labelledby="apply-heading"
        className="mt-10 grid min-w-0 border-t border-[var(--b-border-subtle)] pt-8"
      >
        <h2
          id="apply-heading"
          className="mb-6 text-2xl font-semibold tracking-tight"
        >
          How to apply a VS Code theme
        </h2>

        <div className={applyRow + " border-t-0 pt-0"}>
          <div className="grid min-w-0 gap-3">
            <h3 className="m-0 text-xl font-semibold">
              Browse Additional Color Themes or edit settings.json
            </h3>
            <p className="m-0">
              Press <kbd>Command+K</kbd> then <kbd>Command+T</kbd> on macOS (or{" "}
              <kbd>Ctrl+K</kbd> then <kbd>Ctrl+T</kbd> on Windows and Linux) to
              open <strong>Preferences: Color Theme</strong>. Select{" "}
              <strong>Browse Additional Color Themes…</strong> to search,
              live-preview, and install Marketplace themes directly from the
              picker, or arrow through already-installed themes and press{" "}
              <kbd>Enter</kbd> to save.
            </p>
            <p className="m-0">
              Or paste a theme’s <code>workbench.colorTheme</code> line directly
              into your user <code>settings.json</code> file (open Command
              Palette and run{" "}
              <strong>Preferences: Open User Settings (JSON)</strong>). VS Code
              applies the change immediately without restarting.
            </p>
          </div>
          <TaskCode label="settings.json" name="vsCodeSingleTheme" />
        </div>

        <div className={applyRow}>
          <div className="grid min-w-0 gap-3">
            <h3 className="m-0 text-xl font-semibold">
              Follow your OS dark and light mode automatically
            </h3>
            <p className="m-0">
              Turn on <code>window.autoDetectColorScheme</code> and set both{" "}
              <code>workbench.preferredDarkColorTheme</code> and{" "}
              <code>workbench.preferredLightColorTheme</code>. Whenever macOS,
              Windows, or Linux switches between light and dark appearance, VS
              Code swaps between your chosen pair automatically. While{" "}
              <code>window.autoDetectColorScheme</code> is <code>true</code>, it
              overrides your single <code>workbench.colorTheme</code> setting.
            </p>
            <p className="m-0 text-sm text-[var(--b-text-secondary)]">
              Only {VSCODE_CONFIG_SAMPLE.autoDetectOwners} of{" "}
              {VSCODE_CONFIG_SAMPLE.uniqueOwners} sampled public configs enabled{" "}
              <code>window.autoDetectColorScheme</code>, though built-in pairs (
              <code>Dark Modern</code> + <code>Light Modern</code>) and families
              like Catppuccin or GitHub Theme support it out of the box.
            </p>
          </div>
          <TaskCode label="settings.json" name="vsCodeAutoSwitch" />
        </div>

        <div className={applyRow + " pb-0"}>
          <div className="grid min-w-0 gap-3">
            <h3 className="m-0 text-xl font-semibold">
              Install a theme extension (GUI or terminal)
            </h3>
            <p className="m-0">
              Press <kbd>Command+Shift+X</kbd> on macOS (or{" "}
              <kbd>Ctrl+Shift+X</kbd> on Windows and Linux) to open{" "}
              <strong>Extensions</strong>, paste the theme’s extension ID (for
              example <code>Catppuccin.catppuccin-vsc</code>), and click{" "}
              <strong>Install</strong>.
            </p>
            <p className="m-0">
              Or install a single theme from your terminal with{" "}
              <code>code --install-extension</code> (swap in any extension ID
              from the explorer above). On macOS, if <code>code</code> is not in
              your <code>PATH</code>, open the Command Palette (
              <kbd>Command+Shift+P</kbd>) and run{" "}
              <strong>
                Shell Command: Install &apos;code&apos; command in PATH
              </strong>{" "}
              first.
            </p>
            <p className="m-0 text-sm text-[var(--b-text-secondary)]">
              Using VS Code (OSS) or <code>code-server</code>? Its catalog comes
              from Open VSX, where popular theme packs including{" "}
              <code>Catppuccin.catppuccin-vsc</code>,{" "}
              <code>zhuangtongfa.Material-theme</code>,{" "}
              <code>GitHub.github-vscode-theme</code>, and{" "}
              <code>dracula-theme.theme-dracula</code> are also published. Some
              VS Marketplace extensions, including Min Dark (
              <code>miguelsolorio.min-theme</code>), do not have an official
              Open VSX listing.
            </p>
          </div>
          <TaskCode name="vsCodeInstallTheme" framed />
        </div>
      </section>

      <section
        id="customize"
        aria-labelledby="customize-heading"
        className="mt-10 grid min-w-0 border-t border-[var(--b-border-subtle)] pt-8"
      >
        <div className="grid max-w-[74ch] gap-3 pb-6">
          <h2
            id="customize-heading"
            className="m-0 text-2xl font-semibold tracking-tight"
          >
            Customize VS Code further
          </h2>
          <p className="m-0">
            With{" "}
            <a
              href="/apps/store/code-server/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Agent-Native
            </a>
            , you can use your own agent to customize VS Code (OSS).
          </p>
          <p className="m-0">
            Try “Add a status bar button that toggles between Catppuccin Mocha
            and Catppuccin Latte and remembers my choice per workspace.”
          </p>
          <p className="m-0">
            Or try a{" "}
            <a
              href="/apps/store/code-server/#mods"
              target="_blank"
              rel="noopener noreferrer"
            >
              community mod
            </a>{" "}
            like Vertical Tabs or Modern Workbench.
          </p>
          <StoreActions
            type="app"
            id="code-server"
            guide="task"
            agentNativeLabel="Get VS Code (OSS) with Agent-Native"
            agentNativeDescription="Add features with your own coding agent."
          />
        </div>

        <TaskStep
          title="Vertical Tabs"
          src="/store-preview/mods/code-server-vertical-tabs"
          poster="/store-preview/mods/code-server-vertical-tabs-result.webp?v=be5a12baf1"
          width={1280}
          height={800}
          caption="Filter and jump across open files in a vertical sidebar list grouped by editor pane."
        >
          <p className="m-0">
            <a href="/apps/mods/code-server-vertical-tabs/">Vertical Tabs</a>{" "}
            moves your open files into a searchable sidebar list grouped by
            editor group so long filenames stay readable when a top tab bar runs
            out of room.
          </p>
          <p className="m-0">
            Toggle the list with <kbd>Option+Shift+V</kbd>, type part of a
            filename to narrow it down, and select a file without changing your
            layout.
          </p>
          <StoreActions
            type="mod"
            id="code-server-vertical-tabs"
            outline
            align="start"
          />
        </TaskStep>

        <TaskStep
          title="Modern Workbench"
          src="/store-preview/mods/code-server-modern-workbench"
          poster="/store-preview/mods/code-server-modern-workbench-result.webp?v=8585bd00f7"
          width={1280}
          height={800}
          caption="Select code and press Command+K (or Ctrl+K) to ask an agent inline with file and line context."
        >
          <p className="m-0">
            <a href="/apps/mods/code-server-modern-workbench/">
              Modern Workbench
            </a>{" "}
            opens an inline question box right over your selected lines with a
            file and line-number label, sending the prompt straight to the
            Agents panel.
          </p>
          <p className="m-0">
            Press <kbd>Enter</kbd> to submit or <kbd>Esc</kbd> to dismiss
            without leaving the editor.
          </p>
          <StoreActions
            type="mod"
            id="code-server-modern-workbench"
            outline
            align="start"
          />
        </TaskStep>

        {extraVsCodeMods.length > 0 && (
          <div className="grid gap-3 border-t border-[var(--b-border-subtle)] pt-6">
            <h3 className="m-0 text-lg font-semibold">
              More VS Code (OSS) mods
            </h3>
            <ModRows list={extraVsCodeMods} />
          </div>
        )}
      </section>

      <FurtherReading
        links={[
          [
            "How to create and use snippets in VS Code",
            "/apps/guides/vs-code-custom-snippets/",
          ],
          [
            "VS Code color themes documentation",
            "https://code.visualstudio.com/docs/configure/themes",
          ],
          ["VS Code (OSS) review", "/apps/reviews/code-server/"],
        ]}
      />
    </TaskGuide>
  );
}
