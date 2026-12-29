// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { useLoaderData } from "react-router";

import { StoreActions } from "../components/store-site/store-open";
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
const splitRow =
  "grid min-w-0 items-start gap-6 border-t border-[var(--b-border-subtle)] py-7 md:grid-cols-2 md:gap-10";

const picks = [
  {
    job: "Review plans and diffs visually",
    plugin: "@plannotator/opencode",
    href: "#plannotator",
    repo: "https://github.com/backnotprop/plannotator",
    install: "opencode plugin add @plannotator/opencode",
    scope: "Server + browser UI (CLI & Desktop)",
    version: "0.29.61",
    license: "MIT / Apache-2.0",
    checked: "Loaded + 4 commands verified",
  },
  {
    job: "Trim long-session context",
    plugin: "@tarquinen/opencode-dcp",
    href: "#dcp",
    repo: "https://github.com/Tarquinen/opencode-dynamic-context-pruning",
    install: "opencode plugin add @tarquinen/opencode-dcp",
    scope: "Server + TUI",
    version: "3.2.2",
    license: "AGPL-3.0",
    checked: "Loaded + 2 commands verified",
  },
  {
    job: "Run multi-agent workflows",
    plugin: "oh-my-opencode-slim",
    href: "#oh-my-opencode-slim",
    repo: "https://github.com/alvinunreal/oh-my-opencode-slim",
    install: "opencode plugin add oh-my-opencode-slim",
    scope: "Server + TUI",
    version: "3.0.11",
    license: "MIT",
    checked: "Loaded + 5 agents & 5 commands verified",
  },
  {
    job: "Track autonomous runs with a GUI panel",
    plugin: "@workit-dev/opencode",
    href: "#workit",
    repo: "https://github.com/BrainerVirus/workit",
    install: "opencode plugin add @workit-dev/opencode",
    scope: "Server + TUI + Desktop GUI",
    version: "4.4.0",
    license: "MIT",
    checked: "GUI prompt enabled + 14 commands verified",
  },
  {
    job: "Keep local cross-session memory",
    plugin: "opencode-mem",
    href: "#opencode-mem",
    repo: "https://github.com/tickernelz/opencode-mem",
    install: "opencode plugin add opencode-mem",
    scope: "Server + TUI",
    version: "3.3.0",
    license: "MIT",
    checked: "Loaded + config bootstrap verified",
  },
  {
    job: "Get desktop and sound alerts",
    plugin: "@mohak34/opencode-notifier",
    href: "#notifier",
    repo: "https://github.com/mohak34/opencode-notifier",
    install: "opencode plugin add @mohak34/opencode-notifier",
    scope: "Server + TUI",
    version: "1.4.0",
    license: "MIT",
    checked: "Loaded (audio/popup unexercised headless)",
  },
  {
    job: "Export OpenTelemetry or Langfuse traces",
    plugin: "@devtheops/opencode-plugin-otel",
    href: "#observability",
    repo: "https://github.com/DEVtheOPS/opencode-plugin-otel",
    install: "opencode plugin add @devtheops/opencode-plugin-otel",
    scope: "Server (CLI & Desktop)",
    version: "2.1.0",
    license: "MPL-2.0",
    checked: "Loaded + default-off verified",
  },
] as const;

