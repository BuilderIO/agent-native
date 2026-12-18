import { useT } from "@agent-native/core/client/i18n";
import {
  IconChevronRight,
  IconCopy,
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
import { modName } from "./store-mods-copy";
import type { Mod } from "./store-mods-data";
import { useStorePath } from "./store-site-flag";

import "./mod-cli-section.css";

const examples = [
  { repo: "excalidraw", id: "excalidraw-paste-table" },
  { repo: "code-server", id: "code-server-vertical-tabs" },
  { repo: "zed", id: "zed-compare-syntax" },
  { repo: "ghostty", id: "ghostty-natural-language-terminal" },
  { repo: "opencode", id: "opencode-diff-bookmarks" },
] satisfies { repo: Mod["app"]; id: Mod["id"] }[];

const durations = examples.map(() => 9000);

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
      className="mod-cli-copy"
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
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [copies, setCopies] = useState(0);
  const { frameRef, step } = useDemoSteps(durations, {
    suspended: hovered || focused,
    reducedStep: 0,
    restartKey: copies,
  });
  const slides = examples.map(({ repo, id }) => {
    const app = repo === "code-server" ? "VS Code" : appName(repo);
    const query = modName(id).toLowerCase();
    return {
      app,
      repo,
      command: `npx an-mod search "${query}"`,
      skill: `/an-mod-search ${query}`,
    };
  });
  const pause = () => setCopies((count) => count + 1);
  const commandStyle =
    "text-start font-[family-name:var(--b-font-mono)] text-[12px] leading-relaxed [overflow-wrap:anywhere] sm:text-sm";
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
          <h2
            id="mod-cli"
            className="m-0 text-balance text-[length:var(--b-t-heading-2)] font-medium leading-[1.1] tracking-[-0.02em]"
          >
            {t("store.cliTitle")}
          </h2>
          <p className="m-0 max-w-[42ch] text-pretty text-[length:var(--b-t-paragraph-1)] leading-[1.35] text-[var(--b-text-secondary)]">
            {t("store.cliBody")}
          </p>
          <Link
            to={path("/docs/mod-cli")}
            className="inline-flex items-center gap-2 text-[length:var(--b-t-paragraph-2)] font-medium text-[var(--b-text-primary)] underline-offset-4 hover:underline! focus-visible:underline!"
          >
            {t("store.cliSetup")}
            <IconChevronRight
              size={18}
              className="shrink-0 rtl:rotate-180"
              aria-hidden
            />
          </Link>
        </div>
        <div className="mod-cli-layers mod-cli-deck">
          {slides.map(({ app, repo, command, skill }, index) => (
            <div
              key={repo}
              aria-hidden={index !== step}
              inert={index !== step}
              className="mod-cli-slide grid grid-rows-subgrid min-w-0 overflow-hidden rounded-2xl border border-solid border-[var(--b-border-default)] bg-[var(--b-bg-inset)]"
            >
              <div className="mod-cli-example flex flex-col gap-3 px-4 pt-4 pb-6 sm:px-7">
                <div className="flex items-center justify-between">
                  <h3 className={label}>
                    <IconTerminal2 size={18} aria-hidden />
                    {t("store.cliTerminal")}
                    <span aria-hidden>·</span>
                    <img
                      src={
                        repo === "code-server"
                          ? "/store-preview/icons/code-server.svg"
                          : icon(repo)
                      }
                      width={20}
                      height={20}
                      alt=""
                      loading="lazy"
                    />
                    {app}
                  </h3>
                  <CopySnippet
                    label={t("common.copyCode")}
                    value={command}
                    pause={pause}
                  />
                </div>
                <code dir="ltr" className={commandStyle}>
                  <span
                    aria-hidden
                    className="select-none text-[var(--b-text-link)]"
                  >
                    ${" "}
                  </span>
                  {command}
                </code>
              </div>
              <div className="mod-cli-example flex flex-col gap-3 border-t border-solid border-[var(--b-border-default)] bg-[var(--b-bg-page)] px-4 pt-4 pb-6 sm:px-7">
                <div className="flex items-center justify-between">
                  <h3 className={label}>
                    <IconSparkles size={18} aria-hidden />
                    {t("store.cliSkills")}
                  </h3>
                  <CopySnippet
                    label={t("siteContent.copyPrompt")}
                    value={skill}
                    pause={pause}
                  />
                </div>
                <code dir="ltr" className={commandStyle}>
                  {skill}
                </code>
              </div>
            </div>
          ))}
        </div>
      </GridInner>
    </PageSection>
  );
}
