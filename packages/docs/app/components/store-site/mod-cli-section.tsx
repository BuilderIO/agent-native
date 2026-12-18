import { useT } from "@agent-native/core/client/i18n";
import {
  IconArrowRight,
  IconCopy,
  IconSparkles,
  IconTerminal2,
  IconX,
} from "@tabler/icons-react";
import { Link } from "react-router";

import { copyText } from "../website-redesign/ds/clipboard";
import { IconButton } from "../website-redesign/ds/icon-button";
import { useSnackbar } from "../website-redesign/ds/snackbar";
import { GridInner, PageSection } from "../website-redesign/page-grid";
import { useStorePath } from "./store-site-flag";

const commands = [
  "an-mods install excalidraw --dock",
  "an-mods add excalidraw-paste-table --repo excalidraw",
  "an-mods open excalidraw",
];

function CopySnippet({ value, label }: { value: string; label: string }) {
  const t = useT();
  const notify = useSnackbar();
  async function copy() {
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
  const prompt = t("store.cliPrompt");
  const label =
    "m-0 flex items-center gap-2 text-sm font-medium text-[var(--b-text-secondary)]";
  return (
    <PageSection gridLines="edges" aria-labelledby="mod-cli">
      <GridInner className="grid items-center gap-[var(--spacing-10)] px-[var(--b-hero-px)] py-[var(--spacing-16)] lg:grid-cols-[0.85fr_1.15fr]">
        <div className="flex min-w-0 flex-col items-start gap-4">
          <img
            src="/store-preview/icons/excalidraw.svg"
            alt=""
            width={56}
            height={56}
            loading="lazy"
            decoding="async"
          />
          <h2
            id="mod-cli"
            className="m-0 text-balance text-[length:var(--b-t-heading-3)] font-medium leading-[1.1] tracking-[-0.035em]"
          >
            {t("store.cliTitle")}
          </h2>
          <p className="m-0 max-w-[52ch] text-pretty text-[length:var(--b-hero-body-size)] leading-[1.5] text-[var(--b-text-secondary)]">
            {t("store.cliBody")}
          </p>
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
        <div className="min-w-0 overflow-hidden rounded-2xl border border-solid border-[var(--b-border-default)] bg-[var(--b-bg-inset)]">
          <div className="flex flex-col gap-3 px-5 pt-4 pb-6 sm:px-7">
            <div className="flex items-center justify-between">
              <h3 className={label}>
                <IconTerminal2 size={18} aria-hidden />
                {t("store.cliTerminal")}
              </h3>
              <CopySnippet
                label={t("common.copyCode")}
                value={commands.join("\n")}
              />
            </div>
            <div
              dir="ltr"
              className="flex flex-col gap-2 text-start font-[family-name:var(--b-font-mono)] text-[13px] leading-relaxed sm:text-sm"
            >
              {commands.map((line) => (
                <code
                  key={line}
                  className="flex gap-3 font-[inherit] [overflow-wrap:anywhere]"
                >
                  <span
                    className="select-none text-[var(--b-text-link)]"
                    aria-hidden
                  >
                    $
                  </span>
                  {line}
                </code>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-2 border-t border-solid border-[var(--b-border-default)] bg-[var(--b-bg-page)] px-5 pt-4 pb-6 sm:px-7">
            <div className="flex items-center justify-between">
              <h3 className={label}>
                <IconSparkles size={18} aria-hidden />
                {t("store.cliSkills")}
              </h3>
              <CopySnippet label={t("siteContent.copyPrompt")} value={prompt} />
            </div>
            <p className="m-0 text-pretty text-base leading-relaxed">
              {prompt}
            </p>
          </div>
        </div>
      </GridInner>
    </PageSection>
  );
}
