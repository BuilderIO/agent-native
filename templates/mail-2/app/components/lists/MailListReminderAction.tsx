import { IconClock, IconSquare } from "@tabler/icons-react";

import type { MailReminderChoice } from "../inbox/InboxSurface";
import { Button } from "../ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";

export interface MailListReminderLabels {
  trigger: string;
  laterToday: string;
  tomorrowMorning: string;
  nextWeek: string;
}

export function MailListReminderAction({
  labels,
  onOpen,
  onRequest,
  onSelect,
}: {
  labels: MailListReminderLabels;
  onOpen?: () => void;
  onRequest?: () => void;
  onSelect?: (choice: MailReminderChoice) => void;
}) {
  if (onRequest) {
    return (
      <Button
        aria-label={labels.trigger}
        className="mail-row-action"
        onClick={() => {
          onOpen?.();
          onRequest();
        }}
        size="icon"
        title={labels.trigger}
        type="button"
        variant="ghost"
      >
        <span aria-hidden="true" className="mail-row-reminder-glyph">
          <IconSquare strokeWidth={1.5} />
          <IconClock strokeWidth={1.5} />
        </span>
      </Button>
    );
  }

  return (
    <DropdownMenu
      onOpenChange={(open) => {
        if (open) onOpen?.();
      }}
    >
      <DropdownMenuTrigger asChild>
        <Button
          aria-label={labels.trigger}
          className="mail-row-action"
          size="icon"
          title={labels.trigger}
          type="button"
          variant="ghost"
        >
          <span aria-hidden="true" className="mail-row-reminder-glyph">
            <IconSquare strokeWidth={1.5} />
            <IconClock strokeWidth={1.5} />
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={4}>
        <DropdownMenuItem
          disabled={!onSelect}
          onSelect={() => onSelect?.("later-today")}
        >
          {labels.laterToday}
        </DropdownMenuItem>
        <DropdownMenuItem
          disabled={!onSelect}
          onSelect={() => onSelect?.("tomorrow-morning")}
        >
          {labels.tomorrowMorning}
        </DropdownMenuItem>
        <DropdownMenuItem
          disabled={!onSelect}
          onSelect={() => onSelect?.("next-week")}
        >
          {labels.nextWeek}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
