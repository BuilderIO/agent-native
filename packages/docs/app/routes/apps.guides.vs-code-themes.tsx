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

interface WorkflowPick {
  name: string;
  still: string;
  alt: string;
  reason: string;
  extensionId?: string;
}

const WORKFLOW_PICKS: readonly WorkflowPick[] = [
  {
    name: "Catppuccin Mocha & Latte",
    still: `${VSCODE_GALLERY_MEDIA}/catppuccin-latte.webp`,
    alt: "VS Code showing TypeScript code and inline Git diff in Catppuccin Latte.",
    extensionId: "Catppuccin.catppuccin-vsc",
    reason:
      "Muted pastel syntax with matching light and dark flavors that stay clear across red and green diffs.",
  },
  {
    name: "GitHub Dark & Light Default",
    still: `${VSCODE_GALLERY_MEDIA}/github-light-default.webp`,
    alt: "VS Code showing TypeScript code and inline Git diff in GitHub Light Default.",
    extensionId: "GitHub.github-vscode-theme",
    reason:
      "Matches GitHub’s web code views directly, with GitHub Dark Dimmed included if you want softer contrast.",
  },
  {
    name: "Dark Modern",
    still: `${VSCODE_GALLERY_MEDIA}/default-dark-modern.webp`,
    alt: "VS Code showing TypeScript code and inline Git diff in Dark Modern.",
    reason:
      "Ships built into VS Code with neutral dark chrome and clean diff highlights, with nothing to install.",
  },
  {
    name: "One Dark Pro",
    still: `${VSCODE_GALLERY_MEDIA}/one-dark-pro.webp`,
    alt: "VS Code showing TypeScript code and inline Git diff in One Dark Pro.",
    extensionId: "zhuangtongfa.Material-theme",
    reason:
      "Neutral slate background avoids near-black glare while keeping functions, types, and diff lines distinct.",
  },
  {
    name: "Tokyo Night",
    still: `${VSCODE_GALLERY_MEDIA}/tokyo-night.webp`,
    alt: "VS Code showing TypeScript code and inline Git diff in Tokyo Night.",
    extensionId: "enkia.tokyo-night",
    reason:
      "Deep indigo canvas with crisp cyan and violet accents, plus a bundled light variant for daytime.",
  },
  {
    name: "Solarized Light",
    still: `${VSCODE_GALLERY_MEDIA}/solarized-light.webp`,
    alt: "VS Code showing TypeScript code and inline Git diff in Solarized Light.",
    reason:
      "Built-in warm parchment canvas cuts pure-white glare in bright rooms without washing out diffs.",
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
          Preview popular VS Code themes on the same TypeScript diff, compare
          dark and light picks side by side, and install straight from VS
          Marketplace.
        </p>
      </TaskHero>

      <VsCodeThemeExplorer />

      <section
        id="picks"
        aria-labelledby="picks-heading"
        className="mt-10 grid min-w-0 gap-6 border-t border-[var(--b-border-subtle)] pt-8"
      >
        <h2
          id="picks-heading"
          className="m-0 text-2xl font-semibold tracking-tight"
        >
          Picks by workflow
        </h2>

        <div className="grid gap-x-8 gap-y-8 md:grid-cols-2">
          {WORKFLOW_PICKS.map((pick) => (
            <div key={pick.name} className="grid content-start gap-2.5">
              <img
                src={pick.still}
                alt={pick.alt}
                width={1280}
                height={800}
                loading="lazy"
                decoding="async"
                className="aspect-[8/5] w-full rounded-xl border border-[var(--b-border-subtle)] object-cover"
              />
              <h3 className="m-0 pt-0.5 text-lg font-semibold tracking-tight">
                {pick.extensionId ? (
                  <a
                    href={vsCodeMarketplaceUrl(pick.extensionId)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline decoration-[var(--b-border-default)] underline-offset-4 hover:decoration-current"
                  >
                    {pick.name}
                  </a>
                ) : (
                  pick.name
                )}
              </h3>
              <p className="m-0 text-sm leading-relaxed text-[var(--b-text-secondary)]">
                {pick.reason}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section
        id="apply"
        aria-labelledby="apply-heading"
        className="mt-10 grid min-w-0 border-t border-[var(--b-border-subtle)] pt-8"
      >
        <h2
          id="apply-heading"
          className="mb-2 text-2xl font-semibold tracking-tight"
        >
          How to apply a VS Code theme
        </h2>

        <TaskStep
          title="Switch themes in the Color Theme picker"
          src={`${VSCODE_GALLERY_MEDIA}/theme-picker`}
          poster={`${VSCODE_GALLERY_MEDIA}/theme-picker.webp`}
          width={1280}
          height={800}
          caption="Press Command+K then Command+T to preview installed themes live or browse VS Marketplace."
        >
          <p className="m-0">
            Press <kbd>Command+K</kbd> then <kbd>Command+T</kbd> on macOS (or{" "}
            <kbd>Ctrl+K</kbd> then <kbd>Ctrl+T</kbd> on Windows and Linux) to
            open <strong>Select Color Theme</strong>. Arrow through installed
            themes for a live preview, then press <kbd>Enter</kbd> to apply.
          </p>
          <p className="m-0">
            Select <strong>Browse Additional Color Themes…</strong> inside the
            picker, or press <kbd>Command+Shift+X</kbd> (<kbd>Ctrl+Shift+X</kbd>
            ) to install any theme from VS Marketplace.
          </p>
        </TaskStep>

        <div className={applyRow + " pb-0"}>
          <div className="grid min-w-0 gap-3">
            <h3 className="m-0 text-xl font-semibold">
              Follow your OS dark and light mode
            </h3>
            <p className="m-0">
              Add <code>window.autoDetectColorScheme</code> and a dark/light
              pair to your user <code>settings.json</code> (
              <strong>Preferences: Open User Settings (JSON)</strong>) so VS
              Code switches automatically with macOS, Windows, or Linux. While
              enabled, it overrides <code>workbench.colorTheme</code>.
            </p>
          </div>
          <TaskCode label="settings.json" name="vsCodeAutoSwitch" />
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
