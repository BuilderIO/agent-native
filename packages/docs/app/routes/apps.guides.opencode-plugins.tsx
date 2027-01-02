// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { useLoaderData } from "react-router";

import { Quote } from "../components/store-site/store-app-review";
import { ReviewMods } from "../components/store-site/store-mods";
import {
  FurtherReading,
  TaskCode,
  TaskGuide,
  TaskHero,
  TaskStep,
} from "../components/store-site/task-guide";
import { opencodePluginsGuide } from "../components/store-site/task-pages";

export { storePageLoader as loader } from "../components/store-site/store-site-flag";

export const meta = () => [
  { title: opencodePluginsGuide.title + " | Agent-Native" },
  { name: "description", content: opencodePluginsGuide.description },
];

const media = "/store-preview/guides/opencode-plugins";

const picks = [
  {
    job: "Review plans and diffs visually",
    plugin: "Plannotator",
    href: "#plannotator",
    scope: "Server + browser UI",
    stars: "17.9k",
    repo: "https://github.com/backnotprop/plannotator",
  },
  {
    job: "Shrink oversized context in long sessions",
    plugin: "Dynamic Context Pruning",
    href: "#dcp",
    scope: "Server + TUI panel",
    stars: "4.6k",
    repo: "https://github.com/Tarquinen/opencode-dynamic-context-pruning",
  },
  {
    job: "Split work across specialist agents",
    plugin: "Oh My OpenCode Slim",
    href: "#oh-my-opencode-slim",
    scope: "Server (CLI, Web, Desktop)",
    stars: "10.7k",
    repo: "https://github.com/alvinunreal/oh-my-opencode-slim",
  },
] as const;

const layers = [
  {
    layer: "Server plugin",
    where: "opencode.json or opencode plugin add",
    adds: "Slash commands, tools, custom agents, MCP servers, and background hooks.",
    reach: "Shared across CLI, Web, and Desktop when connected to that server.",
  },
  {
    layer: "CLI / TUI plugin",
    where: "cli.json or a package entrypoint",
    adds: "Terminal prompts, focus-aware alerts, and terminal status output.",
    reach: "Runs locally in your terminal, even against a remote server.",
  },
  {
    layer: "Desktop GUI plugin",
    where: "Settings > Extensions > Plugins (after approval)",
    adds: "Panels, settings, and status bars inside OpenCode Desktop.",
    reach: "Experimental API; prompts for explicit approval before enabling.",
  },
  {
    layer: "Agent-Native source mod",
    where: "Agent-Native Desktop or CLI",
    adds: "Direct changes to OpenCode's own diff viewer and toolbar beyond plugin hooks.",
    reach:
      "Edits your local OpenCode source rather than loading an npm plugin.",
  },
] as const;

