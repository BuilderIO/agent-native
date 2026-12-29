import { useT } from "@agent-native/core/client/i18n";
import { IconCheck, IconCopy, IconX } from "@tabler/icons-react";
import { Fragment, useState, type ReactNode } from "react";

import { FurtherReading, TaskCode, TaskHero, TaskStep } from "./task-guide";
function literal(value: string) {
  return <code dir="ltr">{value}</code>;
}

function CommandCopy({ command }: { command: string }) {
  const t = useT();
  const [status, setStatus] = useState("copy");
  const message =
    status === "copy"
      ? t("store.howto.copy")
      : status === "copied"
        ? t("store.howto.copied")
        : t("store.howto.select");
  async function copy() {
    try {
      await navigator.clipboard.writeText(command);
      setStatus("copied");
    } catch {
      setStatus("select");
    }
    setTimeout(() => setStatus("copy"), 2000);
  }
  return (
    <div
      dir="ltr"
      className="flex items-center justify-between gap-3 rounded-lg border border-[var(--b-border-subtle)] bg-[var(--b-bg-raised)] px-3.5 py-2 font-mono text-sm"
    >
      <code className="min-w-0 truncate">
        <span
          aria-hidden
          className="me-2 select-none text-[var(--b-text-secondary)]"
        >
          $
        </span>
        {command}
      </code>
      <button
        type="button"
        className="inline-grid size-8 shrink-0 cursor-pointer place-items-center rounded-md text-[var(--b-text-secondary)] hover:bg-current/10 hover:text-[var(--b-text-primary)] focus-visible:outline-2"
        aria-label={message}
        title={message}
        onClick={() => {
          void copy();
        }}
      >
        {status === "copied" ? (
          <IconCheck size={16} aria-hidden />
        ) : (
          <IconCopy size={16} aria-hidden />
        )}
        <span className="sr-only" role="status">
          {status === "copy" ? "" : message}
        </span>
      </button>
    </div>
  );
}

