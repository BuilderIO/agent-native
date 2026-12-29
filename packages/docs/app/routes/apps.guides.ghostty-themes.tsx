// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { useLoaderData } from "react-router";

import {
  GhosttyConfig,
  GhosttyReload,
} from "../components/store-site/ghostty-themes";
import { GhosttyThemeExplorer } from "../components/store-site/ghostty-themes-gallery";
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
import { ghosttyThemesGuide } from "../components/store-site/task-pages";

export { storePageLoader as loader } from "../components/store-site/store-site-flag";

export const meta = () => [
  { title: ghosttyThemesGuide.title + " | Agent-Native" },
  { name: "description", content: ghosttyThemesGuide.description },
];

const featuredGhosttyModIds = new Set([
  "ghostty-toggle-tabs",
  "ghostty-natural-language-terminal",
]);

const extraGhosttyMods = modsForApp("ghostty").filter(
  (mod) =>
    isReleasedMod(mod) &&
    !featuredGhosttyModIds.has(mod.id) &&
    mod.id !== "ghostty-tag-agent",
);

const applyRow =
  "grid min-w-0 items-start gap-6 border-t border-[var(--b-border-subtle)] py-7 md:grid-cols-2 md:gap-10";

export default function Page() {
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <TaskHero app="ghostty" title={ghosttyThemesGuide.title}>
        <p>
          We parsed uncommented <code>theme =</code> lines by built-in theme
          name across <strong>701 unique GitHub owners</strong> from 1,000
          sampled public Ghostty configs. Click any dark or light theme on the
          left, or use the arrow keys, to preview its built-in Ghostty palette
          and copy the config line.
        </p>
      </TaskHero>

      <GhosttyThemeExplorer />

      <section
        id="apply"
        aria-labelledby="apply-heading"
        className="mt-10 grid min-w-0 border-t border-[var(--b-border-subtle)] pt-8"
      >
        <h2
          id="apply-heading"
          className="mb-6 text-2xl font-semibold tracking-tight"
        >
          How to apply a Ghostty theme
        </h2>

        <div className={applyRow + " border-t-0 pt-0"}>
          <div className="grid min-w-0 gap-3">
            <h3 className="m-0 text-xl font-semibold">
              Set one theme or a dark/light pair
            </h3>
            <GhosttyConfig />
            <p className="m-0">
              Add a <code>theme =</code> line or replace your current one. To
              switch automatically as your OS changes between dark and light
              mode (configured in 112 of 701 sampled public configs), put{" "}
              <code>dark:</code> and <code>light:</code> names on one line
              separated by a comma. Ghostty follows your macOS or Linux desktop
              appearance without any manual toggle.
            </p>
            <p className="m-0">
              <GhosttyReload /> Run <code>ghostty +validate-config</code> if
              nothing changes, or remove the line and reload to undo.
            </p>
          </div>
          <div className="grid min-w-0 gap-4">
            <TaskCode label="config.ghostty" name="singleTheme" />
            <TaskCode label="config.ghostty" name="catppuccinPair" />
          </div>
        </div>

        <div className={applyRow + " pb-0"}>
          <div className="grid min-w-0 gap-3">
            <h3 className="m-0 text-xl font-semibold">
              Browse all built-in themes in Ghostty
            </h3>
            <p className="m-0">
              Run <code>ghostty +list-themes</code> inside Ghostty, press{" "}
              <kbd>/</kbd> to search, preview with the arrow keys, and press{" "}
              <kbd>Esc</kbd> to exit. If macOS cannot find <code>ghostty</code>{" "}
              on your <code>PATH</code>, run it from the app bundle.
            </p>
          </div>
          <TaskCode name="themePicker" framed />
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
            Customize Ghostty further
          </h2>
          <p className="m-0">
            With{" "}
            <a
              href="/apps/store/ghostty/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Agent-Native
            </a>
            , you can use your own agent to customize Ghostty.
          </p>
          <p className="m-0">
            Try “Add a shortcut that switches between Catppuccin Mocha and
            Catppuccin Latte without editing <code>config.ghostty</code>.”
          </p>
          <p className="m-0">
            Or try a{" "}
            <a
              href="/apps/store/ghostty/#mods"
              target="_blank"
              rel="noopener noreferrer"
            >
              community mod
            </a>{" "}
            like Toggle tabs or Suggest commands.
          </p>
          <StoreActions
            type="app"
            id="ghostty"
            guide="task"
            agentNativeLabel="Get Ghostty with Agent-Native"
            agentNativeDescription="Add features with your own coding agent."
          />
        </div>

        <TaskStep
          title="Toggle tabs"
          src="/store-preview/mods/ghostty-toggle-tabs"
          poster="/store-preview/mods/ghostty-toggle-tabs-result.webp?v=bebae6b820"
          width={1280}
          height={800}
          caption="Press Command+B to jump straight between Shell and Logs while output is streaming."
        >
          <p className="m-0">
            <a href="/apps/mods/ghostty-toggle-tabs/">Toggle tabs</a> adds{" "}
            <kbd>Command+B</kbd> to bounce back and forth between your last two
            active Ghostty tabs, even when six other tabs sit between them.
          </p>
          <p className="m-0">
            Your existing shortcuts stay intact, and turning the mod off removes
            the keybind without editing your Ghostty config.
          </p>
          <StoreActions
            type="mod"
            id="ghostty-toggle-tabs"
            outline
            align="start"
          />
        </TaskStep>

        <TaskStep
          title="Suggest commands"
          src="/store-preview/mods/ghostty-natural-language-terminal.webp"
          alt="Suggest commands opens an inline prompt over Ghostty to turn a plain-English request into a shell command."
          width={1536}
          height={960}
          caption="Press Command+I to describe a shell task and review the command before anything runs."
        >
          <p className="m-0">
            <a href="/apps/mods/ghostty-natural-language-terminal/">
              Suggest commands
            </a>{" "}
            opens a translucent overlay anchored over Ghostty so you can
            describe a command in plain English and paste it straight to your
            prompt.
          </p>
          <p className="m-0">
            Nothing runs automatically, and it works across zsh, fish, bash,
            tmux, and SSH sessions without shell hooks.
          </p>
          <StoreActions
            type="mod"
            id="ghostty-natural-language-terminal"
            outline
            align="start"
          />
        </TaskStep>

        {extraGhosttyMods.length > 0 && (
          <div className="grid gap-3 border-t border-[var(--b-border-subtle)] pt-6">
            <h3 className="m-0 text-lg font-semibold">More Ghostty mods</h3>
            <ModRows list={extraGhosttyMods} />
          </div>
        )}
      </section>

      <FurtherReading
        links={[
          [
            "How to split panes in Ghostty",
            "/apps/guides/ghostty-split-panes/",
          ],
          [
            "Ghostty color theme documentation",
            "https://ghostty.org/docs/features/theme",
          ],
          ["Ghostty review", "/apps/reviews/ghostty/"],
        ]}
      />
    </TaskGuide>
  );
}