export default function Page() {
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <TaskHero app="opencode" title={opencodePluginsGuide.title}>
        <p>
          Add visual plan and diff review before accepting edits, compress
          oversized sessions on demand, or split work across specialist agents
          with switchable model presets.
        </p>
        <p className="text-base text-[var(--b-text-secondary)]">
          Run each install command in Terminal, then restart OpenCode.
        </p>
      </TaskHero>

      <section aria-label="Recommended OpenCode plugins" className="pb-8">
        <div className="overflow-x-auto rounded-lg border border-[var(--b-border-subtle)]">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--b-border-subtle)] bg-[var(--b-bg-raised)]">
                <th className="px-2.5 py-2.5 font-medium sm:px-4 sm:py-3">
                  Everyday job
                </th>
                <th className="px-2.5 py-2.5 font-medium sm:px-4 sm:py-3">
                  Plugin
                </th>
                <th className="px-2.5 py-2.5 font-medium sm:px-4 sm:py-3">
                  Scope
                </th>
                <th className="whitespace-nowrap px-2.5 py-2.5 font-medium sm:px-4 sm:py-3">
                  GitHub stars
                </th>
              </tr>
            </thead>
            <tbody>
              {picks.map((row) => (
                <tr
                  key={row.href}
                  className="border-b border-[var(--b-border-subtle)] last:border-b-0"
                >
                  <td className="px-2.5 py-2.5 sm:px-4 sm:py-3">{row.job}</td>
                  <td className="px-2.5 py-2.5 font-medium sm:px-4 sm:py-3">
                    <a className="underline" href={row.href}>
                      {row.plugin}
                    </a>
                  </td>
                  <td className="px-2.5 py-2.5 text-[var(--b-text-secondary)] sm:px-4 sm:py-3">
                    {row.scope}
                  </td>
                  <td className="whitespace-nowrap px-2.5 py-2.5 sm:px-4 sm:py-3">
                    <a
                      className="underline"
                      href={row.repo}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {row.stars}
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div id="plannotator" className="scroll-mt-24">
        <TaskStep
          title="Plannotator: visual plan and git-diff review"
          src={`${media}/plannotator-review`}
          width={1200}
          height={720}
          caption="Running /plannotator-review opens the local diff viewer, attaches an inline comment to a changed line, and sends structured feedback back to OpenCode."
        >
          <p>
            <strong>Why it stands out:</strong> Instead of reviewing multi-file
            plans and edits in a wall of terminal text, Plannotator opens a
            focused browser review surface where you comment on exact lines
            before approving changes.
          </p>
          <p className="text-[var(--b-text-secondary)]">
            <strong>Drawback:</strong> Slash commands like{" "}
            <code>/plannotator-review</code> require the companion{" "}
            <code>plannotator</code> CLI binary from the{" "}
            <a
              href="https://docs.plannotator.ai/open-source/start/installation"
              target="_blank"
              rel="noopener noreferrer"
            >
              Plannotator installation guide
            </a>{" "}
            on the host running your OpenCode server, plus a restart after
            install.
          </p>
          <Quote
            quote={{
              text: "I just prefer a more lightweight setup and plannotator’s UI which I can use to interactively review stuff. It solves this one problem better",
              emphasis: "interactively review stuff",
              source: "Hacker News",
              url: "https://news.ycombinator.com/item?id=49852821",
            }}
          />
          <TaskCode name="opencodePluginInstallPlannotator" framed />
        </TaskStep>
      </div>

      <div id="dcp" className="scroll-mt-24">
        <TaskStep
          title="Dynamic Context Pruning: trim bloated sessions"
          src={`${media}/dcp-compress`}
          width={1200}
          height={720}
          caption="Running /dcp-compress condenses three file reads into a short summary and drops active session context from 13k to 7k tokens."
        >
          <p>
            <strong>Why it stands out:</strong> Long debugging sessions pile up
            repeated reads and stale tool output fast. Dynamic Context Pruning
            trims noise on the server and adds <code>/dcp-compress</code> when
            you want to free context mid-thread without losing your place.
          </p>
          <p className="text-[var(--b-text-secondary)]">
            <strong>Drawback:</strong> The maintainer now recommends{" "}
            <a
              href="https://sleev.ai"
              target="_blank"
              rel="noopener noreferrer"
            >
              Sleev
            </a>{" "}
            for new users. The <code>/dcp</code> status panel in Dynamic Context
            Pruning is terminal-only. Rewriting message history can briefly
            invalidate part of your provider&apos;s prompt cache.
          </p>
          <Quote
            quote={{
              text: "It works great for long-horizon tasks, and feels like it saves a boatload of tokens.",
              emphasis: "saves a boatload of tokens",
              source: "Hacker News",
              url: "https://news.ycombinator.com/item?id=48883538",
            }}
          />
          <TaskCode name="opencodePluginInstallDcp" framed />
        </TaskStep>
      </div>

      <div id="oh-my-opencode-slim" className="scroll-mt-24">
        <TaskStep
          title="Oh My OpenCode Slim: specialist agents and model presets"
          src={`${media}/slim-orchestrator`}
          width={1200}
          height={720}
          caption="Selecting Orchestrator from Slim's specialist roster delegates file inspection to Explorer and returns a concise answer in the main thread."
        >
          <p>
            <strong>Why it stands out:</strong> Slim adds a server-side{" "}
            <code>Orchestrator</code> plus focused specialists (
            <code>Explorer</code>, <code>Oracle</code>, <code>Designer</code>,{" "}
            <code>Fixer</code>, and <code>Librarian</code>) with switchable
            model presets so you can keep fast models on search and reserve
            heavier models for architecture or edits.
          </p>
          <p className="text-[var(--b-text-secondary)]">
            <strong>Drawback:</strong> Needs matching provider entries in{" "}
            <code>oh-my-opencode-slim.json</code> (see the{" "}
            <a
              href="https://github.com/alvinunreal/oh-my-opencode-slim/blob/master/docs/configuration.md"
              target="_blank"
              rel="noopener noreferrer"
            >
              configuration guide
            </a>
            ) and a capable tool-calling model on <code>Orchestrator</code>;
            optional multiplexer panes and the companion window only attach to
            terminal sessions.
          </p>
          <Quote
            quote={{
              text: "I have been a big fan of this project and ran into many of the same issues with the original OmO.",
              emphasis: "big fan of this project",
              source: "GitHub",
              url: "https://github.com/alvinunreal/oh-my-opencode-slim/issues/19",
            }}
          />
          <TaskCode name="opencodePluginInstallSlim" framed />
        </TaskStep>
      </div>

      <ReviewMods
        appId="opencode"
        name="OpenCode"
        prompt="Add a sidebar badge in OpenCode showing loaded plugins and a one-click reload button for the current workspace."
      />

      <section
        id="layers"
        className="mt-10 grid scroll-mt-24 gap-4 border-t border-[var(--b-border-subtle)] pt-8"
      >
        <h2 className="text-2xl font-semibold tracking-tight">
          Plugins vs Desktop extensions vs source mods
        </h2>
        <p className="max-w-[74ch] text-[var(--b-text-secondary)]">
          OpenCode loads plugins at three layers; reach for a source mod when
          you want to change OpenCode&apos;s own interface directly.
        </p>
        <div className="overflow-x-auto rounded-lg border border-[var(--b-border-subtle)]">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--b-border-subtle)] bg-[var(--b-bg-raised)]">
                <th className="px-2.5 py-2.5 font-medium sm:px-4 sm:py-3">
                  Layer
                </th>
                <th className="px-2.5 py-2.5 font-medium sm:px-4 sm:py-3">
                  Where you enable it
                </th>
                <th className="px-2.5 py-2.5 font-medium sm:px-4 sm:py-3">
                  What it can add
                </th>
                <th className="px-2.5 py-2.5 font-medium sm:px-4 sm:py-3">
                  Where it runs
                </th>
              </tr>
            </thead>
            <tbody>
              {layers.map((row) => (
                <tr
                  key={row.layer}
                  className="border-b border-[var(--b-border-subtle)] last:border-b-0"
                >
                  <td className="px-2.5 py-2.5 font-medium sm:px-4 sm:py-3">
                    {row.layer}
                  </td>
                  <td className="px-2.5 py-2.5 text-[var(--b-text-secondary)] sm:px-4 sm:py-3">
                    {row.where}
                  </td>
                  <td className="px-2.5 py-2.5 sm:px-4 sm:py-3">{row.adds}</td>
                  <td className="px-2.5 py-2.5 text-[var(--b-text-secondary)] sm:px-4 sm:py-3">
                    {row.reach}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <FurtherReading
        links={[
          ["OpenCode review", "/apps/reviews/opencode/"],
          ["OpenCode vs Pi", "/apps/guides/opencode-vs-pi/"],
          [
            "OpenCode plugin documentation",
            "https://opencode.ai/docs/plugins/",
          ],
        ]}
      />
    </TaskGuide>
  );
}
