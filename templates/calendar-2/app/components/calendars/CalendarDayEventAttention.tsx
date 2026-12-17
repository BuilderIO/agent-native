import { useT } from "@agent-native/core/client/i18n";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { IconAlertTriangleFilled } from "@tabler/icons-react";

import { useCalendarTooltip } from "../use-calendar-tooltip";
import {
  calendarDayEventAttention,
  type CalendarDayAttentionEvent,
  type CalendarDayEventAttentionReason,
} from "./calendar-day-event-attention";

import "./calendar-day-event-attention.css";

export function CalendarDayEventAttention({
  event,
}: {
  event: CalendarDayAttentionEvent;
}) {
  const reason = calendarDayEventAttention(event);
  if (!reason) return null;
  return <CalendarDayAttentionTooltip reason={reason} />;
}

function CalendarDayAttentionTooltip({
  reason,
}: {
  reason: CalendarDayEventAttentionReason;
}) {
  const t = useT();
  const { open, schedule } = useCalendarTooltip();
  const message =
    reason.kind === "person-declined"
      ? t("calendarDayAttention.personDeclined", { name: reason.name })
      : t(
          reason.kind === "everyone-declined"
            ? "calendarDayAttention.everyoneDeclined"
            : "calendarDayAttention.roomDeclined",
        );
  return (
    <TooltipProvider delayDuration={0} disableHoverableContent>
      <Tooltip open={open}>
        <TooltipTrigger asChild>
          <span
            className="calendar-day-event-attention"
            aria-label={message}
            onMouseEnter={() => schedule(true, 500)}
            onMouseLeave={() => schedule(false, 150)}
            onFocus={() => schedule(true, 500)}
            onBlur={() => schedule(false, 0)}
            onClick={() => schedule(false, 0)}
          >
            <IconAlertTriangleFilled size={13} aria-label={message} />
          </span>
        </TooltipTrigger>
        <TooltipContent
          className="calendar-day-event-attention-tooltip"
          side="top"
          sideOffset={8}
          collisionPadding={8}
          onEscapeKeyDown={() => schedule(false, 0)}
        >
          <span>{message}</span>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
