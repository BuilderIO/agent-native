// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { useLoaderData } from "react-router";

import { GhosttyShaderExplorer } from "../components/store-site/ghostty-shaders-gallery";
import {
  GhosttyConfig,
  GhosttyReload,
} from "../components/store-site/ghostty-themes";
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
import { ghosttyShadersGuide } from "../components/store-site/task-pages";

export { storePageLoader as loader } from "../components/store-site/store-site-flag";

export const meta = () => [
  { title: ghosttyShadersGuide.title + " | Agent-Native" },
  { name: "description", content: ghosttyShadersGuide.description },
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

const stepRow =
  "grid min-w-0 items-start gap-6 border-t border-[var(--b-border-subtle)] py-7 md:grid-cols-2 md:gap-10";

export default function Page() {
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <TaskHero app="ghostty" title={ghosttyShadersGuide.title}>
        <p>
          Ghostty shaders add smooth cursor trails, soft syntax glow, ambient
          color, or retro CRT scanlines straight to your terminal without
          changing your theme. Watch eight shaders in motion below, then copy
          one config line to turn any of them on.
        </p>
        <p className="text-base text-[var(--b-text-secondary)]">
          For the cleanest contrast under glow and CRT effects, pair them with a
          dark palette from our{" "}
          <a href="/apps/guides/ghostty-themes/">Ghostty themes gallery</a>.
        </p>
      </TaskHero>

      <GhosttyShaderExplorer />

      <section
        id="setup"
        aria-labelledby="setup-heading"
        className="mt-10 grid min-w-0 border-t border-[var(--b-border-subtle)] pt-8"
      >
        <h2
          id="setup-heading"
          className="mb-6 text-2xl font-semibold tracking-tight"
        >
          How to set up a Ghostty shader
        </h2>

        <div className={stepRow + " border-t-0 pt-0"}>
          <div className="grid min-w-0 gap-3">
            <h3 className="m-0 text-xl font-semibold">
              1. Save a shader file into ~/.config/ghostty/shaders/
            </h3>
            <p className="m-0">
              Create <code>~/.config/ghostty/shaders/</code> and save any{" "}
              <code>.glsl</code> file from the gallery above directly inside it
              so the copied config line works as-is. Ghostty runs
              Shadertoy-style GLSL fragment shaders (with a{" "}
              <code>mainImage</code> function) on your GPU after each frame.
            </p>
            <p className="m-0 text-sm text-[var(--b-text-secondary)]">
              Want more community experiments? Browse{" "}
              <a
                href="https://github.com/hackrdotsh/ghostty-shaders"
                target="_blank"
                rel="noopener noreferrer"
              >
                hackrdotsh/ghostty-shaders
              </a>{" "}
              for additional shaders straight from upstream authors.
            </p>
          </div>
          <TaskCode name="shaderFolder" framed />
        </div>

        <div className={stepRow}>
          <div className="grid min-w-0 gap-3">
            <h3 className="m-0 text-xl font-semibold">
              2. Add custom-shader to your config
            </h3>
            <GhosttyConfig />
            <p className="m-0">
              Paste the <code>custom-shader =</code> line for the file you
              saved. You can repeat <code>custom-shader</code> on multiple lines
              to stack effects in order; each shader feeds its output into the
              next via <code>iChannel0</code>.
            </p>
          </div>
          <div className="grid min-w-0 gap-4">
            <TaskCode label="config.ghostty" name="shaderConfig" />
            <TaskCode label="config.ghostty" name="shaderChain" />
          </div>
        </div>

        <div className={stepRow + " pb-0"}>
          <div className="grid min-w-0 gap-3">
            <h3 className="m-0 text-xl font-semibold">
              3. Reload or turn it off
            </h3>
            <p className="m-0">
              <GhosttyReload /> Changes apply immediately to open windows. Run{" "}
              <code>ghostty +validate-config</code> to check config keys; GLSL
              compile errors appear in Ghostty’s runtime logs.
            </p>
            <p className="m-0">
              To disable shaders, remove or comment out{" "}
              <code>custom-shader =</code> (or set it empty) and reload. If a
              broken shader ever renders a black window, clear{" "}
              <code>custom-shader</code> from another editor and reopen Ghostty.
            </p>
          </div>
          <TaskCode label="config.ghostty" name="shaderDisable" />
        </div>
      </section>

      <section
        id="performance"
        aria-labelledby="performance-heading"
        className="mt-10 grid min-w-0 border-t border-[var(--b-border-subtle)] pt-8"
      >
        <div className={stepRow + " border-t-0 py-0"}>
          <div className="grid min-w-0 gap-3">
            <h2
              id="performance-heading"
              className="m-0 text-2xl font-semibold tracking-tight"
            >
              Animation defaults and battery impact
            </h2>
            <p className="m-0">
              Ghostty defaults to <code>custom-shader-animation = true</code>,
              which animates only the focused terminal window and pauses when
              you switch away.
            </p>
            <ul className="m-0 list-disc space-y-2 ps-5">
              <li>
                <strong>
                  <code>true</code> (default):
                </strong>{" "}
                Best for cursor trails, ripples, spotlight tracking, and
                drifting effects while actively typing.
              </li>
              <li>
                <strong>
                  <code>false</code>:
                </strong>{" "}
                Lowest battery draw. Redraws only when terminal output changes,
                ideal for static glow or subtle CRT scanlines on laptops.
              </li>
              <li>
                <strong>
                  <code>always</code>:
                </strong>{" "}
                Keeps unfocused windows animating too. Use only if a bar-cursor
                trail freezes on unfocus; expect higher GPU and battery draw.
              </li>
            </ul>
            <p className="m-0 text-sm text-[var(--b-text-secondary)]">
              Ghostty runs shaders with Metal on macOS and OpenGL on Linux. Each
              stacked <code>custom-shader</code> line adds another full-screen
              pass, so stick to one or two light effects on battery.
            </p>
          </div>
          <TaskCode label="config.ghostty" name="shaderAnimation" />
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
            Try “Tune my Ghostty cursor trail shader to match Catppuccin Mocha’s
            lavender accent and pause animations on battery.”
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
          ["Most popular Ghostty themes", "/apps/guides/ghostty-themes/"],
          [
            "How to split panes in Ghostty",
            "/apps/guides/ghostty-split-panes/",
          ],
          ["Ghostty review", "/apps/reviews/ghostty/"],
        ]}
      />

      <footer
        aria-label="Shader credits and licenses"
        className="mt-8 border-t border-[var(--b-border-subtle)] pt-4 text-xs leading-relaxed text-[var(--b-text-secondary)]"
      >
        Shader licenses: Cursor Warp by Sahaj Bhatt (
        <a
          href="https://github.com/sahaj-b/cursor-shaders/blob/main/LICENSE"
          target="_blank"
          rel="noopener noreferrer"
        >
          MIT
        </a>
        ), Cursor Blaze by Krone Corylus (
        <a
          href="https://github.com/KroneCorylus/ghostty-shader-playground/blob/main/LICENSE"
          target="_blank"
          rel="noopener noreferrer"
        >
          MIT
        </a>
        ), and Cursor Ripple, Subtle Bloom, Cursor Spotlight, Aurora Drift,
        Legible CRT, and Phosphor Sweep by Agent-Native (
        <a
          href="https://github.com/BuilderIO/agent-native/blob/main/LICENSE"
          target="_blank"
          rel="noopener noreferrer"
        >
          MIT
        </a>
        ).
      </footer>
    </TaskGuide>
  );
}