const media = "/store-preview/guides/claude-md";
export default function ClaudeMd() {
  const t = useT();
  const parts: Record<string, ReactNode> = {
    opencode: (
      <a href="/apps/store/opencode/" target="_blank" rel="noopener noreferrer">
        <bdi dir="ltr">OpenCode</bdi>
      </a>
    ),
    reviewmod: (
      <a
        href="/apps/mods/opencode-review/"
        target="_blank"
        rel="noopener noreferrer"
      >
        <bdi>{t("store.modNames.opencode-review")}</bdi>
      </a>
    ),
    bookmarks: (
      <a
        href="/apps/mods/opencode-diff-bookmarks/"
        target="_blank"
        rel="noopener noreferrer"
      >
        <bdi>{t("store.modNames.opencode-diff-bookmarks")}</bdi>
      </a>
    ),
    file: literal("CLAUDE.md"),
    init: literal("/init"),
    package: literal("package.json"),
    best: (
      <a
        href="https://claude.dev/blog/rethinking-claude-code-best-practices/"
        target="_blank"
        rel="noopener noreferrer"
      >
        {t("store.howto.claudeMd.bestLink")}
      </a>
    ),
    docs: (
      <a
        href="https://code.claude.com/docs/en/memory"
        target="_blank"
        rel="noopener noreferrer"
      >
        {t("store.howto.claudeMd.docsLink")}
      </a>
    ),
    steve: (
      <a
        href="https://www.builder.io/blog/agents-md"
        target="_blank"
        rel="noopener noreferrer"
      >
        {t("store.howto.claudeMd.steveLink")}
      </a>
    ),
    plaindoctor: literal("/doctor"),
    audit: literal("/doctor prompt-audit"),
    deploy: (
      <code dir="ltr">{"/doctor prompt-audit .claude/skills/deploy"}</code>
    ),
    personal: literal("CLAUDE.local.md"),
    agents: literal("AGENTS.md"),
    api: literal("/claude-api"),
    rules: literal(".claude/rules/*.md"),
    paths: literal("paths:"),
    nested: literal(".claude/AGENTS.md"),
    project: literal(".claude/CLAUDE.md"),
    either: literal("claude-md-or-agents-md"),
    config: literal("/config"),
    setting: <strong dir="ltr">{"Project instructions"}</strong>,
    both: literal("claude-md-and-agents-md"),
    include: literal("@AGENTS.md"),
    claude: literal("claude"),
    context: literal("/context all"),
    files: <strong dir="ltr">{"Memory files"}</strong>,
    pwd: literal("pwd"),
    memorycommand: literal("/memory"),
  };
  function inline(text: string, license?: string) {
    return text.split(/(@[a-z]+|\*\*[^*]+\*\*|\*[^*]+\*)/).map((part, i) => {
      if (i % 2 === 0) return part;
      if (part.startsWith("**"))
        return <strong key={i}>{part.slice(2, -2)}</strong>;
      if (part.startsWith("*")) return <em key={i}>{part.slice(1, -1)}</em>;
      return (
        <Fragment key={i}>
          {part === "@license" ? (
            <bdi dir="ltr">{license}</bdi>
          ) : (
            (parts[part.slice(1)] ?? part)
          )}
        </Fragment>
      );
    });
  }
  const realRepos = [
    {
      name: "Bun",
      icon: "/store-preview/brands/bun.png",
      snippet: "bunExcerpt",
      sourceHref: "https://github.com/oven-sh/bun/blob/main/CLAUDE.md",
      sourceText: "oven-sh/bun/CLAUDE.md",
      licenseHref: "https://github.com/oven-sh/bun/blob/main/LICENSE.md",
      licenseText: "MIT",
      takeaways: [
        t("store.howto.claudeMd.bunTrap"),
        t("store.howto.claudeMd.bunException"),
        t("store.howto.claudeMd.bunTests"),
      ],
    },
    {
      name: "Sentry",
      icon: "/store-preview/brands/sentry.png",
      snippet: "sentryExcerpt",
      sourceHref: "https://github.com/getsentry/sentry/blob/master/AGENTS.md",
      sourceText: "getsentry/sentry/AGENTS.md",
      secondaryHref:
        "https://github.com/getsentry/sentry/blob/master/CLAUDE.md",
      secondaryText: "CLAUDE.md",
      licenseHref: "https://github.com/getsentry/sentry/blob/master/LICENSE.md",
      licenseText: "FSL-1.1-Apache-2.0",
      takeaways: [
        t("store.howto.claudeMd.sentryShared"),
        t("store.howto.claudeMd.sentryLog"),
        t("store.howto.claudeMd.sentrySkills"),
      ],
    },
    {
      name: "Claude Code Action", // i18n-ignore: repository name
      icon: "/store-preview/brands/claude-code.png",
      snippet: "claudeActionExcerpt",
      sourceHref:
        "https://github.com/anthropics/claude-code-action/blob/main/CLAUDE.md",
      sourceText: "anthropics/claude-code-action/CLAUDE.md",
      licenseHref:
        "https://github.com/anthropics/claude-code-action/blob/main/LICENSE",
      licenseText: "MIT",
      takeaways: [
        t("store.howto.claudeMd.actionEntry"),
        t("store.howto.claudeMd.actionCleanup"),
        t("store.howto.claudeMd.actionTests"),
      ],
    },
  ] as const;

  const keepOrCut = [
    {
      cut: t("store.howto.claudeMd.handlersCut"),
      keep: t("store.howto.claudeMd.handlersKeep"),
      why: t("store.howto.claudeMd.handlersWhy"),
    },
    {
      cut: t("store.howto.claudeMd.legacyCut"),
      keep: t("store.howto.claudeMd.legacyKeep"),
      why: t("store.howto.claudeMd.legacyWhy"),
    },
    {
      cut: t("store.howto.claudeMd.authCut"),
      keep: t("store.howto.claudeMd.authKeep"),
      why: t("store.howto.claudeMd.authWhy"),
    },
    {
      cut: t("store.howto.claudeMd.formatCut"),
      keep: t("store.howto.claudeMd.formatKeep"),
      why: t("store.howto.claudeMd.formatWhy"),
    },
    {
      cut: t("store.howto.claudeMd.testCut"),
      keep: t("store.howto.claudeMd.testKeep"),
      why: t("store.howto.claudeMd.testWhy"),
    },
  ] as const;

  const mechanismRows = [
    [t("store.howto.claudeMd.rootTarget"), t("store.howto.claudeMd.rootRole")],
    [
      <bdi dir="ltr">{"CLAUDE.local.md"}</bdi>,
      t("store.howto.claudeMd.localRole"),
    ],
    [
      <bdi dir="ltr">{".claude/rules/*.md"}</bdi>,
      t("store.howto.claudeMd.rulesRole"),
    ],
    [
      <bdi dir="ltr">{".claude/skills/<name>/SKILL.md"}</bdi>,
      t("store.howto.claudeMd.skillsRole"),
    ],
    [
      t("store.howto.claudeMd.hooksTarget"),
      t("store.howto.claudeMd.hooksRole"),
    ],
  ] as const;

  return (
    <>
      <TaskHero app="claude" title={t("store.howto.claudeMd.title")}>
        {inline(t("store.howto.claudeMd.lead"))}
      </TaskHero>

      <section className="grid items-start gap-6 border-t border-[var(--b-border-subtle)] py-7 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] md:gap-10 md:py-9">
        <div className="grid min-w-0 gap-4">
          <h2 className="text-2xl font-semibold leading-tight tracking-tight">
            {t("store.howto.claudeMd.start")}
          </h2>
          <p className="text-sm sm:text-base">
            {inline(t("store.howto.claudeMd.scratch"))}
          </p>
          <CommandCopy command="claude" />
          <p className="text-sm sm:text-base">
            {inline(t("store.howto.claudeMd.template"))}
          </p>
          <ul className="list-disc space-y-2 ps-5 text-sm sm:text-base">
            <li>{inline(t("store.howto.claudeMd.tests"))}</li>
            <li>{inline(t("store.howto.claudeMd.exemplar"))}</li>
            <li>{inline(t("store.howto.claudeMd.hidden"))}</li>
          </ul>
        </div>
        <div dir="ltr" className="min-w-0">
          <TaskCode name="claudeStarter" label="CLAUDE.md" />
        </div>
      </section>

      <section className="grid gap-7 border-t border-[var(--b-border-subtle)] py-7 md:py-9">
        <div className="grid max-w-[72ch] gap-2">
          <h2 className="text-2xl font-semibold leading-tight tracking-tight">
            {t("store.howto.claudeMd.repos")}
          </h2>
          <p className="text-[var(--b-text-secondary)]">
            {t("store.howto.claudeMd.examples")}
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
                <div className="grid gap-1">
                  <h3 className="flex items-center gap-2 text-xl font-semibold leading-tight tracking-tight">
                    <img
                      src={item.icon}
                      width={28}
                      height={28}
                      loading="lazy"
                      decoding="async"
                      alt=""
                      className="size-7 shrink-0 rounded-md object-contain"
                    />
                    <bdi dir="ltr">{item.name}</bdi>
                  </h3>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--b-text-secondary)]">
                    <a
                      className="underline underline-offset-4"
                      href={item.sourceHref}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <bdi dir="ltr">{item.sourceText}</bdi>
                    </a>
                    {"secondaryHref" in item && (
                      <a
                        className="underline underline-offset-4"
                        href={item.secondaryHref}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <bdi dir="ltr">{item.secondaryText}</bdi>
                      </a>
                    )}
                    <a
                      className="underline underline-offset-4"
                      href={item.licenseHref}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {inline(
                        t("store.howto.claudeMd.license"),
                        item.licenseText,
                      )}
                    </a>
                  </div>
                </div>
                <ul className="list-disc space-y-2 ps-5 text-sm sm:text-base">
                  {item.takeaways.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              </div>
              <div
                dir="ltr"
                className="min-w-0 [&_.task-code]:max-h-[300px] [&_.task-code]:overflow-y-auto [&_.task-code]:pe-2"
              >
                <TaskCode
                  name={item.snippet}
                  label={item.sourceText.replace(/\/([^/]+)$/, " · $1")}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-5 border-t border-[var(--b-border-subtle)] py-7 md:py-9">
        <div className="grid max-w-[78ch] gap-2">
          <h2 className="text-2xl font-semibold leading-tight tracking-tight">
            {t("store.howto.claudeMd.compare")}
          </h2>
          <p className="text-[var(--b-text-secondary)]">
            {inline(t("store.howto.claudeMd.advice"))}
          </p>
        </div>
        <div className="divide-y divide-[var(--b-border-subtle)] border-y border-[var(--b-border-subtle)] text-sm">
          <div className="hidden py-3 text-xs font-semibold uppercase tracking-wide text-[var(--b-text-secondary)] md:grid md:grid-cols-[minmax(0,0.95fr)_minmax(0,1.25fr)_minmax(0,1fr)] md:gap-6">
            <div className="flex items-center gap-1.5">
              <IconX size={14} aria-hidden />
              <span>{t("store.howto.claudeMd.cut")}</span>
            </div>
            <div className="flex items-center gap-1.5 text-[var(--b-text-primary)]">
              <IconCheck size={14} aria-hidden />
              <span>{t("store.howto.claudeMd.keep")}</span>
            </div>
            <div>{t("store.howto.claudeMd.why")}</div>
          </div>
          {keepOrCut.map(({ cut, keep, why }) => (
            <div
              key={cut}
              className="grid gap-2 py-3.5 md:grid-cols-[minmax(0,0.95fr)_minmax(0,1.25fr)_minmax(0,1fr)] md:gap-6"
            >
              <div className="min-w-0 text-[var(--b-text-secondary)]">
                <span className="me-1.5 font-semibold uppercase tracking-wide text-xs md:hidden">
                  {t("store.howto.claudeMd.shortCut")}
                </span>
                “{cut}”
              </div>
              <div className="min-w-0 font-medium">
                <span className="me-1.5 font-semibold uppercase tracking-wide text-xs text-[var(--b-text-secondary)] md:hidden">
                  {t("store.howto.claudeMd.shortKeep")}
                </span>
                {keep}
              </div>
              <div className="min-w-0 text-[var(--b-text-secondary)]">
                <span className="me-1.5 font-semibold uppercase tracking-wide text-xs md:hidden">
                  {t("store.howto.claudeMd.shortWhy")}
                </span>
                {why}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-7 border-t border-[var(--b-border-subtle)] py-7 md:py-9">
        <h2 className="text-2xl font-semibold leading-tight tracking-tight">
          {t("store.howto.claudeMd.tips")}
        </h2>

        <div className="grid gap-6 md:grid-cols-2 md:gap-10">
          <div className="grid content-start gap-2">
            <h3 className="text-lg font-semibold leading-tight">
              {t("store.howto.claudeMd.second")}
            </h3>
            <p className="text-sm sm:text-base">
              {inline(t("store.howto.claudeMd.builder"))}
            </p>
          </div>
          <div className="grid content-start gap-2">
            <h3 className="text-lg font-semibold leading-tight">
              {t("store.howto.claudeMd.prune")}
            </h3>
            <p className="text-sm sm:text-base">
              {inline(t("store.howto.claudeMd.doctor"))}
            </p>
          </div>
        </div>

        <div className="grid gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-lg font-semibold leading-tight">
              {t("store.howto.claudeMd.choose")}
            </h3>
            <a
              className="text-sm text-[var(--b-text-secondary)] underline underline-offset-4"
              href="https://code.claude.com/docs/en/features-overview"
              target="_blank"
              rel="noopener noreferrer"
            >
              {t("store.howto.claudeMd.overviewLink")}
            </a>
          </div>
          <div className="divide-y divide-[var(--b-border-subtle)] border-y border-[var(--b-border-subtle)] text-sm">
            {mechanismRows.map(([layer, role]) => (
              <div
                key={role}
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
              {t("store.howto.claudeMd.scope")}
            </h3>
            <p className="text-sm sm:text-base">
              {inline(t("store.howto.claudeMd.yaml"))}
            </p>
          </div>
          <div dir="ltr">
            <TaskCode
              name="claudePathRule"
              label=".claude/rules/migrations.md"
            />
          </div>
        </div>

        <div className="grid items-start gap-5 border-t border-[var(--b-border-subtle)] pt-6 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] md:gap-10">
          <div className="grid min-w-0 gap-2.5">
            <h3 className="text-lg font-semibold leading-tight">
              {t("store.howto.claudeMd.share")}
            </h3>
            <p className="text-sm sm:text-base">
              {inline(t("store.howto.claudeMd.automatic"))}
            </p>
            <p className="text-sm text-[var(--b-text-secondary)]">
              {inline(t("store.howto.claudeMd.warning"))}
            </p>
            <p className="text-sm text-[var(--b-text-secondary)]">
              {inline(t("store.howto.claudeMd.openCodeMods"))}
            </p>
          </div>
          <div dir="ltr">
            <TaskCode name="agentsShare" label="CLAUDE.md" />
          </div>
        </div>
      </section>

      <TaskStep
        title={t("store.howto.claudeMd.check")}
        width={1280}
        height={652}
        src={media + "/context"}
        caption={t("store.howto.claudeMd.caption")}
      >
        <ul className="list-disc space-y-2 ps-5 text-sm sm:text-base">
          <li>{inline(t("store.howto.claudeMd.verify"))}</li>
          <li>{inline(t("store.howto.claudeMd.missing"))}</li>
          <li>{inline(t("store.howto.claudeMd.scoped"))}</li>
          <li>{inline(t("store.howto.claudeMd.output"))}</li>
        </ul>
      </TaskStep>

      <FurtherReading
        links={[
          [
            t("store.howto.claudeMd.readingMemory"),
            "https://code.claude.com/docs/en/memory",
          ],
          [
            t("store.howto.claudeMd.readingBest"),
            "https://claude.dev/blog/rethinking-claude-code-best-practices/",
          ],
          [
            t("store.howto.claudeMd.alternatives"),
            "/apps/alternatives/claude-code/",
          ],
        ]}
      />
    </>
  );
}
