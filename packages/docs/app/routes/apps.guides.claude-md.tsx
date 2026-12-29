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

const keepOrCut = [
  {
    cut: "Write clean, maintainable code and handle every error carefully.",
    keep: "Follow packages/api/src/routes/invoices.ts for new handlers (Zod schema and typed error responses).",
    why: "Generic advice wastes context. Pointing to one real file sets the exact pattern.",
  },
  {
    cut: "This repo uses TypeScript, React and Postgres. src/components holds UI, src/api holds routes...",
    keep: "packages/api/src/legacy-v1/ serves old webhook clients and is frozen. Do not copy its patterns.",
    why: "Claude reads package.json and directory trees on its own. Document exceptions and legacy folders instead.",
  },
  {
    cut: "CRITICAL: ALWAYS use the auth helper. NEVER bypass it under any circumstances.",
    keep: "Validate session cookies with requireSession() on authenticated routes.",
    why: "Anthropic warns that forceful all-caps wording from older models can push newer models to apply a helper where it does not belong.",
  },
  {
    cut: "Use 2-space indentation, sorted imports, trailing commas and no unused variables.",
    keep: "Run pnpm check:changed before finishing, and enforce formatting in a PostToolUse hook or CI.",
    why: "CLAUDE.md is advisory context, not enforcement. Linters, formatters and hooks run every time.",
  },
  {
    cut: "Run the tests before finishing.",
    keep: "Run pnpm --filter @acme/api test -- --run <file>. Bare pnpm test stays open in watch mode.",
    why: "Fast, file-scoped commands let Claude verify its own changes without hanging or testing the whole monorepo.",
  },
] as const;

const realRepos = [
  {
    name: "Bun",
    repo: "oven-sh/bun",
    href: "https://github.com/oven-sh/bun/blob/main/CLAUDE.md",
    summary:
      "Opens with the command trap that wastes the most time: use bun bd test <file>, never bare bun test, because raw bun test skips your compiled changes.",
    detail:
      "Calls out the exact exception right below it: edits to packages/bun-types/**/*.d.ts do not touch compiled code, so direct bun test skips the rebuild.",
  },
  {
    name: "Sentry",
    repo: "getsentry/sentry",
    href: "https://github.com/getsentry/sentry/blob/master/AGENTS.md",
    secondaryHref: "https://github.com/getsentry/sentry/blob/master/CLAUDE.md",
    secondaryLabel: "CLAUDE.md",
    summary:
      "Keeps CLAUDE.md to one line (@AGENTS.md) so every coding agent shares one file without drift.",
    detail:
      "In AGENTS.md, gives exact virtualenv pytest flags, warns not to run bare pytest, points agents to .artifacts/dev.log because they cannot see the devserver terminal, and hands environment setup to a setup-dev skill.",
  },
  {
    name: "Claude Code Action",
    repo: "anthropics/claude-code-action",
    href: "https://github.com/anthropics/claude-code-action/blob/main/CLAUDE.md",
    summary:
      "Fits commands, the single entrypoint (src/entrypoints/run.ts) and mode detection in a short file, then lists real footguns under Things That Will Bite You.",
    detail:
      "Explains why constraints exist: moving GitHub App token revocation into run.ts breaks cleanup on crashes, so revocation stays in a separate always() step in action.yml.",
  },
] as const;

const mechanismRows = [
  [
    "Repo-wide commands, entrypoints and traps",
    "Root CLAUDE.md (or .claude/CLAUDE.md)",
    "Loads at the start of every session for the whole team.",
  ],
  [
    "Personal local URLs, test data or machine quirks",
    "CLAUDE.local.md (gitignored)",
    "Stays private to your checkout without cluttering teammates.",
  ],
  [
    "Rules for one directory or file glob",
    ".claude/rules/*.md with paths: frontmatter, or a subdirectory CLAUDE.md",
    "Loads on demand only when Claude works with matching files.",
  ],
  [
    "Multi-step workflows or reference playbooks",
    ".claude/skills/<name>/SKILL.md",
    "Loads on demand or via /<name>, keeping baseline context small.",
  ],
  [
    "Formatting, linting or hard safety blocks",
    "Hooks (.claude/settings.json) or CI",
    "Runs deterministically every time; CLAUDE.md is guidance, not enforcement.",
  ],
] as const;

