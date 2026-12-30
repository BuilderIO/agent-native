import { useT } from "@agent-native/core/client/i18n";
import {
  IconBrandAppleFilled,
  IconBrandWindowsFilled,
  IconDownload,
  IconChevronRight,
  IconDeviceDesktop,
  IconSparkles,
  IconTerminal2,
} from "@tabler/icons-react";
import { useState } from "react";
import { Link } from "react-router";

import { Button } from "../website-redesign/ds/button";
import { GridInner, PageSection } from "../website-redesign/page-grid";
import { Command, CopySnippet } from "./store-command";
import { useDemoSteps } from "./store-demo-kit";
import type { Mod } from "./store-mods-data";
import {
  useDesktopDownloadPath,
  useMobileDevice,
  useStorePath,
} from "./store-site-flag";

import "./mod-cli-section.css";

const examples = [
  { repo: "t3", id: "simple-sidebar" },
  { repo: "opencode", id: "opencode-diff-bookmarks" },
  { repo: "excalidraw", id: "excalidraw-paste-table" },
] satisfies { repo: Mod["app"]; id: Mod["id"] }[];

const durations = examples.map(() => 9000);

function DesktopDownload() {
  const t = useT();
  const href = useDesktopDownloadPath();
  const mobile = useMobileDevice();
  // The server and first client render share the generic button.
  const ua = mobile === false ? navigator.userAgent : "";
  const platform = /Macintosh/i.test(ua)
    ? "Mac"
    : /Windows NT/i.test(ua)
      ? "Windows"
      : /Linux/i.test(ua)
        ? "Linux"
        : null;
  const Icon =
    platform === "Mac"
      ? IconBrandAppleFilled
      : platform === "Windows"
        ? IconBrandWindowsFilled
        : IconDownload;
  return (
    <Button variant="cta" icon={null} href={href} className="font-medium!">
      <Icon size={17} aria-hidden />
      {platform ? t("store.cliDownload", { platform }) : t("header.download")}
    </Button>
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
  const slides = examples.map(({ repo, id }) => ({
    repo,
    install: `npx an-mod@latest ${repo === "t3" ? "t3-code" : repo} ${id}`,
    skill: `/an-mod ${repo === "t3" ? "t3-code" : repo} ${id}`,
  }));
  const active = slides.at(step);
  if (!active) return null;
  const pause = () => setCopies((count) => count + 1);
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
            to={path("/docs/skills")}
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
        <div className="mod-cli-deck rounded-2xl border border-solid border-[var(--b-border-default)] bg-[var(--b-bg-page)]">
          <div className="mod-cli-example">
            <h3 className={label}>
              <IconDeviceDesktop size={18} aria-hidden />
              {t("store.cliDesktop")}
            </h3>
            <div className="flex justify-end">
              <DesktopDownload />
            </div>
          </div>
          {(["install", "skill"] as const).map((kind) => {
            const terminal = kind === "install";
            const Icon = terminal ? IconTerminal2 : IconSparkles;
            return (
              <div key={kind} className="mod-cli-example">
                <h3 className={label}>
                  <Icon size={18} aria-hidden />
                  {terminal ? t("store.cliTerminal") : t("store.cliSkills")}
                </h3>
                <div className="flex min-w-0 items-center gap-2">
                  <div className="mod-cli-layers">
                    {slides.map((slide, index) => (
                      <div
                        key={slide.repo}
                        aria-hidden={index !== step}
                        inert={index !== step}
                      >
                        <Command prompt={terminal}>{slide[kind]}</Command>
                      </div>
                    ))}
                  </div>
                  <CopySnippet
                    label={
                      terminal
                        ? t("common.copyCode")
                        : t("siteContent.copyPrompt")
                    }
                    value={active[kind]}
                    onCopy={pause}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </GridInner>
    </PageSection>
  );
}
