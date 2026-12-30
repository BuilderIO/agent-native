import { useT } from "@agent-native/core/client/i18n";
import { IconCopy, IconTerminal, IconX } from "@tabler/icons-react";
import type { ReactNode } from "react";

import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../ui/tooltip";
import { copyText } from "../website-redesign/ds/clipboard";
import { IconButton } from "../website-redesign/ds/icon-button";
import { useSnackbar } from "../website-redesign/ds/snackbar";

const quietTrigger =
  "inline-flex h-9 shrink-0 cursor-pointer items-center justify-center rounded-[var(--b-radius)] border-0 bg-transparent text-sm text-[var(--b-text-secondary)] hover:bg-[var(--b-action-secondary-hover)] hover:text-[var(--b-text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--b-text-primary)] aria-expanded:text-[var(--b-text-primary)] max-sm:min-h-11 max-sm:min-w-11";

export function CopySnippet({
  value,
  label,
  className,
  onCopy,
}: {
  value: string;
  label: string;
  className?: string;
  onCopy?: () => void;
}) {
  const t = useT();
  const notify = useSnackbar();
  async function copy() {
    onCopy?.();
    if (await copyText(value)) notify(t("common.copied"));
    else notify(t("common.copyFailed"), <IconX size={16} aria-hidden />);
  }
  return (
    <IconButton
      className={className}
      dimBorder
      aria-label={label}
      title={label}
      onClick={() => void copy()}
    >
      <IconCopy size={17} stroke={1.6} aria-hidden />
    </IconButton>
  );
}

export function Command({
  prompt = false,
  children,
}: {
  prompt?: boolean;
  children: ReactNode;
}) {
  return (
    <code
      dir="ltr"
      className="text-start font-[family-name:var(--b-font-mono)] text-[12px] leading-relaxed [overflow-wrap:anywhere] sm:text-sm"
    >
      {prompt && (
        <span aria-hidden className="select-none text-[var(--b-text-link)]">
          ${" "}
        </span>
      )}
      {children}
    </code>
  );
}

/** Opens install options. An icon beside Get, or words when it is the only way to install. */
export function TerminalInstall({
  command,
  skill,
  requires,
  beside,
  label: customLabel,
}: {
  command: string;
  skill?: { prompt: string; href: string };
  requires?: string | undefined;
  beside: boolean;
  label?: string | undefined;
}) {
  const t = useT();
  const label =
    customLabel ??
    t(skill ? "store.modInstallOptions" : "store.terminalInstall");
  const trigger = beside ? (
    <TooltipProvider delayDuration={150}>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger aria-label={label} className={quietTrigger + " w-9"}>
            <IconTerminal size={16} stroke={1.75} aria-hidden />
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent className="builder-brand-tokens border-solid border-[var(--b-border-default)] bg-[var(--b-bg-page)] text-[var(--b-text-primary)]">
          {label}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  ) : (
    <PopoverTrigger className={quietTrigger + " gap-2 px-3"}>
      <IconTerminal size={16} stroke={1.75} aria-hidden />
      {label}
    </PopoverTrigger>
  );
  return (
    <Popover>
      {trigger}
      <PopoverContent
        align="end"
        collisionPadding={12}
        aria-label={label}
        className="builder-brand-tokens flex max-h-[var(--radix-popover-content-available-height)] max-w-[min(34rem,calc(100vw-24px))] overflow-y-auto! flex-col gap-2 border-solid border-[var(--b-border-default)] bg-[var(--b-bg-page)] p-3 text-[var(--b-text-primary)]"
      >
        {skill && (
          <span className="text-sm font-medium">
            {t("store.terminalInstall")}
          </span>
        )}
        <InstallSnippet value={command} terminal />
        {skill && (
          <>
            <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <span className="text-sm font-medium">
                {t("store.skillInstall")}
              </span>
              <a
                href={skill.href}
                className="text-xs text-[var(--b-text-link)] underline-offset-2 hover:underline"
              >
                {t("store.installSkill")}
              </a>
            </div>
            <InstallSnippet value={skill.prompt} />
          </>
        )}
        {requires && (
          <p className="m-0 w-0 min-w-full text-sm text-[var(--b-text-secondary)]">
            {requires}
          </p>
        )}
      </PopoverContent>
    </Popover>
  );
}

function InstallSnippet({
  value,
  terminal = false,
}: {
  value: string;
  terminal?: boolean;
}) {
  const t = useT();
  return (
    <div className="flex items-center justify-between gap-3 max-sm:[&>code]:overflow-x-auto max-sm:[&>code]:whitespace-nowrap rounded-lg bg-[var(--b-bg-inset)] py-1.5 ps-3 pe-1.5">
      <Command prompt={terminal}>{value}</Command>
      <CopySnippet
        className="border-0!"
        label={t(terminal ? "common.copyCode" : "siteContent.copyPrompt")}
        value={value}
      />
    </div>
  );
}
