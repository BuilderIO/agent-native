import { useT } from "@agent-native/core/client/i18n";
import {
  IconArrowRight,
  IconCopy,
  IconPlayerPauseFilled,
  IconPlayerPlayFilled,
  IconSparkles,
  IconTerminal2,
  IconX,
} from "@tabler/icons-react";
import { useState } from "react";
import { Link } from "react-router";

import { copyText } from "../website-redesign/ds/clipboard";
import { IconButton } from "../website-redesign/ds/icon-button";
import { useSnackbar } from "../website-redesign/ds/snackbar";
import { GridInner, PageSection } from "../website-redesign/page-grid";
import { appName, icon, useDemoSteps } from "./store-demo-kit";
import { modName, useModCopy } from "./store-mods-copy";
import type { Mod } from "./store-mods-data";
import { useStorePath } from "./store-site-flag";

import "./mod-cli-section.css";

const examples = [
  { repo: "excalidraw", id: "excalidraw-paste-table", source: true },
  { repo: "code-server", id: "code-server-vertical-tabs", source: false },
  { repo: "zed", id: "zed-compare-syntax", source: false },
  { repo: "ghostty", id: "ghostty-natural-language-terminal", source: false },
  { repo: "opencode", id: "opencode-diff-bookmarks", source: true },
] satisfies { repo: Mod["app"]; id: Mod["id"]; source: boolean }[];

const durations = examples.map(() => 9000);

function commands({ repo, id, source }: (typeof examples)[number]) {
  if (!source)
    return [
      `npx an-mod find "${modName(id)}" --repo ${repo}`,
      `npx an-mod info ${id}`,
    ];
  return [
    `npx an-mod install ${repo} --dock`,
    `npx an-mod add ${id} --repo ${repo}`,
    repo === "excalidraw"
      ? `npx an-mod open ${repo}`
      : `npx an-mod status --repo ${repo}`,
  ];
}

function CopySnippet({
  value,
  label,
  pause,
}: {
  value: string;
  label: string;
  pause: () => void;
}) {
  const t = useT();
  const notify = useSnackbar();
  async function copy() {
    pause();
    if (await copyText(value)) notify(t("common.copied"));
    else notify(t("common.copyFailed"), <IconX size={16} aria-hidden />);
  }
  return (
    <IconButton
      dimBorder
      aria-label={label}
      title={label}
      onClick={() => void copy()}
    >
      <IconCopy size={17} stroke={1.6} aria-hidden />
    </IconButton>
  );
}

