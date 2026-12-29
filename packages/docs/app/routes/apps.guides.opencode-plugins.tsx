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
    scope: "CLI, Web, Desktop + local browser UI",
    tradeoff:
      "Slash commands like /plannotator-review also need the companion plannotator CLI binary",
  },
  {
    job: "Delegate across specialist agents and presets",
    plugin: "oh-my-opencode-slim",
    href: "#oh-my-opencode-slim",
    repo: "https://github.com/alvinunreal/oh-my-opencode-slim",
    install: "opencode plugin add oh-my-opencode-slim",
    scope: "CLI, Web, Desktop",
    tradeoff:
      "Needs oh-my-opencode-slim.jsonc presets before /preset works; extra agents use more tokens",
  },
  {
    job: "Compress oversized context in long sessions",
    plugin: "@tarquinen/opencode-dcp",
    href: "#dcp",
    repo: "https://github.com/Opencode-DCP/opencode-dynamic-context-pruning",
    install: "opencode plugin add @tarquinen/opencode-dcp",
    scope: "CLI, Web, Desktop",
    tradeoff:
      "Maintainer recommends Sleev for new users; pruning can hurt prompt-cache hits",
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
          Start with three plugins that earned a spot in hands-on{" "}
          <strong>OpenCode 2.7.0</strong> runs:{" "}
          <a href="#plannotator">
            <code>@plannotator/opencode</code>
          </a>{" "}
          for visual plan and git-diff review before approving edits,{" "}
          <a href="#oh-my-opencode-slim">
            <code>oh-my-opencode-slim</code>
          </a>{" "}
          for specialist subagents and model presets, and{" "}
          <a href="#dcp">
            <code>@tarquinen/opencode-dcp</code>
          </a>{" "}
          for compressing oversized session context (though DCP&apos;s
          maintainer now recommends{" "}
          <a href="https://sleev.ai" target="_blank" rel="noreferrer">
            Sleev
          </a>{" "}
          for new users).
        </p>
        <p>
          <strong>A successful install does not prove a plugin loaded.</strong>{" "}
          OpenCode 2.7.0 still writes legacy OpenCode 1 packages into{" "}
          <code>opencode.json</code> with exit code 0, then skips them on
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
            Each pick below uses the OpenCode 2 plugin format and ran its core
            workflow end to end in OpenCode 2.7.0. Popular packages we could not
            exercise end to end are listed in the method section at the bottom
            instead of recommended here.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--b-border-subtle)] text-xs font-semibold uppercase tracking-wide text-[var(--b-text-secondary)]">
                <th className="py-3 pe-4">Everyday job</th>
                <th className="py-3 pe-4">Plugin</th>
                <th className="py-3 pe-4">Install</th>
                <th className="py-3 pe-4">Scope</th>
                <th className="py-3">Key tradeoff</th>
              </tr>
            </thead>
            <tbody>
              {picks.map((pick) => (
                <tr
                  key={pick.plugin}
                  className="border-b border-[var(--b-border-subtle)] align-top"
                >
                  <td className="py-3 pe-4 font-medium">{pick.job}</td>
                  <td className="py-3 pe-4">
                    <a
                      href={pick.href}
                      className="font-mono text-xs underline underline-offset-4"
                    >
                      {pick.plugin}
                    </a>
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
                    {pick.tradeoff}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section
        id="builtins"
        aria-labelledby="builtins-heading"
        className="mt-2 grid min-w-0 max-w-[74ch] gap-3 border-t border-[var(--b-border-subtle)] py-7"
      >
        <h2
          id="builtins-heading"
          className="m-0 text-2xl font-semibold tracking-tight"
        >
          Start with what OpenCode 2.7.0 already builds in
        </h2>
        <p className="m-0 text-[var(--b-text-secondary)]">
          Before installing any third-party package, run{" "}
          <code>opencode plugin list --builtin</code>. OpenCode 2.7.0 already
          ships <strong>115 active built-in plugins</strong> covering jobs that
          older guides still recommend external packages for:
        </p>
        <ul className="m-0 grid list-disc gap-2 ps-5 text-[var(--b-text-secondary)]">
          <li>
            <strong>Provider sign-in and local models:</strong> built-ins
            already handle ChatGPT, Claude Agent, GitHub Copilot, GitLab, Google
            AI Plan, Ollama, LM Studio, OpenRouter, and Poe. Skip older
            third-party auth plugins.
          </li>
          <li>
            <strong>Goals, automations, memory, and web search:</strong>{" "}
            <code>/goal</code>, <code>/automation</code>,{" "}
            <code>opencode.home-memory</code>, and search adapters (Exa,
            Firecrawl, Parallel, Perplexity, Tavily, TinyFish) are included out
            of the box.
          </li>
          <li>
            <strong>Session notifications:</strong> try OpenCode&apos;s native
            Desktop and terminal attention cues first. In OpenCode 2,{" "}
            <code>@mohak34/opencode-notifier</code> only fires desktop popups
            and sounds in the terminal; Desktop, Web, and{" "}
            <code>opencode run</code> only execute server-side commands.
          </li>
        </ul>
      </section>

      <div id="plannotator">
        <TaskStep
          title="1. Review plans and git diffs visually with Plannotator"
          src={`${media}/plannotator-diff-review.webp`}
          alt="Plannotator interactive code review opened from OpenCode on src/invoices.ts with an inline comment on Math.floor and Send feedback button."
          width={2360}
          height={1400}
          caption="Plannotator diff review opened via /plannotator-review with an inline comment on src/invoices.ts queued to send back to OpenCode."
        >
          <p className="m-0">
            <a
              href="https://github.com/backnotprop/plannotator"
              target="_blank"
              rel="noreferrer"
            >
              <code>@plannotator/opencode</code>
            </a>{" "}
            gives you a local browser review UI for plans and git diffs so you
            can annotate specific lines instead of reading raw diffs in chat.
          </p>
          <p className="m-0">
            Running <code>/plannotator-review</code> on uncommitted changes
            opens the diff editor on <code>src/invoices.ts</code>, lets you pin
            a note on a rounding bug, and sends structured feedback straight
            back to the active session.
          </p>
          <p className="m-0 text-[var(--b-text-secondary)]">
            <strong>Drawback:</strong> the npm package handles{" "}
            <code>submit_plan</code> on its own, while slash commands like{" "}
            <code>/plannotator-review</code> and{" "}
            <code>/plannotator-annotate</code> also require the companion{" "}
            <code>plannotator</code> CLI binary in your <code>PATH</code>. It
            also opens a local browser tab rather than staying inside the
            terminal.
          </p>
          <TaskCode
            name="opencodePluginInstallPlannotator"
            label="Install Plannotator"
          />
        </TaskStep>
      </div>

      <div id="oh-my-opencode-slim">
        <TaskStep
          title="2. Delegate across specialist agents with oh-my-opencode-slim"
          src={`${media}/slim-orchestrator.webp`}
          alt="OpenCode 2.7.0 running oh-my-opencode-slim where Orchestrator delegates inspecting src/invoices.ts to the Explorer subagent."
          width={2160}
          height={1280}
          caption="Orchestrator delegating a discount-rounding lookup to Explorer in OpenCode 2.7.0 and reporting the next step."
        >
          <p className="m-0">
            <a
              href="https://github.com/alvinunreal/oh-my-opencode-slim"
              target="_blank"
              rel="noreferrer"
            >
              <code>oh-my-opencode-slim</code>
            </a>{" "}
            adds a specialist team (<code>Orchestrator</code>,{" "}
            <code>Explorer</code>, <code>Oracle</code>, <code>Designer</code>,
            and <code>Fixer</code>) plus <code>/preset</code> so you can route
            different roles to different models.
          </p>
          <p className="m-0">
            Ask <code>Orchestrator</code> to audit a bug and it dispatches{" "}
            <code>Explorer</code> to inspect <code>src/invoices.ts</code> in a
            child session, then summarizes the finding and next edit without
            cluttering your main thread.
          </p>
          <p className="m-0 text-[var(--b-text-secondary)]">
            <strong>Drawback:</strong> installing the package registers the
            roles, but you still must define model mappings in{" "}
            <code>oh-my-opencode-slim.jsonc</code> before <code>/preset</code>{" "}
            works, and delegating across multiple agents increases token spend
            on simple edits.
          </p>
          <TaskCode
            name="opencodePluginInstallSlim"
            label="Install oh-my-opencode-slim"
          />
        </TaskStep>
      </div>

      <div id="dcp">
        <TaskStep
          title="3. Compress long sessions with Dynamic Context Pruning (DCP)"
          src={`${media}/dcp-compress.webp`}
          alt="OpenCode 2.7.0 session where Dynamic Context Pruning runs the compress tool to fold an earlier src/invoices.ts read into a compact summary."
          width={2160}
          height={1280}
          caption="DCP compress tool folding an earlier src/invoices.ts read into a summary block inside OpenCode 2.7.0."
        >
          <p className="m-0">
            <a
              href="https://github.com/Opencode-DCP/opencode-dynamic-context-pruning"
              target="_blank"
              rel="noreferrer"
            >
              <code>@tarquinen/opencode-dcp</code>
            </a>{" "}
            adds a <code>compress</code> tool and <code>/dcp</code> commands to
            replace noisy earlier tool outputs with short summaries before
            requests go to the model, leaving your saved transcript untouched.
          </p>
          <p className="m-0">
            After reading <code>src/invoices.ts</code>, the agent invokes{" "}
            <code>compress</code> to keep the rounding finding in context
            without carrying the full raw file output into later turns.
          </p>
          <p className="m-0 text-[var(--b-text-secondary)]">
            <strong>Drawback:</strong> DCP&apos;s maintainer recommends{" "}
            <a href="https://sleev.ai" target="_blank" rel="noreferrer">
              Sleev
            </a>{" "}
            for new users because active development moved there. Pruning
            earlier messages can also invalidate prompt-cache prefixes on cached
            providers, so do not expect lower bills. In addition,{" "}
            <code>/dcp context</code> writes an ignored status block visible in
            the terminal UI rather than the Web UI.
          </p>
          <TaskCode name="opencodePluginInstallDcp" label="Install DCP" />
        </TaskStep>
      </div>

      <section
        id="install-remove"
        aria-labelledby="install-remove-heading"
        className={splitRow}
      >
        <div className="grid min-w-0 gap-3">
          <h2
            id="install-remove-heading"
            className="m-0 text-2xl font-semibold tracking-tight"
          >
            Verify, pin, update, and remove plugins safely
          </h2>
          <p className="m-0 text-[var(--b-text-secondary)]">
            After installing any pick above, check{" "}
            <code>opencode plugin list</code> to confirm it prints a version
            instead of <code>-</code>. Keep updates and destructive removal
            separate from your install step, or pin versions per repository in{" "}
            <code>opencode.jsonc</code> (using a leading <code>-</code> to turn
            off a built-in).
          </p>
          <TaskCode
            name="opencodePluginVerifyAndUpdate"
            label="Verify loaded plugins and update"
          />
          <TaskCode
            name="opencodePluginRemove"
            label="Remove a plugin from global config"
          />
        </div>
        <div className="grid min-w-0 gap-3">
          <TaskCode
            name="opencodePluginProjectJson"
            label="Project-scoped opencode.jsonc"
          />
        </div>
      </section>

      <section
        id="layers"
        aria-labelledby="layers-heading"
        className="grid min-w-0 gap-4 border-t border-[var(--b-border-subtle)] py-7"
      >
        <div className="grid max-w-[74ch] gap-2">
          <h2
            id="layers-heading"
            className="m-0 text-2xl font-semibold tracking-tight"
          >
            CLI, Web, Desktop, and source mods
          </h2>
          <p className="m-0 text-[var(--b-text-secondary)]">
            OpenCode CLI, Web, and Desktop share the same OpenCode 2 server
            plugin runtime, while Desktop UI panels and Agent-Native source mods
            sit at separate layers.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--b-border-subtle)] text-xs font-semibold uppercase tracking-wide text-[var(--b-text-secondary)]">
                <th className="py-3 pe-4">Layer</th>
                <th className="py-3 pe-4">Where it lives</th>
                <th className="py-3 pe-4">What it adds</th>
                <th className="py-3">Where it runs</th>
              </tr>
            </thead>
            <tbody>
              {layers.map((row) => (
                <tr
                  key={row.layer}
                  className="border-b border-[var(--b-border-subtle)] align-top"
                >
                  <td className="py-3 pe-4 font-medium">{row.layer}</td>
                  <td className="py-3 pe-4 text-[var(--b-text-secondary)]">
                    {row.where}
                  </td>
                  <td className="py-3 pe-4 text-[var(--b-text-secondary)]">
                    {row.adds}
                  </td>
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
        id="customize"
        aria-labelledby="customize-heading"
        className="grid min-w-0 gap-2 border-t border-[var(--b-border-subtle)] pt-7"
      >
        <div className="grid max-w-[74ch] gap-3 pb-4">
          <h2
            id="customize-heading"
            className="m-0 text-2xl font-semibold tracking-tight"
          >
            Customize OpenCode further
          </h2>
          <p className="m-0 text-[var(--b-text-secondary)]">
            Plugins work within OpenCode&apos;s hook and tool APIs. When you
            want to change OpenCode&apos;s own diff viewer or toolbar directly,
            install OpenCode with Agent-Native Desktop and apply source mods or
            ask your own agent to tailor the app for your workflow.
          </p>
          <StoreActions
            type="app"
            id="opencode"
            align="start"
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
            per-file reviewed marks inside OpenCode&apos;s native diff panel so
            you always know what is left to check after a multi-file run.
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
            automatically when a file&apos;s diff changes.
          </p>
          <StoreActions
            type="mod"
            id="opencode-diff-bookmarks"
            outline
            align="start"
          />
        </TaskStep>
      </section>

      <details className="mt-4 rounded-xl border border-[var(--b-border-subtle)] bg-[var(--b-surface-subtle)] p-5 text-sm">
        <summary className="cursor-pointer font-semibold">
          Method, tested versions, exclusions, and V1 troubleshooting
        </summary>
        <div className="mt-4 grid gap-3 text-[var(--b-text-secondary)]">
          <p className="m-0">
            <strong>Tested on December 29, 2026</strong> with OpenCode{" "}
            <code>v2.7.0</code> in isolated credential-free sandboxes against a
            synthetic <code>billing-api</code> git repo and a local
            OpenAI-compatible dev endpoint for multi-turn tool and subagent
            runs. We did not rank by GitHub stars or download counts.
          </p>
          <p className="m-0">
            <strong>Actively exercised end to end:</strong>{" "}
            <code>@plannotator/opencode@0.29.61</code> with{" "}
            <code>plannotator 0.29.61</code> CLI binary (launched{" "}
            <code>/plannotator-review</code> and saved an inline diff
            annotation), <code>oh-my-opencode-slim@3.0.11</code> (configured{" "}
            <code>oh-my-opencode-slim.jsonc</code> presets, verified{" "}
            <code>/preset</code> switching, and ran <code>Orchestrator</code>{" "}
            delegating to <code>Explorer</code>), and{" "}
            <code>@tarquinen/opencode-dcp@3.2.2</code> (ran the{" "}
            <code>compress</code> tool and checked <code>/dcp context</code>{" "}
            behavior).
          </p>
          <p className="m-0">
            <strong>Excluded because their core job was not exercised:</strong>
          </p>
          <ul className="m-0 grid list-disc gap-2 ps-5">
            <li>
              <strong>
                <code>opencode-mem</code>:
              </strong>{" "}
              stores memories locally in Turso for manual search, while
              automatic capture sends conversation context to your chosen
              summarization provider. Omitted because multi-day recall was not
              exercised in a short sandbox run.
            </li>
            <li>
              <strong>
                <code>@mohak34/opencode-notifier</code>:
              </strong>{" "}
              desktop popups and sounds are terminal-only in OpenCode 2
              (Desktop, Web, and <code>opencode run</code> only execute server
              commands). Check built-in attention first.
            </li>
            <li>
              <strong>
                <code>@workit-dev/opencode@4.4.0</code>:
              </strong>{" "}
              ships an experimental Desktop GUI catch-up panel (
              <code>plugin.toml</code> contract <code>1.22</code>), but requires
              the separate <code>workit</code> CLI and workspace grants to
              populate it, so its panel was not exercised on its own.
            </li>
            <li>
              <strong>
                <code>@devtheops/opencode-plugin-otel</code> and{" "}
                <code>@langfuse/opencode-observability-plugin</code>:
              </strong>{" "}
              omitted because live OTLP and Langfuse collector ingestion was not
              exercised in our credential-free sandbox.
            </li>
          </ul>
          <p className="m-0">
            <strong>Troubleshooting V1 load failures:</strong> if a plugin
            installs with exit code 0 and prints <code>-</code> in{" "}
            <code>opencode plugin list</code>, check{" "}
            <code>~/.local/share/opencode/log/opencode.log</code> for{" "}
            <code>
              PluginModule.LoadError: Plugin must export a default definition
              with an id and an effect or setup function
            </code>{" "}
            (reproduced on <code>opencode-scheduler@1.3.0</code>). That means
            the package still targets OpenCode 1 (
            <code>@opencode-ai/plugin</code>) instead of OpenCode 2 (
            <code>@opencode/plugin</code>). Legacy <code>.cjs</code> Desktop GUI
            entries (observed on <code>@mastra/opencode@0.2.1</code>) also warn
            during <code>opencode plugin add</code> and skip the GUI bundle. See
            the{" "}
            <a
              href="https://opencode.ai/docs/build/plugins/migrate-v1/"
              target="_blank"
              rel="noreferrer"
            >
              OpenCode V1-to-V2 migration guide
            </a>
            .
          </p>
        </div>
      </details>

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
