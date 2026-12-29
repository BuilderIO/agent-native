// i18n-raw-literal-disable-file: English editorial guides have no localized route.

import { IconCheck, IconX } from "@tabler/icons-react";
import { useLoaderData } from "react-router";

import {
  FurtherReading,
  TaskCode,
  TaskGuide,
  TaskHero,
  TaskStep,
} from "../components/store-site/task-guide";
import { claudeGuide } from "../components/store-site/task-pages";

export { storePageLoader as loader } from "../components/store-site/store-site-flag";

export const meta = () => [
  { title: claudeGuide.title + " | Agent-Native" },
  { name: "description", content: claudeGuide.description },
];

const media = "/store-preview/guides/claude-md";

const realRepos = [
  {
    name: "Bun",
    icon: "/store-preview/brands/bun.png",
    label: "oven-sh/bun · CLAUDE.md",
    snippet: "bunExcerpt",
    sourceHref: "https://github.com/oven-sh/bun/blob/main/CLAUDE.md",
    sourceText: "oven-sh/bun/CLAUDE.md",
    licenseHref: "https://github.com/oven-sh/bun/blob/main/LICENSE.md",
    licenseText: "MIT",
    takeaways: [
      "Opens with the command trap that wastes the most time: bare bun test skips your compiled debug build.",
      "States the explicit exception right below it: packages/bun-types/**/*.d.ts changes need no rebuild.",
      "Gives single-file, fuzzy and filtered test commands so Claude verifies changes in seconds.",
    ],
  },
  {
    name: "Sentry",
    icon: "/store-preview/brands/sentry.png",
    label: "getsentry/sentry · AGENTS.md",
    snippet: "sentryExcerpt",
    sourceHref: "https://github.com/getsentry/sentry/blob/master/AGENTS.md",
    sourceText: "getsentry/sentry/AGENTS.md",
    secondaryHref: "https://github.com/getsentry/sentry/blob/master/CLAUDE.md",
    secondaryText: "CLAUDE.md",
    licenseHref: "https://github.com/getsentry/sentry/blob/master/LICENSE.md",
    licenseText: "FSL-1.1-Apache-2.0",
    takeaways: [
      "Keeps CLAUDE.md to a single line (@AGENTS.md) so every coding agent shares one source of truth.",
      "Warns against running bare pytest and points agents to .artifacts/dev.log since they cannot see the devserver terminal.",
      "Delegates heavy setup and migrations to skills (setup-dev, generate-migration) instead of inflating the root file.",
    ],
  },
  {
    name: "Claude Code Action",
    icon: "/store-preview/brands/claude-code.png",
    label: "anthropics/claude-code-action · CLAUDE.md",
    snippet: "claudeActionExcerpt",
    sourceHref:
      "https://github.com/anthropics/claude-code-action/blob/main/CLAUDE.md",
    sourceText: "anthropics/claude-code-action/CLAUDE.md",
    licenseHref:
      "https://github.com/anthropics/claude-code-action/blob/main/LICENSE",
    licenseText: "MIT",
    takeaways: [
      "Fits commands and the single entrypoint (src/entrypoints/run.ts) into a few scannable lines.",
      "Lists real footguns with reasons: token revocation stays in action.yml always() so crashes still clean up.",
      "Calls out test boundaries up front so Claude knows integration tests live in another repo.",
    ],
  },
] as const;

const keepOrCut = [
  {
    cut: "Write clean, maintainable code and handle every error carefully.",
    keep: "Follow packages/api/src/routes/invoices.ts (Zod schema + typed errors).",
    why: "One real file sets the pattern; generic advice wastes tokens.",
  },
  {
    cut: "This repo uses TypeScript, React and Postgres. src/components holds UI...",
    keep: "packages/api/src/legacy-v1/ is frozen for old webhooks. Do not copy it.",
    why: "Claude reads package.json and folders itself; document exceptions instead.",
  },
  {
    cut: "CRITICAL: ALWAYS use the auth helper. NEVER bypass it.",
    keep: "Validate session cookies with requireSession() on authenticated routes.",
    why: "Anthropic warns all-caps legacy wording can make newer models over-apply helpers.",
  },
  {
    cut: "Use 2 spaces, sorted imports, trailing commas and no unused vars.",
    keep: "Run pnpm check:changed before finishing; enforce style in a hook or CI.",
    why: "CLAUDE.md is guidance, not enforcement; hooks and linters never forget.",
  },
  {
    cut: "Run the tests before finishing.",
    keep: "Run pnpm --filter @acme/api test -- --run <file> (bare pnpm test watches).",
    why: "File-scoped commands verify edits fast without hanging in watch mode.",
  },
] as const;

