import { useT } from "@agent-native/core/client/i18n";
import { IconCopy, IconX } from "@tabler/icons-react";
import type { ReactNode } from "react";

import { copyText } from "../website-redesign/ds/clipboard";
import { IconButton } from "../website-redesign/ds/icon-button";
import { useSnackbar } from "../website-redesign/ds/snackbar";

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

/** Takes the place of Get for a mod that Desktop can't install. */
export function InstallCommand({
  command,
  requires,
}: {
  command: string;
  requires?: string | undefined;
}) {
  const t = useT();
  return (
    <div className="flex max-w-full flex-col gap-2 sm:mt-3">
      <div
        role="group"
        aria-label={t("store.cliTerminal")}
        className="flex max-w-full items-center gap-3 rounded-xl border border-solid border-[var(--b-border-default)] bg-[var(--b-bg-inset)] py-1.5 ps-4 pe-1.5"
      >
        <Command prompt>{command}</Command>
        <CopySnippet label={t("common.copyCode")} value={command} />
      </div>
      {/* Wraps within the command's width instead of widening it. */}
      {requires && (
        <p className="m-0 w-0 min-w-full text-sm text-[var(--b-text-secondary)]">
          {requires}
        </p>
      )}
    </div>
  );
}
