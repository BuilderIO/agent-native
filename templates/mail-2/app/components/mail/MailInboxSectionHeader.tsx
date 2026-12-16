import { useT } from "@agent-native/core/client/i18n";
import type { ReactNode } from "react";

export function MailInboxSectionHeader({
  label,
  count,
  collapsed,
  description,
  onToggle,
  onArchive,
  priority,
  extraActions,
  hideLabel,
}: {
  label: string;
  count: number;
  collapsed?: boolean;
  description?: string | undefined;
  onToggle?: (() => void) | undefined;
  onArchive?: (() => void) | undefined;
  priority?: string;
  extraActions?: ReactNode;
  hideLabel?: boolean;
}) {
  const t = useT();
  return (
    <div className="mail-priority-section" data-priority-section={priority}>
      {hideLabel ? (
        <span />
      ) : (
        <button
          type="button"
          className="mail-priority-section-toggle min-w-0 text-left"
          aria-expanded={!collapsed}
          title={description}
          onClick={onToggle}
        >
          <span className="truncate">{label}</span>
          <span className="mail-priority-section-count">{count}</span>
        </button>
      )}
      <div className="flex shrink-0 items-center gap-1">
        {extraActions}
        {onArchive ? (
          <button
            type="button"
            className="mail-priority-section-action"
            onClick={onArchive}
          >
            {t("mail.commandLabels.markDone")}
          </button>
        ) : null}
      </div>
    </div>
  );
}
