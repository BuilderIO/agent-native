import {
  IconCheck,
  IconClock,
  IconMail,
  IconMailOpened,
  IconSelector,
  IconStar,
} from "@tabler/icons-react";
import type { ReactElement } from "react";

import { Button } from "../ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../ui/tooltip";
import { MailCommandGlyph } from "./MailCommandGlyph";

function ActionTooltip({
  label,
  shortcut,
  children,
}: {
  label: string;
  shortcut: string;
  children: ReactElement;
}) {
  return (
    <TooltipProvider delayDuration={600}>
      <Tooltip>
        <TooltipTrigger asChild>{children}</TooltipTrigger>
        <TooltipContent side="bottom" align="center">
          <span>{label}</span>
          <kbd className="ml-2">{shortcut}</kbd>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export function MailInboxSelectionToolbar({
  t,
  allDone,
  allSnoozed,
  isSpamView,
  canEdit,
  onArchive,
  onReminder,
  onCommand,
  allUnread = false,
  allStarred = false,
  onToggleRead,
  onStar,
}: {
  t: (key: string) => string;
  allDone: boolean;
  allSnoozed: boolean;
  isSpamView: boolean;
  canEdit: boolean;
  onArchive: ((restore: boolean) => void) | undefined;
  onReminder: (() => void) | undefined;
  onCommand: () => void;
  allUnread?: boolean;
  allStarred?: boolean;
  onToggleRead?: (() => void) | undefined;
  onStar?: (() => void) | undefined;
}) {
  const modifier =
    typeof navigator === "undefined" ||
    /Mac|iPhone|iPad/i.test(navigator.platform)
      ? "⌘"
      : "Ctrl";
  const archiveLabel = t(
    allDone ? "mail.thread.markNotDoneAction" : "mail.thread.markDoneAction",
  );
  const readLabel = t(
    allUnread
      ? "mail.thread.markSelectionRead"
      : "mail.thread.markSelectionUnread",
  );
  const starLabel = t(
    allStarred ? "mail.thread.unstarAction" : "mail.thread.starAction",
  );
  return (
    <div className="mail-inbox-selection-toolbar" data-inbox-selection-toolbar>
      {onStar ? (
        <ActionTooltip label={starLabel} shortcut="S">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="mail-inbox-selection-action"
            data-selection-action="star"
            data-starred={allStarred === true}
            aria-label={starLabel}
            disabled={!canEdit}
            onClick={onStar}
          >
            <IconStar aria-hidden="true" strokeWidth={1.5} />
          </Button>
        </ActionTooltip>
      ) : null}
      {!isSpamView ? (
        <ActionTooltip
          label={archiveLabel}
          shortcut={allDone ? "shift E" : "E"}
        >
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="mail-inbox-selection-action"
            data-selection-action="done"
            data-archived={allDone ? "true" : "false"}
            aria-label={t(
              allDone
                ? "mail.thread.markNotDoneAction"
                : "mail.thread.markDoneAction",
            )}
            disabled={!canEdit || !onArchive}
            onClick={() => onArchive?.(allDone)}
          >
            <IconCheck aria-hidden="true" />
          </Button>
        </ActionTooltip>
      ) : null}
      <ActionTooltip label={t("mail.thread.remindMeAction")} shortcut="H">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="mail-inbox-selection-action"
          data-selection-action="remind"
          data-snoozed={allSnoozed ? "true" : undefined}
          aria-label={t("mail.thread.remindMeAction")}
          disabled={!canEdit || !onReminder}
          onClick={onReminder}
        >
          <IconClock aria-hidden="true" strokeWidth={1.5} />
        </Button>
      </ActionTooltip>
      {onToggleRead ? (
        <ActionTooltip label={readLabel} shortcut="U">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="mail-inbox-selection-action"
            data-selection-action="read"
            data-unread={allUnread ? "true" : "false"}
            aria-label={readLabel}
            disabled={!canEdit}
            onClick={onToggleRead}
          >
            {allUnread ? (
              <IconMailOpened aria-hidden="true" strokeWidth={1.5} />
            ) : (
              <IconMail aria-hidden="true" strokeWidth={1.5} />
            )}
          </Button>
        </ActionTooltip>
      ) : null}
      <ActionTooltip
        label={t("mail.workspace.commandThreadTitle")}
        shortcut={`${modifier} K`}
      >
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="mail-inbox-selection-action"
          data-selection-action="more"
          aria-label={t("mail.thread.openCommand")}
          onClick={onCommand}
        >
          {onStar ? (
            <IconSelector aria-hidden="true" strokeWidth={1.5} />
          ) : (
            <MailCommandGlyph />
          )}
        </Button>
      </ActionTooltip>
    </div>
  );
}