const layers = [
  {
    layer: "Server plugin",
    where: "opencode.json or opencode plugin add",
    adds: "Slash commands, tools, custom agents, MCP servers, and background hooks.",
    reach: "Shared across CLI and Desktop when connected to that server.",
  },
  {
    layer: "CLI / TUI plugin",
    where: "cli.json or a package's terminal entrypoint",
    adds: "Terminal prompts, focus-aware alerts, and local TUI status views.",
    reach: "Runs locally in your terminal, even against a remote server.",
  },
  {
    layer: "Desktop GUI plugin",
    where: "Settings > Extensions > Plugins (after approval)",
    adds: "Panels, settings, and status bars inside OpenCode Desktop.",
    reach: "Experimental API; asks for explicit approval before enabling.",
  },
  {
    layer: "Agent-Native source mod",
    where: "Agent-Native Desktop or CLI",
    adds: "Direct changes to OpenCode's native UI and diff panels beyond plugin hooks.",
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
          Pick the right OpenCode V2 plugin for each everyday coding job, copy
          verified install and removal commands, and see where plugins stop and
          source mods start. Every pick below was checked on{" "}
          <strong>OpenCode 2.7.0</strong> in December 2026.
        </p>
        <p>
          <strong>A successful install does not prove a plugin loaded.</strong>{" "}
          OpenCode 2.7.0 still writes legacy V1 packages into{" "}
          <code>opencode.json</code> without an error, then skips them on
          startup. Run <code>opencode plugin list</code> afterward: working
          plugins print an ID and version, while failed ones show <code>-</code>
          .
        </p>
      </TaskHero>

      <section
        id="picks"
        aria-labelledby="picks-heading"
        className="mt-4 grid min-w-0 gap-4 border-t border-[var(--b-border-subtle)] pt-7"
      >
        <div className="grid max-w-[74ch] gap-2">
          <h2
            id="picks-heading"
            className="m-0 text-2xl font-semibold tracking-tight"
          >
            Best OpenCode plugins by job
          </h2>
          <p className="m-0 text-[var(--b-text-secondary)]">
            Every package below uses the OpenCode V2 plugin format and loaded
            cleanly in isolated credential-free sandboxes. We skipped
            third-party provider sign-in plugins because OpenCode 2.7.0 already
            ships built-in auth for ChatGPT, Claude, GitHub Copilot, GitLab,
            Google, Ollama, and OpenRouter.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--b-border-subtle)] text-xs font-semibold uppercase tracking-wide text-[var(--b-text-secondary)]">
                <th className="py-3 pe-4">Everyday job</th>
                <th className="py-3 pe-4">Plugin</th>
                <th className="py-3 pe-4">Install</th>
                <th className="py-3 pe-4">Scope</th>
                <th className="py-3">What we checked</th>
              </tr>
            </thead>
            <tbody>
              {picks.map((pick) => (
                <tr
                  key={pick.plugin}
                  className="border-b border-[var(--b-border-subtle)] align-top"
                >
                  <th scope="row" className="py-3 pe-4 font-medium">
                    <a
                      href={pick.href}
                      className="underline underline-offset-4"
                    >
                      {pick.job}
                    </a>
                  </th>
                  <td className="py-3 pe-4">
                    <a
                      href={pick.repo}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono text-xs underline underline-offset-4"
                    >
                      {pick.plugin}
                    </a>
                    <div className="mt-0.5 text-xs text-[var(--b-text-secondary)]">
                      v{pick.version} · {pick.license}
                    </div>
                  </td>
                  <td className="py-3 pe-4">
                    <code className="whitespace-nowrap text-xs">
                      {pick.install}
                    </code>
                  </td>
                  <td className="py-3 pe-4 text-[var(--b-text-secondary)]">
                    {pick.scope}
                  </td>
                  <td className="py-3 text-[var(--b-text-secondary)]">
                    {pick.checked}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="m-0 max-w-[78ch] text-sm text-[var(--b-text-secondary)]">
          GitHub stars and 30-day npm download counts noted below reflect
          package pulls, CI runs, and upgrades rather than active daily usage.
          We ranked picks by real workflow gaps and live V2 load verification,
          not raw download totals.
        </p>
      </section>

      <div id="plannotator">
        <TaskStep
          title="1. Visual plan and diff review: @plannotator/opencode"
          src={media + "/plannotator-commands.webp"}
          alt="OpenCode 2.7.0 command palette showing /plannotator-last, /plannotator-inbox, /plannotator-review, and /plannotator-annotate registered by @plannotator/opencode."
          width={960}
          height={600}
          caption="Typing /plannotator in OpenCode 2.7.0 after installing @plannotator/opencode@0.29.61 shows all four review and annotation commands."
        >
          <p className="m-0">
            <a
              href="https://github.com/backnotprop/plannotator"
              target="_blank"
              rel="noopener noreferrer"
            >
              Plannotator
            </a>{" "}
            gives you a visual browser UI to mark up agent plans, Markdown
            specs, and Git diffs before sending feedback back to the session.
          </p>
          <p className="m-0">
            <strong>Verified result:</strong>{" "}
            <code>opencode plugin add @plannotator/opencode</code> loaded as{" "}
            <code>plannotator 0.29.61</code> and immediately registered{" "}
            <code>/plannotator-review</code>, <code>/plannotator-annotate</code>
            , <code>/plannotator-last</code>, and{" "}
            <code>/plannotator-inbox</code>. We verified registration and
            loading in OpenCode 2.7.0 without running a paid model turn through
            its browser feedback loop.
          </p>
          <p className="m-0">
            <strong>Drawback:</strong> reviews open in a separate browser window
            outside your terminal or Desktop app, so quick single-line checks
            feel heavier than OpenCode's built-in <code>/review</code>.
          </p>
          <p className="m-0 text-sm text-[var(--b-text-secondary)]">
            MIT / Apache-2.0 · 17.9k GitHub stars · 106.9k 30-day npm downloads
            (checked Dec 29, 2026).
          </p>
        </TaskStep>
      </div>

      <div id="dcp">
        <TaskStep
          title="2. Long-session context pruning: @tarquinen/opencode-dcp"
          src={media + "/dcp-commands.webp"}
          alt="OpenCode 2.7.0 command palette showing /dcp and /dcp-compress registered by @tarquinen/opencode-dcp."
          width={960}
          height={600}
          caption="Typing /dcp in OpenCode 2.7.0 confirms @tarquinen/opencode-dcp@3.2.2 registered /dcp and /dcp-compress."
        >
          <p className="m-0">
            <a
              href="https://github.com/Tarquinen/opencode-dynamic-context-pruning"
              target="_blank"
              rel="noopener noreferrer"
            >
              Dynamic Context Pruning (DCP)
            </a>{" "}
            strips obsolete tool outputs before requests reach your model while
            leaving your saved session history intact.
          </p>
          <p className="m-0">
            <strong>Verified result:</strong>{" "}
            <code>opencode plugin add @tarquinen/opencode-dcp</code> loaded as{" "}
            <code>opencode-dcp 3.2.2</code> and exposed <code>/dcp</code> and{" "}
            <code>/dcp-compress</code> in OpenCode 2.7.0. We verified live
            loading and command registration; we did not benchmark token
            reduction across paid multi-turn sessions.
          </p>
          <p className="m-0">
            <strong>Drawback:</strong> the maintainer notes that new
            context-management features now land first in their standalone proxy{" "}
            <code>sleev</code>, and its AGPL-3.0 license can be a hurdle if you
            modify and redistribute it in hosted software.
          </p>
          <p className="m-0 text-sm text-[var(--b-text-secondary)]">
            AGPL-3.0 · 4.6k GitHub stars · 80.8k 30-day npm downloads (checked
            Dec 29, 2026).
          </p>
        </TaskStep>
      </div>

      <div id="oh-my-opencode-slim">
        <TaskStep
          title="3. Multi-agent orchestration: oh-my-opencode-slim"
          src={media + "/slim-commands.webp"}
          alt="OpenCode 2.7.0 with oh-my-opencode-slim active, showing Orchestrator as the selected agent and /deepwork, /reflect, /preset, /interview, and /implement in the command palette."
          width={960}
          height={600}
          caption="oh-my-opencode-slim@3.0.11 switches the default agent to Orchestrator and adds five workflow commands on first load."
        >
          <p className="m-0">
            <a
              href="https://github.com/alvinunreal/oh-my-opencode-slim"
              target="_blank"
              rel="noopener noreferrer"
            >
              oh-my-opencode-slim
            </a>{" "}
            splits larger tasks across specialized subagents so you can route
            planning, exploration, UI work, and fixes to different models.
          </p>
          <p className="m-0">
            <strong>Verified result:</strong>{" "}
            <code>opencode plugin add oh-my-opencode-slim</code> loaded as{" "}
            <code>oh-my-opencode-slim 3.0.11</code>, added five specialist
            agents (<code>orchestrator</code>, <code>explorer</code>,{" "}
            <code>oracle</code>, <code>designer</code>, and <code>fixer</code>),
            registered <code>/deepwork</code>, <code>/reflect</code>,{" "}
            <code>/preset</code>, <code>/interview</code>, and{" "}
            <code>/implement</code>, and connected the <code>gh_grep</code> MCP
            server. By comparison, the heavier{" "}
            <a
              href="https://github.com/code-yeongyu/oh-my-openagent"
              target="_blank"
              rel="noopener noreferrer"
            >
              oh-my-opencode
            </a>{" "}
            (<code>5.1.203</code>, SUL-1.0, 71.7k stars, 384.2k 30-day npm
            downloads) loaded under <code>oh-my-openagent</code> but registered
            no commands or agents on bare install until its separate setup runs.
            We verified live agent and command registration without running
            multi-model subagent turns.
          </p>
          <p className="m-0">
            <strong>Drawback:</strong> it replaces OpenCode's default{" "}
            <code>General</code> and <code>Explore</code> agents and connects an
            external <code>gh_grep</code> MCP server automatically, adding extra
            moving parts and token spend when you only want single-agent edits.
          </p>
          <p className="m-0 text-sm text-[var(--b-text-secondary)]">
            MIT · 10.7k GitHub stars · 49.4k 30-day npm downloads (checked Dec
            29, 2026).
          </p>
        </TaskStep>
      </div>

      <div id="workit">
        <TaskStep
          title="4. Autonomous checks and GUI panel: @workit-dev/opencode"
          src={media + "/workit-commands.webp"}
          alt="OpenCode 2.7.0 command palette after enabling the Workit GUI plugin, showing /wk-bdd, /wk-ship, /wk-shape, /wk-debug, /wk-retro, /wk-review, and /wk-deslop."
          width={960}
          height={600}
          caption="After approving Workit's GUI capability prompt in OpenCode 2.7.0, typing /wk lists its workflow commands."
        >
          <p className="m-0">
            <a
              href="https://github.com/BrainerVirus/workit"
              target="_blank"
              rel="noopener noreferrer"
            >
              Workit
            </a>{" "}
            adds structured verification, independent review passes, and a
            status panel above the message box so you can see what an autonomous
            run completed while you stepped away.
          </p>
          <p className="m-0">
            <strong>Verified result:</strong>{" "}
            <code>opencode plugin add @workit-dev/opencode</code> loaded as{" "}
            <code>workit 4.4.0</code>, triggered OpenCode's native GUI plugin
            approval dialog, enabled cleanly on click, and registered 14{" "}
            <code>/wk-*</code> commands plus five role agents (
            <code>workit-implementer</code>, <code>workit-verifier</code>,{" "}
            <code>workit-reviewer</code>, <code>workit-decider</code>, and{" "}
            <code>workit-babysitter</code>). We exercised GUI approval and
            command loading in OpenCode 2.7.0's web client; native macOS Desktop
            and the companion <code>@workit-dev/cli</code> were not run end to
            end.
          </p>
          <p className="m-0">
            <strong>Drawback:</strong> it adds 14 slash commands and five agents
            to your pickers and expects Node 24+ plus the separate{" "}
            <code>@workit-dev/cli</code> for full automated check and merge
            runs.
          </p>
          <p className="m-0 text-sm text-[var(--b-text-secondary)]">
            MIT · 14.3k 30-day npm downloads (checked Dec 29, 2026).
          </p>
        </TaskStep>
      </div>

      <section
        aria-labelledby="more-picks-heading"
        className="grid min-w-0 border-t border-[var(--b-border-subtle)] pt-8"
      >
        <h2
          id="more-picks-heading"
          className="mb-2 text-2xl font-semibold tracking-tight"
        >
          Three more verified picks for memory, alerts, and tracing
        </h2>

        <div id="opencode-mem" className={splitRow + " border-t-0"}>
          <div className="grid min-w-0 gap-3">
            <h3 className="m-0 text-xl font-semibold">
              5. Local cross-session memory: opencode-mem
            </h3>
            <p className="m-0">
              <a
                href="https://github.com/tickernelz/opencode-mem"
                target="_blank"
                rel="noopener noreferrer"
              >
                opencode-mem
              </a>{" "}
              stores project decisions in an embedded local Turso vector
              database with no external account required.
            </p>
            <p className="m-0">
              <strong>Verified result:</strong>{" "}
              <code>opencode plugin add opencode-mem</code> loaded cleanly as{" "}
              <code>opencode-mem 3.3.0</code> and bootstrapped{" "}
              <code>~/.config/opencode/opencode-mem.jsonc</code> automatically
              on first startup. We verified load and config creation; multi-day
              recall quality was not exercised.
            </p>
            <p className="m-0">
              <strong>Drawback:</strong> OpenCode 2.7.0 already ships built-in{" "}
              <code>opencode.home-memory</code>; adding vector auto-capture
              spends extra background tokens and creates another local store to
              prune when old architecture notes go stale.
            </p>
            <p className="m-0 text-sm text-[var(--b-text-secondary)]">
              MIT · 2.0k GitHub stars · 51.4k 30-day npm downloads (checked Dec
              29, 2026).
            </p>
          </div>
          <TaskCode name="opencodeMemConfig" framed />
        </div>

        <div id="notifier" className={splitRow}>
          <div className="grid min-w-0 gap-3">
            <h3 className="m-0 text-xl font-semibold">
              6. Desktop and sound alerts: @mohak34/opencode-notifier
            </h3>
            <p className="m-0">
              <a
                href="https://github.com/mohak34/opencode-notifier"
                target="_blank"
                rel="noopener noreferrer"
              >
                opencode-notifier
              </a>{" "}
              plays a sound, shows a system popup, or runs a shell hook when
              OpenCode waits for permission, finishes, or hits an error.
            </p>
            <p className="m-0">
              <strong>Verified result:</strong>{" "}
              <code>opencode plugin add @mohak34/opencode-notifier</code> loaded
              cleanly as <code>opencode-notifier 1.4.0</code>. We verified
              install and server load in isolated headless sandboxes; OS popup
              and sound playback were not exercised in an interactive desktop
              session.
            </p>
            <p className="m-0">
              <strong>Drawback:</strong> it adds no slash commands or Desktop
              settings toggle, so tuning quiet hours or custom hooks means
              editing its JSON config file by hand, and remote servers need
              client-side config on your laptop for local popups.
            </p>
            <p className="m-0 text-sm text-[var(--b-text-secondary)]">
              MIT · 875 GitHub stars · 26.8k 30-day npm downloads (checked Dec
              29, 2026).
            </p>
          </div>
          <TaskCode
            label="~/.config/opencode/opencode-notifier.json"
            name="opencodeNotifierConfig"
          />
        </div>

        <div id="observability" className={splitRow + " pb-0"}>
          <div className="grid min-w-0 gap-3">
            <h3 className="m-0 text-xl font-semibold">
              7. Session tracing: @devtheops/opencode-plugin-otel (or Langfuse)
            </h3>
            <p className="m-0">
              <a
                href="https://github.com/DEVtheOPS/opencode-plugin-otel"
                target="_blank"
                rel="noopener noreferrer"
              >
                opencode-plugin-otel
              </a>{" "}
              exports session traces, tool calls, and token metrics over OTLP to
              Grafana, Datadog, or Jaeger. If your team already runs Langfuse,{" "}
              <a
                href="https://github.com/langfuse/opencode-observability-plugin"
                target="_blank"
                rel="noopener noreferrer"
              >
                @langfuse/opencode-observability-plugin
              </a>{" "}
              (<code>0.7.0</code>, MIT, 32.1k 30-day npm downloads) also loaded
              cleanly on OpenCode 2.7.0.
            </p>
            <p className="m-0">
              <strong>Verified result:</strong>{" "}
              <code>opencode plugin add @devtheops/opencode-plugin-otel</code>{" "}
              loaded as <code>devtheops.otel 2.1.0</code> and logged{" "}
              <code>telemetry disabled</code> by default until{" "}
              <code>OPENCODE_ENABLE_TELEMETRY</code> or config{" "}
              <code>enabled: true</code> is set. We verified load and safe
              default-off behavior without sending spans to an external
              collector.
            </p>
            <p className="m-0">
              <strong>Drawback:</strong> requires running an OTLP collector or
              Langfuse backend with separate credentials; solo developers rarely
              need more than OpenCode's built-in <code>opencode stats</code>.
            </p>
            <p className="m-0 text-sm text-[var(--b-text-secondary)]">
              MPL-2.0 · 160 GitHub stars · 150.8k 30-day npm downloads (checked
              Dec 29, 2026).
            </p>
          </div>
          <TaskCode name="opencodeOtelEnv" framed />
        </div>
      </section>

      <section
        id="layers"
        aria-labelledby="layers-heading"
        className="mt-10 grid min-w-0 gap-4 border-t border-[var(--b-border-subtle)] pt-8"
      >
        <div className="grid max-w-[74ch] gap-2">
          <h2
            id="layers-heading"
            className="m-0 text-2xl font-semibold tracking-tight"
          >
            CLI plugins vs Desktop plugins vs Agent-Native mods
          </h2>
          <p className="m-0 text-[var(--b-text-secondary)]">
            OpenCode separates server behavior, terminal UI, and experimental
            Desktop panels. Knowing which layer a feature lives in saves you
            from installing a plugin that cannot touch the screen you care
            about.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--b-border-subtle)] text-xs font-semibold uppercase tracking-wide text-[var(--b-text-secondary)]">
                <th className="py-3 pe-4">Extension layer</th>
                <th className="py-3 pe-4">Where you configure it</th>
                <th className="py-3 pe-4">What it can change</th>
                <th className="py-3">Where it runs</th>
              </tr>
            </thead>
            <tbody>
              {layers.map((row) => (
                <tr
                  key={row.layer}
                  className="border-b border-[var(--b-border-subtle)] align-top"
                >
                  <th scope="row" className="py-3 pe-4 font-medium">
                    {row.layer}
                  </th>
                  <td className="py-3 pe-4 text-[var(--b-text-secondary)]">
                    {row.where}
                  </td>
                  <td className="py-3 pe-4">{row.adds}</td>
                  <td className="py-3 text-[var(--b-text-secondary)]">
                    {row.reach}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section
        id="setup"
        aria-labelledby="setup-heading"
        className="mt-10 grid min-w-0 border-t border-[var(--b-border-subtle)] pt-8"
      >
        <h2
          id="setup-heading"
          className="mb-6 text-2xl font-semibold tracking-tight"
        >
          Install, check, disable, and remove plugins
        </h2>

        <div className={splitRow + " border-t-0 pt-0"}>
          <div className="grid min-w-0 gap-3">
            <h3 className="m-0 text-xl font-semibold">
              Manage global plugins from the CLI
            </h3>
            <p className="m-0">
              Use <code>opencode plugin add</code> to install an npm or Git
              plugin into your global config, <code>opencode plugin list</code>{" "}
              to confirm it actually loaded with a version number, and{" "}
              <code>opencode plugin remove</code> to take it back out.
            </p>
            <p className="m-0">
              OpenCode's plugin installer skips npm postinstall scripts by
              default, and bare package names stay on the installed version
              until you run <code>opencode plugin update</code> (append{" "}
              <code>@latest</code> if you want automatic daily checks).
            </p>
          </div>
          <TaskCode name="opencodePluginCli" framed />
        </div>

        <div className={splitRow}>
          <div className="grid min-w-0 gap-3">
            <h3 className="m-0 text-xl font-semibold">
              Pin plugins per repository or disable a noisy one
            </h3>
            <p className="m-0">
              For team projects, list plugins in a repo-root{" "}
              <code>opencode.jsonc</code> under the plural{" "}
              <code>"plugins"</code> key. Prefix any built-in or installed
              plugin ID with <code>-</code> to turn it off without uninstalling
              it.
            </p>
            <p className="m-0">
              In OpenCode Desktop, open{" "}
              <strong>Settings &gt; Extensions &gt; Plugins</strong> to toggle a
              plugin's desktop panel on or off, or reload it after an error.
            </p>
          </div>
          <TaskCode label="opencode.jsonc" name="opencodePluginProjectJson" />
        </div>

        <div className={splitRow + " pb-0"}>
          <div className="grid min-w-0 gap-3">
            <h3 className="m-0 text-xl font-semibold">
              What you do not need a plugin for anymore
            </h3>
            <p className="m-0">
              Older OpenCode V1 lists still recommend OAuth sign-in plugins,
              cron schedulers, and goal-loop plugins. Running{" "}
              <code>opencode plugin list --builtin</code> on OpenCode 2.7.0
              shows 115 built-in plugins already active, including native auth
              for ChatGPT, Claude, GitHub Copilot, GitLab, Google, Ollama, LM
              Studio, and OpenRouter, plus <code>/goal</code>,{" "}
              <code>/automation</code>, <code>opencode.home-memory</code>, and
              web search integrations.
            </p>
          </div>
          <div className="grid min-w-0 gap-3">
            <details className="rounded-lg border border-[var(--b-border-subtle)] p-4 text-sm">
              <summary className="cursor-pointer font-medium">
                Troubleshooting: V1 plugins, Desktop warnings, and --standalone
              </summary>
              <div className="mt-3 grid gap-3 text-[var(--b-text-secondary)]">
                <p className="m-0">
                  <strong>
                    Installed cleanly, but <code>opencode plugin list</code>{" "}
                    shows <code>-</code>:
                  </strong>{" "}
                  the package likely targets OpenCode V1 (
                  <code>@opencode-ai/plugin</code>) instead of V2 (
                  <code>@opencode/plugin</code>). When we tested V1-only{" "}
                  <code>opencode-scheduler@1.3.0</code> on OpenCode 2.7.0,{" "}
                  <code>opencode plugin add</code> succeeded, then the server
                  logged <code>PluginModule.LoadError</code> because V1 exports
                  do not match V2's default <code>Plugin.define</code> shape.
                  Remove it with <code>opencode plugin remove</code> and check
                  the{" "}
                  <a
                    href="https://opencode.ai/docs/build/plugins/migrate-v1/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline underline-offset-4"
                  >
                    V1 migration guide
                  </a>
                  .
                </p>
                <p className="m-0">
                  <strong>Desktop ignores a plugin's GUI panel:</strong>{" "}
                  OpenCode 2.7.0 Desktop dropped legacy CommonJS{" "}
                  <code>./gui-experimental</code> bundles in favor of a{" "}
                  <code>plugin.toml</code> manifest (contract <code>1.22</code>
                  ). In our test, <code>@mastra/opencode@0.2.1</code> printed an
                  install warning because its <code>./gui-experimental</code>{" "}
                  export is still a <code>.cjs</code> file, whereas{" "}
                  <code>@workit-dev/opencode@4.4.0</code> shipped a valid{" "}
                  <code>plugin.toml</code> and prompted to enable cleanly.
                </p>
                <p className="m-0">
                  <strong>
                    <code>opencode plugin list --standalone</code> says "No
                    plugins found":
                  </strong>{" "}
                  a cold standalone invocation can query before background
                  plugin loading finishes. Check against your active{" "}
                  <code>opencode</code> session or a running{" "}
                  <code>opencode serve</code> instance instead.
                </p>
              </div>
            </details>

            <details className="rounded-lg border border-[var(--b-border-subtle)] p-4 text-sm">
              <summary className="cursor-pointer font-medium">
                Selection method and test environment (December 29, 2026)
              </summary>
              <div className="mt-3 grid gap-3 text-[var(--b-text-secondary)]">
                <p className="m-0">
                  We surveyed packages on npm matching OpenCode plugin keywords
                  and cross-checked the official OpenCode ecosystem list and
                  GitHub repositories. We excluded packages that only depend on
                  legacy <code>@opencode-ai/plugin</code> V1, unverified forks,
                  and third-party sign-in plugins duplicated by OpenCode 2.7.0's
                  built-in providers.
                </p>
                <p className="m-0">
                  Every recommended package was installed and loaded on OpenCode{" "}
                  <code>v2.7.0</code> in a fresh, credential-free sandbox (empty{" "}
                  <code>HOME</code> and XDG config/data/cache directories, zero
                  API keys). We verified package install, server load,
                  registered slash commands, agents, config bootstrap, and
                  Workit's GUI approval prompt in OpenCode's web UI; paid model
                  turns, audio popups, external OTLP/Langfuse collectors, and
                  native macOS Desktop panels were not exercised end to end.
                </p>
              </div>
            </details>
          </div>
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
            Customize OpenCode further
          </h2>
          <p className="m-0">
            Plugins can only hook the surfaces OpenCode exposes. With{" "}
            <a
              href="/apps/store/opencode/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Agent-Native
            </a>
            , you can use your own agent to customize OpenCode's source
            directly.
          </p>
          <p className="m-0">
            Try “Add a keyboard shortcut to jump to the next unreviewed diff
            file and keep my reviewed checkmarks across restarts.”
          </p>
          <p className="m-0">
            Or try a{" "}
            <a
              href="/apps/store/opencode/#mods"
              target="_blank"
              rel="noopener noreferrer"
            >
              community mod
            </a>{" "}
            like Review progress or Diff bookmarks.
          </p>
          <StoreActions
            type="app"
            id="opencode"
            guide="task"
            agentNativeLabel="Get OpenCode with Agent-Native"
            agentNativeDescription="Add features with your own coding agent."
          />
        </div>

        <TaskStep
          title="Review progress"
          src="/store-preview/mods/opencode-review.webp"
          alt="OpenCode review panel with Review progress enabled, showing changed files marked reviewed and a progress counter."
          width={960}
          height={600}
          caption="Mark each changed file reviewed to jump straight to the next unreviewed diff; new agent edits clear that file's mark automatically."
        >
          <p className="m-0">
            <a href="/apps/mods/opencode-review/">Review progress</a> adds
            per-file reviewed marks inside OpenCode's native diff panel so you
            always know what is left to check after a multi-file run.
          </p>
          <p className="m-0">
            Marks stay saved per session across restarts, and the rest of the
            diff viewer, comments, and file tree stay untouched.
          </p>
          <StoreActions type="mod" id="opencode-review" outline align="start" />
        </TaskStep>

        <TaskStep
          title="Diff bookmarks"
          src="/store-preview/mods/opencode-diff-bookmarks.webp"
          alt="OpenCode diff panel with Diff bookmarks enabled, showing pinned diff hunks and reviewed progress in the native toolbar."
          width={1920}
          height={1200}
          caption="Press B to pin a diff hunk, M to mark a file reviewed, and Alt+[ or Alt+] to jump between bookmarked spots."
        >
          <p className="m-0">
            <a href="/apps/mods/opencode-diff-bookmarks/">Diff bookmarks</a>{" "}
            lets you pin specific files or diff hunks to revisit later and shows
            a workspace reviewed count (such as 3/7 reviewed) in the toolbar.
          </p>
          <p className="m-0">
            The jump rail appears only while bookmarks exist and clears
            automatically when a file's diff changes.
          </p>
          <StoreActions
            type="mod"
            id="opencode-diff-bookmarks"
            outline
            align="start"
          />
        </TaskStep>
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