export default function Page() {
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <TaskHero app="claude" title={claudeGuide.title}>
        Put the commands, unusual conventions and traps Claude cannot infer from
        your code into a short <code>CLAUDE.md</code>. Leave out folder tours,
        linter rules and all-caps warnings written for older models.
      </TaskHero>

      <section className="grid items-start gap-6 border-t border-[var(--b-border-subtle)] py-7 md:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] md:gap-10 md:py-9">
        <div className="grid min-w-0 gap-4">
          <h2 className="text-2xl font-semibold leading-tight tracking-tight">
            Start with a project-specific CLAUDE.md
          </h2>
          <p>
            Copy this template to your project root and replace the commands and
            paths with your own. Every line earns its place because it prevents
            a mistake Claude would otherwise make on the first try.
          </p>
          <ul className="list-disc space-y-2 ps-5">
            <li>
              <strong>Exact test command and trap:</strong> show the fast
              single-file command and warn against commands that hang in watch
              mode or skip your build.
            </li>
            <li>
              <strong>Exemplar file and legacy folder:</strong> name one current
              file to imitate and call out frozen folders with <em>why</em> they
              exist so Claude stops copying outdated code.
            </li>
            <li>
              <strong>Invisible invariants:</strong> capture deploy constraints
              or local service dependencies that source files alone do not show.
            </li>
          </ul>
          <p className="text-sm text-[var(--b-text-secondary)]">
            Starting from scratch? Run <code>/init</code> in Claude Code to
            draft a file from your repo (set <code>CLAUDE_CODE_NEW_INIT=1</code>{" "}
            first for an interactive setup of <code>CLAUDE.md</code>, skills and
            hooks), then delete anything Claude can already read from{" "}
            <code>package.json</code> or your directory tree.
          </p>
        </div>
        <TaskCode name="claudeStarter" label="CLAUDE.md" />
      </section>

      <section className="grid gap-5 border-t border-[var(--b-border-subtle)] py-7 md:py-9">
        <div className="grid max-w-[78ch] gap-3">
          <h2 className="text-2xl font-semibold leading-tight tracking-tight">
            What to cut and what to keep
          </h2>
          <p>
            Most bloated <code>CLAUDE.md</code> files restate things Claude
            already sees or repeat old prompting habits.{" "}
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
            </a>{" "}
            recommend keeping each file concise (under 200 lines) and concrete
            enough to verify.
          </p>
        </div>
        <div className="grid gap-3">
          {keepOrCut.map(({ cut, keep, why }) => (
            <div
              key={cut}
              className="grid gap-4 rounded-lg border border-[var(--b-border-subtle)] p-4 md:grid-cols-2 md:gap-8 md:p-5"
            >
              <div className="grid content-start gap-1.5 min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--b-text-secondary)]">
                  <IconX size={15} aria-hidden />
                  <span>Cut this</span>
                </div>
                <p className="text-sm text-[var(--b-text-secondary)]">
                  “{cut}”
                </p>
              </div>
              <div className="grid content-start gap-1.5 min-w-0 border-t border-[var(--b-border-subtle)] pt-3 md:border-s md:border-t-0 md:ps-6 md:pt-0">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide">
                  <IconCheck size={15} aria-hidden />
                  <span>Write this instead</span>
                </div>
                <p className="text-sm font-medium">{keep}</p>
                <p className="text-sm text-[var(--b-text-secondary)]">{why}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-5 border-t border-[var(--b-border-subtle)] py-7 md:py-9">
        <div className="grid max-w-[78ch] gap-3">
          <h2 className="text-2xl font-semibold leading-tight tracking-tight">
            Real CLAUDE.md files worth learning from
          </h2>
          <p>
            Strong open-source repositories keep their instructions grounded in
            real commands, build quirks and failure modes rather than generic
            coding checklists.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {realRepos.map((item) => (
            <div
              key={item.repo}
              className="grid content-start gap-3 rounded-lg border border-[var(--b-border-subtle)] p-5"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-lg font-semibold">{item.name}</h3>
                <span className="flex items-center gap-2 text-xs text-[var(--b-text-secondary)]">
                  <a
                    className="underline underline-offset-4"
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {item.repo}
                  </a>
                  {"secondaryHref" in item && (
                    <a
                      className="underline underline-offset-4"
                      href={item.secondaryHref}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {item.secondaryLabel}
                    </a>
                  )}
                </span>
              </div>
              <p className="text-sm">{item.summary}</p>
              <p className="text-sm text-[var(--b-text-secondary)]">
                {item.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="grid items-start gap-8 border-t border-[var(--b-border-subtle)] py-7 md:grid-cols-2 md:gap-10 md:py-9">
        <div className="grid min-w-0 gap-3">
          <h2 className="text-2xl font-semibold leading-tight tracking-tight">
            Add a rule on the second mistake
          </h2>
          <p>
            Do not try to anticipate every edge case upfront. In{" "}
            <a
              href="https://www.builder.io/blog/agents-md"
              target="_blank"
              rel="noopener noreferrer"
            >
              Steve Sewell’s Builder.io AGENTS.md guide
            </a>
            , the core habit is simple: start small, run real tasks and add a
            rule the second time you see the same mistake.
          </p>
          <p>
            Anthropic’s{" "}
            <a
              href="https://code.claude.com/docs/en/memory"
              target="_blank"
              rel="noopener noreferrer"
            >
              memory guide
            </a>{" "}
            uses the same trigger: update <code>CLAUDE.md</code> when Claude
            gets a command or convention wrong twice, or when a code review
            catches a codebase quirk Claude should have known.
          </p>
        </div>
        <div className="grid min-w-0 gap-3">
          <h2 className="text-2xl font-semibold leading-tight tracking-tight">
            Prune stale rules with /doctor prompt-audit
          </h2>
          <p>
            Outdated paths and conflicting rules quietly send sessions off
            track. In Claude Code v2.1.283 or later, run{" "}
            <code>/doctor prompt-audit</code> inside a session (or pass one path
            such as <code>/doctor prompt-audit .claude/skills/deploy</code>).
          </p>
          <p>
            It checks <code>CLAUDE.md</code>, <code>CLAUDE.local.md</code>,{" "}
            <code>AGENTS.md</code>, rules, skills and subagents for missing
            commands or files, contradictions and legacy phrasing written for
            older models. Nothing changes on disk until you approve the proposed
            edits. The command uses the bundled <code>/claude-api</code> skill,
            so it is unavailable if bundled skills are disabled.
          </p>
        </div>
      </section>

      <section className="grid gap-6 border-t border-[var(--b-border-subtle)] py-7 md:py-9">
        <div className="grid max-w-[78ch] gap-3">
          <h2 className="text-2xl font-semibold leading-tight tracking-tight">
            When to use CLAUDE.md, rules, skills or hooks
          </h2>
          <p>
            Keep root <code>CLAUDE.md</code> for facts Claude needs on every
            task. Move narrower rules, multi-step procedures and mandatory
            checks to the mechanism built for them (see Anthropic’s{" "}
            <a
              href="https://code.claude.com/docs/en/features-overview"
              target="_blank"
              rel="noopener noreferrer"
            >
              extension overview
            </a>
            ).
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm sm:text-base [&_tr]:border-b [&_tr]:border-[var(--b-border-subtle)] [&_th]:py-3 [&_th]:pe-4 [&_td]:py-3 [&_td]:pe-4 [&_td]:align-top">
            <thead>
              <tr>
                <th scope="col">Need</th>
                <th scope="col">Put it in</th>
                <th scope="col">Why</th>
              </tr>
            </thead>
            <tbody>
              {mechanismRows.map(([need, target, why]) => (
                <tr key={need}>
                  <th scope="row" className="font-medium align-top">
                    {need}
                  </th>
                  <td>{target}</td>
                  <td className="text-[var(--b-text-secondary)]">{why}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="grid items-start gap-5 pt-2 md:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] md:gap-10">
          <div className="grid min-w-0 gap-3">
            <h3 className="text-xl font-semibold leading-tight tracking-tight">
              Scope folder-specific rules with paths:
            </h3>
            <p>
              Place narrow guidelines in <code>.claude/rules/*.md</code> with a{" "}
              <code>paths:</code> YAML list. Claude Code strips the frontmatter
              and loads the rule only when it works with matching files, keeping
              other tasks uncluttered.
            </p>
          </div>
          <TaskCode name="claudePathRule" label=".claude/rules/migrations.md" />
        </div>
      </section>

      <section className="grid items-start gap-6 border-t border-[var(--b-border-subtle)] py-7 md:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] md:gap-10 md:py-9">
        <div className="grid min-w-0 gap-4">
          <h2 className="text-2xl font-semibold leading-tight tracking-tight">
            Share one AGENTS.md across coding tools
          </h2>
          <p>
            If your team also uses Codex, OpenCode or Cursor, keep shared
            instructions in <code>AGENTS.md</code>. Starting in Claude Code
            v2.1.277, Claude reads <code>AGENTS.md</code> and{" "}
            <code>.claude/AGENTS.md</code> automatically whenever there is no{" "}
            <code>CLAUDE.md</code>, <code>.claude/CLAUDE.md</code> or{" "}
            <code>CLAUDE.local.md</code> in your working directory or above it.
          </p>
          <p>
            <strong>Watch for CLAUDE.local.md:</strong> adding a personal{" "}
            <code>CLAUDE.local.md</code> counts as a <code>CLAUDE.md</code> file
            and stops Claude from loading <code>AGENTS.md</code> under the
            default <code>claude-md-or-agents-md</code> setting. To load both,
            run <code>/config</code> and set{" "}
            <strong>Project instructions</strong> to{" "}
            <code>claude-md-and-agents-md</code>.
          </p>
          <p>
            If your repo also needs Claude-only notes, or some teammates run
            sessions where direct <code>AGENTS.md</code> loading is unavailable,
            import it from <code>CLAUDE.md</code> with <code>@AGENTS.md</code>.
            Claude expands the import once and skips duplicates when both files
            are enabled.
          </p>
        </div>
        <TaskCode name="agentsShare" label="CLAUDE.md" />
      </section>

      <TaskStep
        title="Check which instructions loaded"
        width={1280}
        height={652}
        src={media + "/context"}
        caption="Run /context all to confirm CLAUDE.md appears under Memory files. Token count varies by file."
      >
        <p>
          Start <code>claude</code> from your project root and enter{" "}
          <code>/context all</code>. Look under <strong>Memory files</strong> to
          confirm your <code>CLAUDE.md</code> (or <code>AGENTS.md</code>)
          loaded.
        </p>
        <p>
          If it is missing, check <code>pwd</code>, confirm the spelling of{" "}
          <code>CLAUDE.md</code> or <code>.claude/CLAUDE.md</code> and run{" "}
          <code>/memory</code> to inspect full paths. Subdirectory instruction
          files and path-scoped rules appear only after Claude opens a matching
          file. Loading confirms Claude saw the file, not that it obeyed every
          line; verify the diff and test output.
        </p>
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