export function ModCliSection() {
  const t = useT();
  const path = useStorePath();
  const copy = useModCopy();
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const { frameRef, step, select, toggle, paused } = useDemoSteps(
    durations,
    hovered || focused,
  );
  const slides = examples.map((example) => {
    const { repo, id, source } = example;
    const app = repo === "code-server" ? "VS Code" : appName(repo);
    const context = {
      app: repo === "code-server" ? "VS Code (Open Source)" : app,
      mod: copy.name(id),
    };
    return {
      app,
      repo,
      title: t("store.cliTitle", { app }),
      body: source
        ? t("store.cliBody", { app })
        : t("store.cliDesktopBody", context),
      prompt: source
        ? t("store.cliPrompt", context)
        : t("store.cliDesktopPrompt", context),
      lines: commands(example),
    };
  });
  const current = slides[step]!;
  const pause = () => select(step);
  const label =
    "m-0 flex items-center gap-2 text-sm font-medium text-[var(--b-text-secondary)]";

  return (
    <PageSection
      ref={frameRef}
      gridLines="edges"
      aria-labelledby="mod-cli"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          setFocused(false);
      }}
    >
      <GridInner className="grid items-center gap-[var(--spacing-10)] px-[var(--b-hero-px)] py-[var(--spacing-16)] lg:grid-cols-[0.85fr_1.15fr]">
        <div className="flex min-w-0 flex-col items-start gap-4">
          <div className="flex items-center gap-4">
            <div className="mod-cli-layers">
              {slides.map(({ repo }, index) => (
                <img
                  key={repo}
                  className="mod-cli-slide"
                  aria-hidden={index !== step}
                  src={
                    repo === "code-server"
                      ? "/store-preview/icons/code-server.svg"
                      : icon(repo)
                  }
                  alt=""
                  width={52}
                  height={52}
                  loading="lazy"
                  decoding="async"
                />
              ))}
            </div>
            <div className="flex items-center">
              {slides.map(({ repo, app }, index) => (
                <button
                  key={repo}
                  type="button"
                  aria-label={app}
                  title={app}
                  aria-pressed={index === step}
                  onClick={() => select(index)}
                  className="group grid h-10 w-7 cursor-pointer place-items-center rounded-full border-0 bg-transparent p-0 focus-visible:outline-2"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--b-text-secondary)] opacity-40 group-hover:opacity-100 group-aria-pressed:w-5 group-aria-pressed:bg-[var(--b-text-primary)] group-aria-pressed:opacity-100 motion-safe:transition-[width,opacity] motion-safe:duration-300" />
                </button>
              ))}
            </div>
            <IconButton
              dimBorder
              aria-label={
                paused
                  ? t("store.play", { app: current.app })
                  : t("store.pause", { app: current.app })
              }
              onClick={toggle}
            >
              {paused ? (
                <IconPlayerPlayFilled size={14} aria-hidden />
              ) : (
                <IconPlayerPauseFilled size={14} aria-hidden />
              )}
            </IconButton>
          </div>
          <div className="mod-cli-layers">
            {slides.map(({ repo, title, body }, index) => (
              <div
                key={repo}
                className="mod-cli-slide flex flex-col gap-4"
                aria-hidden={index !== step}
              >
                <h2
                  id={index === step ? "mod-cli" : undefined}
                  className="m-0 lg:max-w-[10.5em] text-balance text-[length:var(--b-t-heading-3)] font-medium leading-[1.1] tracking-[-0.035em]"
                >
                  {title}
                </h2>
                <p className="m-0 max-w-[52ch] text-pretty text-[length:var(--b-hero-body-size)] leading-[1.5] text-[var(--b-text-secondary)]">
                  {body}
                </p>
              </div>
            ))}
          </div>
          <Link
            to={path("/docs/mod-cli")}
            className="inline-flex items-center gap-2 text-[length:var(--b-t-paragraph-2)] font-medium text-[var(--b-text-primary)] underline-offset-4 hover:underline"
          >
            {t("store.cliSetup")}{" "}
            <IconArrowRight
              className="shrink-0 rtl:rotate-180"
              size={18}
              aria-hidden
            />
          </Link>
        </div>
        <div className="mod-cli-layers mod-cli-deck">
          {slides.map(({ repo, lines, prompt }, index) => (
            <div
              key={repo}
              aria-hidden={index !== step}
              inert={index !== step}
              className="mod-cli-slide grid grid-rows-subgrid min-w-0 overflow-hidden rounded-2xl border border-solid border-[var(--b-border-default)] bg-[var(--b-bg-inset)]"
            >
              <div className="flex flex-col gap-3 px-4 pt-4 pb-6 sm:px-7">
                <div className="flex items-center justify-between">
                  <h3 className={label}>
                    <IconTerminal2 size={18} aria-hidden />
                    {t("store.cliTerminal")}
                  </h3>
                  <CopySnippet
                    label={t("common.copyCode")}
                    value={lines.join("\n")}
                    pause={pause}
                  />
                </div>
                <div
                  dir="ltr"
                  className="grid text-start font-[family-name:var(--b-font-mono)] text-[12px] leading-relaxed sm:text-sm"
                >
                  {lines.map((line) => (
                    <code
                      key={line}
                      className="mb-2 flex gap-2 sm:gap-3 font-[inherit] [overflow-wrap:anywhere] last:mb-0"
                    >
                      <span
                        className="select-none text-[var(--b-text-link)]"
                        aria-hidden
                      >
                        $
                      </span>
                      <span>
                        {line.split(/(?<= )(?=--)/).map((part) => (
                          <span
                            className="inline-block whitespace-pre-wrap"
                            key={part}
                          >
                            {part}
                          </span>
                        ))}
                      </span>
                    </code>
                  ))}
                </div>
              </div>
              <div className="flex flex-col gap-2 border-t border-solid border-[var(--b-border-default)] bg-[var(--b-bg-page)] px-4 pt-4 pb-6 sm:px-7">
                <div className="flex items-center justify-between">
                  <h3 className={label}>
                    <IconSparkles size={18} aria-hidden />
                    {t("store.cliSkills")}
                  </h3>
                  <CopySnippet
                    label={t("siteContent.copyPrompt")}
                    value={prompt}
                    pause={pause}
                  />
                </div>
                <p className="m-0 grid text-pretty text-base leading-relaxed">
                  {prompt}
                </p>
              </div>
            </div>
          ))}
        </div>
      </GridInner>
    </PageSection>
  );
}
