import { useT } from "@agent-native/core/client/i18n";
import { IconButton as DSIconButton } from "@/components/ui/base-ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { CalendarWeekStartsOn } from "@shared/calendar-view-settings";
import {
  SUGGESTED_SLOTS_KEY,
  SUGGESTED_SLOTS_MAX,
  buildSuggestedSlotsState,
} from "@shared/suggested-slots";
import { IconFocus2, IconLoader2 } from "@tabler/icons-react";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { useIsHouseSkin } from "@/components/house/kit";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useActionMutation } from "@/lib/calendar-action-hooks";
import type { CalendarViewMode } from "@/lib/calendar-dates";
import { focusBlockSearchRange } from "@/lib/focus-block-range";
import type { MeetingTimeSuggestion } from "@/lib/meeting-time-suggestions";

const DURATION_OPTIONS = [60, 90, 120] as const;
type FocusBlockDuration = (typeof DURATION_OPTIONS)[number];

const SUGGESTED_SLOTS_QUERY_KEY = ["app-state", SUGGESTED_SLOTS_KEY] as const;

interface SuggestFocusBlocksResult {
  suggestedSlots?: MeetingTimeSuggestion[];
}

export interface CalendarFocusBlocksControlProps {
  calendarId?: string | undefined;
  selectedDate: Date;
  mode: CalendarViewMode;
  weekStartsOn: CalendarWeekStartsOn;
  alignDateToStart: boolean;
  showWeekends: boolean;
  timeZone: string;
  phone?: boolean;
  disabled?: boolean;
}

export function CalendarFocusBlocksControl({
  calendarId,
  selectedDate,
  mode,
  weekStartsOn,
  alignDateToStart,
  showWeekends,
  timeZone,
  phone = false,
  disabled = false,
}: CalendarFocusBlocksControlProps) {
  const t = useT();
  const isHouse = useIsHouseSkin();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [durationMinutes, setDurationMinutes] =
    useState<FocusBlockDuration>(120);
  const [status, setStatus] = useState<"idle" | "empty" | "error">("idle");

  const suggest = useActionMutation<
    SuggestFocusBlocksResult,
    {
      calendarId?: string;
      participants: string[];
      from: string;
      to: string;
      durationMinutes: number;
      count: number;
      purpose: "focus";
      title: string;
      timeZone?: string;
    }
  >("suggest-meeting-times", {
    skipActionQueryInvalidation: true,
    errorNotification: "caller",
  });

  const handleSuggest = async () => {
    setStatus("idle");
    const { from, to } = focusBlockSearchRange({
      selectedDate,
      mode,
      weekStartsOn,
      alignDateToStart,
      showWeekends,
      timeZone,
    });
    const title = t("calendarFocusBlocks.defaultTitle");
    try {
      const response = await suggest.mutateAsync({
        ...(calendarId ? { calendarId } : {}),
        participants: [],
        from,
        to,
        durationMinutes,
        count: SUGGESTED_SLOTS_MAX,
        purpose: "focus",
        title,
        ...(timeZone ? { timeZone } : {}),
      });
      const slots = response.suggestedSlots ?? [];
      if (slots.length === 0) {
        queryClient.setQueryData(SUGGESTED_SLOTS_QUERY_KEY, null);
        setStatus("empty");
        return;
      }
      queryClient.setQueryData(
        SUGGESTED_SLOTS_QUERY_KEY,
        buildSuggestedSlotsState({
          query: {
            participants: [],
            from,
            to,
            durationMinutes,
            purpose: "focus",
            title,
            ...(calendarId ? { calendarId } : {}),
          },
          slots,
        }),
      );
      void queryClient.invalidateQueries({
        queryKey: SUGGESTED_SLOTS_QUERY_KEY,
      });
      setOpen(false);
    } catch {
      setStatus("error");
    }
  };

  const formatDuration = (minutes: FocusBlockDuration) =>
    minutes % 60 === 0 && minutes >= 120
      ? t("calendarFocusBlocks.durationHours", { count: minutes / 60 })
      : t("calendarFocusBlocks.durationMinutes", { count: minutes });

  const icon = <IconFocus2 size={16} aria-hidden="true" />;
  const triggerLabel = t("calendarFocusBlocks.buttonLabel");

  const triggerButton =
    isHouse && !phone ? (
      <DSIconButton
        className="calendar-icon-button calendar-toolbar-icon"
        color="gray"
        size="md"
        type="button"
        variant="ghost"
        disabled={disabled}
        data-calendar-focus-blocks-entry=""
        aria-label={triggerLabel}
      >
        {icon}
      </DSIconButton>
    ) : (
      <Button
        className="calendar-icon-button calendar-toolbar-icon"
        type="button"
        variant="ghost"
        size="icon-sm"
        disabled={disabled}
        data-calendar-focus-blocks-entry=""
        aria-label={triggerLabel}
      >
        {icon}
      </Button>
    );

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setStatus("idle");
      }}
    >
      <TooltipProvider delayDuration={500}>
        <Tooltip>
          <TooltipTrigger asChild>
            <PopoverTrigger asChild>{triggerButton}</PopoverTrigger>
          </TooltipTrigger>
          <TooltipContent className="calendar-toolbar-tooltip">
            {t("calendarFocusBlocks.buttonTooltip")}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
      <PopoverContent align="end" className="grid w-64 gap-3 p-3">
        <div className="flex items-center gap-2 text-xs font-medium">
          <IconFocus2
            aria-hidden="true"
            className="size-4 shrink-0 text-muted-foreground"
          />
          <span>{t("calendarFocusBlocks.popoverTitle")}</span>
        </div>
        <div
          role="group"
          aria-label={t("calendarFocusBlocks.durationLabel")}
          className="grid grid-cols-3 gap-1"
        >
          {DURATION_OPTIONS.map((option) => {
            const selected = durationMinutes === option;
            return (
              <Button
                key={option}
                type="button"
                size="sm"
                variant={selected ? "secondary" : "ghost"}
                aria-pressed={selected}
                disabled={suggest.isPending}
                onClick={() => {
                  setDurationMinutes(option);
                  setStatus("idle");
                }}
              >
                {formatDuration(option)}
              </Button>
            );
          })}
        </div>
        <Button
          type="button"
          size="sm"
          disabled={disabled || suggest.isPending}
          onClick={() => void handleSuggest()}
        >
          {suggest.isPending ? (
            <IconLoader2 aria-hidden="true" className="size-3.5 animate-spin" />
          ) : null}
          {suggest.isPending
            ? t("calendarFocusBlocks.suggesting")
            : t("calendarFocusBlocks.suggestAction")}
        </Button>
        {status === "empty" ? (
          <p className="text-xs text-muted-foreground" role="status">
            {t("calendarFocusBlocks.noSlotsFound")}
          </p>
        ) : null}
        {status === "error" ? (
          <p className="text-xs text-destructive" role="alert">
            {t("calendarFocusBlocks.suggestFailed")}
          </p>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}