const mechanismRows = [
  [
    "Root CLAUDE.md",
    "Repo-wide commands, entrypoints and traps needed on every session.",
  ],
  [
    "CLAUDE.local.md",
    "Gitignored personal sandbox URLs, test data or machine quirks.",
  ],
  [
    ".claude/rules/*.md",
    "Directory or glob rules with paths: frontmatter (or subdirectory CLAUDE.md); loads on demand.",
  ],
  [
    ".claude/skills/<name>/SKILL.md",
    "Multi-step workflows and reference playbooks; loads on demand or via /<name>.",
  ],
  [
    "Hooks (.claude/settings.json) or CI",
    "Formatting, linting and hard safety blocks that must run every time.",
  ],
] as const;

export default function Page() {
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <TaskHero app="claude" title={claudeGuide.title}>
        Put the commands, unusual conventions and traps Claude cannot infer from
        your code into a short <code>CLAUDE.md</code>. Skip folder tours, linter
        rules and all-caps warnings written for older models.
      </TaskHero>

      <section className="grid items-start gap-6 border-t border-[var(--b-border-subtle)] py-7 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] md:gap-10 md:py-9">
        <div className="grid min-w-0 gap-4">
          <h2 className="text-2xl font-semibold leading-tight tracking-tight">
            Start with a project-specific CLAUDE.md
          </h2>
          <p>
            Copy this to your repo root and swap in your own commands and paths.
          </p>
          <ul className="list-disc space-y-2 ps-5 text-sm sm:text-base">
            <li>
              <strong>Exact commands:</strong> fast single-file test run plus
              the watch-mode warning.
            </li>
            <li>
              <strong>Exemplar &amp; legacy folder:</strong> one file to imitate
              and one frozen folder to skip, with <em>why</em>.
            </li>
            <li>
              <strong>Hidden traps:</strong> zero-downtime migration rules and
              local mock prerequisites.
            </li>
          </ul>
          <p className="text-sm text-[var(--b-text-secondary)]">
            Run <code>/init</code> in Claude Code to draft from your repo (set{" "}
            <code>CLAUDE_CODE_NEW_INIT=1</code> for an interactive setup), then
            cut anything Claude can read in <code>package.json</code>.
          </p>
        </div>
        <TaskCode name="claudeStarter" label="CLAUDE.md" />
      </section>

      <section className="grid gap-7 border-t border-[var(--b-border-subtle)] py-7 md:py-9">
        <div className="grid max-w-[72ch] gap-2">
          <h2 className="text-2xl font-semibold leading-tight tracking-tight">
            Real CLAUDE.md files worth learning from
          </h2>
          <p className="text-[var(--b-text-secondary)]">
            Excerpts from three active open-source repos. Scroll each window to
            inspect the patterns they use.
          </p>
        </div>
        <div className="grid gap-7 divide-y divide-[var(--b-border-subtle)]">
          {realRepos.map((item, idx) => (
            <div
              key={item.name}
              className={
                (idx > 0 ? "pt-7 " : "") +
                "grid items-start gap-5 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] md:gap-10"
              }
            >
              <div className="grid min-w-0 gap-3">
                <div className="flex items-start gap-3">
                  <img
                    src={item.icon}
                    alt=""
                    width={28}
                    height={28}
                    loading="lazy"
                    decoding="async"
                    className="mt-0.5 size-7 shrink-0 rounded-md object-contain"
                  />
                  <div className="grid min-w-0 gap-1">
                    <h3 className="text-xl font-semibold leading-tight tracking-tight">
                      {item.name}
                    </h3>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--b-text-secondary)]">
                      <a
                        className="underline underline-offset-4"
                        href={item.sourceHref}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {item.sourceText}
                      </a>
                      {"secondaryHref" in item && (
                        <a
                          className="underline underline-offset-4"
                          href={item.secondaryHref}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {item.secondaryText}
                        </a>
                      )}
                      <a
                        className="underline underline-offset-4"
                        href={item.licenseHref}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {item.licenseText} license
                      </a>
                    </div>
                  </div>
                </div>
                <ul className="list-disc space-y-2 ps-5 text-sm sm:text-base">
                  {item.takeaways.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              </div>
              <div className="min-w-0 [&_.task-code]:max-h-[300px] [&_.task-code]:overflow-y-auto [&_.task-code]:pe-2">
                <TaskCode name={item.snippet} label={item.label} />
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-5 border-t border-[var(--b-border-subtle)] py-7 md:py-9">
        <div className="grid max-w-[78ch] gap-2">
          <h2 className="text-2xl font-semibold leading-tight tracking-tight">
            What to cut and what to keep
          </h2>
          <p className="text-[var(--b-text-secondary)]">
            Grounded in{" "}
            <a
              href="https://claude.dev/blog/rethinking-claude-code-best-practices/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Anthropic’s updated best practices
            </a>{" "}
            and{" "}
            <a
              href="https://code.claude.com/docs/en/memory"
              target="_blank"
              rel="noopener noreferrer"
            >
              memory docs
            </a>
            : shorter, concrete facts beat boilerplate.
          </p>
        </div>
        <div className="divide-y divide-[var(--b-border-subtle)] border-y border-[var(--b-border-subtle)] text-sm">
          <div className="hidden py-3 text-xs font-semibold uppercase tracking-wide text-[var(--b-text-secondary)] md:grid md:grid-cols-[minmax(0,0.95fr)_minmax(0,1.25fr)_minmax(0,1fr)] md:gap-6">
            <div className="flex items-center gap-1.5">
              <IconX size={14} aria-hidden />
              <span>Cut this</span>
            </div>
            <div className="flex items-center gap-1.5 text-[var(--b-text-primary)]">
              <IconCheck size={14} aria-hidden />
              <span>Write this instead</span>
            </div>
            <div>Why</div>
          </div>
          {keepOrCut.map(({ cut, keep, why }) => (
            <div
              key={cut}
              className="grid gap-2 py-3.5 md:grid-cols-[minmax(0,0.95fr)_minmax(0,1.25fr)_minmax(0,1fr)] md:gap-6"
            >
              <div className="min-w-0 text-[var(--b-text-secondary)]">
                <span className="me-1.5 text-xs font-semibold uppercase tracking-wide md:hidden">
                  Cut:
                </span>
                “{cut}”
              </div>
              <div className="min-w-0 font-medium">
                <span className="me-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--b-text-secondary)] md:hidden">
                  Instead:
                </span>
                {keep}
              </div>
              <div className="min-w-0 text-[var(--b-text-secondary)]">
                <span className="me-1.5 text-xs font-semibold uppercase tracking-wide md:hidden">
                  Why:
                </span>
                {why}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-7 border-t border-[var(--b-border-subtle)] py-7 md:py-9">
        <h2 className="text-2xl font-semibold leading-tight tracking-tight">
          Helpful tips
        </h2>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="grid content-start gap-2 rounded-lg border border-[var(--b-border-subtle)] p-5">
            <h3 className="text-lg font-semibold leading-tight">
              Add a rule on the second mistake
            </h3>
            <p className="text-sm">
              Start small and let real sessions write your rules. In{" "}
              <a
                href="https://www.builder.io/blog/agents-md"
                target="_blank"
                rel="noopener noreferrer"
              >
                Steve Sewell’s Builder.io AGENTS.md guide
              </a>
              , the habit is to add a rule the second time you see the same
              mistake. Anthropic’s{" "}
              <a
                href="https://code.claude.com/docs/en/memory"
                target="_blank"
                rel="noopener noreferrer"
              >
                memory docs
              </a>{" "}
              recommend the same trigger, plus code-review catches.
            </p>
          </div>
          <div className="grid content-start gap-2 rounded-lg border border-[var(--b-border-subtle)] p-5">
            <h3 className="text-lg font-semibold leading-tight">
              Prune stale rules with /doctor prompt-audit
            </h3>
            <p className="text-sm">
              In Claude Code v2.1.283+, run <code>/doctor prompt-audit</code>{" "}
              (or pass one path like{" "}
              <code>/doctor prompt-audit .claude/skills/deploy</code>) to flag
              broken commands, contradictions and legacy-model phrasing across{" "}
              <code>CLAUDE.md</code>, <code>AGENTS.md</code>, rules and skills.
              It prints proposed diffs without editing files (requires the
              bundled <code>/claude-api</code> skill).
            </p>
          </div>
        </div>

        <div className="grid gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-lg font-semibold leading-tight">
              Put each rule in the right layer
            </h3>
            <a
              className="text-sm text-[var(--b-text-secondary)] underline underline-offset-4"
              href="https://code.claude.com/docs/en/features-overview"
              target="_blank"
              rel="noopener noreferrer"
            >
              Anthropic extension overview
            </a>
          </div>
          <div className="divide-y divide-[var(--b-border-subtle)] border-y border-[var(--b-border-subtle)] text-sm">
            {mechanismRows.map(([layer, role]) => (
              <div
                key={layer}
                className="grid gap-1 py-2.5 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.6fr)] md:gap-6"
              >
                <div className="font-medium">{layer}</div>
                <div className="text-[var(--b-text-secondary)]">{role}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="grid items-start gap-5 pt-1 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] md:gap-10">
          <div className="grid min-w-0 gap-2">
            <h3 className="text-lg font-semibold leading-tight">
              Scope folder-specific rules with paths:
            </h3>
            <p className="text-sm sm:text-base">
              Move directory or file-type rules into{" "}
              <code>.claude/rules/*.md</code> with a <code>paths:</code> YAML
              list. Claude strips the frontmatter and loads the rule only when
              working on matching files.
            </p>
          </div>
          <TaskCode name="claudePathRule" label=".claude/rules/migrations.md" />
        </div>

        <div className="grid items-start gap-5 border-t border-[var(--b-border-subtle)] pt-6 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] md:gap-10">
          <div className="grid min-w-0 gap-2.5">
            <h3 className="text-lg font-semibold leading-tight">
              Share one AGENTS.md across tools
            </h3>
            <p className="text-sm sm:text-base">
              In Claude Code v2.1.277+, Claude reads <code>AGENTS.md</code> and{" "}
              <code>.claude/AGENTS.md</code> natively whenever there is no{" "}
              <code>CLAUDE.md</code>, <code>.claude/CLAUDE.md</code> or{" "}
              <code>CLAUDE.local.md</code> in your working directory or above
              it.
            </p>
            <p className="text-sm text-[var(--b-text-secondary)]">
              Adding <code>CLAUDE.local.md</code> suppresses{" "}
              <code>AGENTS.md</code> under the default{" "}
              <code>claude-md-or-agents-md</code> setting; open{" "}
              <code>/config</code> and set <strong>Project instructions</strong>{" "}
              to <code>claude-md-and-agents-md</code> to load both, or import{" "}
              <code>@AGENTS.md</code> from <code>CLAUDE.md</code>.
            </p>
            <p className="text-sm text-[var(--b-text-secondary)]">
              Want an open-source agent that reads the same{" "}
              <code>AGENTS.md</code> file (and prefers it when both files
              exist)? Install{" "}
              <a href="/apps/store/opencode/">OpenCode through Agent-Native</a>{" "}
              to customize it with your own coding agent or add community mods
              such as <a href="/apps/mods/opencode-review/">Review progress</a>{" "}
              and{" "}
              <a href="/apps/mods/opencode-diff-bookmarks/">Diff bookmarks</a>,
              or{" "}
              <a href="/apps/alternatives/claude-code/">
                compare Claude Code alternatives
              </a>
              .
            </p>
          </div>
          <TaskCode name="agentsShare" label="CLAUDE.md" />
        </div>
      </section>

      <TaskStep
        title="Troubleshooting: check which instructions loaded"
        width={1280}
        height={652}
        src={media + "/context"}
        caption="Run /context all to confirm CLAUDE.md appears under Memory files. Token count varies by file."
      >
        <ul className="list-disc space-y-2 ps-5 text-sm sm:text-base">
          <li>
            <strong>Confirm load:</strong> start <code>claude</code> from your
            project root, enter <code>/context all</code> and check{" "}
            <strong>Memory files</strong>.
          </li>
          <li>
            <strong>Missing file:</strong> check <code>pwd</code>, verify{" "}
            <code>CLAUDE.md</code> or <code>.claude/CLAUDE.md</code> spelling
            and run <code>/memory</code> to inspect full paths.
          </li>
          <li>
            <strong>Scoped files:</strong> subdirectory files and{" "}
            <code>paths:</code> rules appear only after Claude opens a matching
            file.
          </li>
          <li>
            <strong>Verify output:</strong> loading confirms Claude saw the
            file, not that it obeyed every line; check the diff and tests.
          </li>
        </ul>
      </TaskStep>

      <FurtherReading
        links={[
          [
            "How Claude Code loads CLAUDE.md and AGENTS.md",
            "https://code.claude.com/docs/en/memory",
          ],
          [
            "Rethinking Claude Code best practices (Anthropic)",
            "https://claude.dev/blog/rethinking-claude-code-best-practices/",
          ],
          [
            "Compare Claude Code alternatives",
            "/apps/alternatives/claude-code/",
          ],
        ]}
      />
    </TaskGuide>
  );
}
