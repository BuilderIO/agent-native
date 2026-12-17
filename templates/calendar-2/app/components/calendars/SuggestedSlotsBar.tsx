import {
  readClientAppState,
  deleteClientAppState,
} from "@agent-native/core/client/application-state";
import { useT } from "@agent-native/core/client/i18n";
import type { CalendarHourCycle } from "@shared/calendar-view-settings";
import {
  SUGGESTED_SLOTS_KEY,
  freshSuggestedSlots,
  parseSuggestedSlotsState,
  type SuggestedSlotsState,
} from "@shared/suggested-slots";
import { IconFocus2, IconX } from "@tabler/icons-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type RefObject } from "react";

import { Button } from "@/components/ui/button";
import { cachedDateTimeFormat, resolveValidTimeZone } from "@/lib/cached-intl";
import { calendarPreferredLocale } from "@/lib/calendar-dates";
import type { MeetingTimeSuggestion } from "@/lib/meeting-time-suggestions";

import type { CalendarAgentDraftRequest } from "./useCalendarAgentNavigation";

// The framework's sync refreshes app-state reads only under ["app-state", key]; another key never sees the agent's write.
const QUERY_KEY = ["app-state", SUGGESTED_SLOTS_KEY] as const;
const SUGGEST_TOOL = "suggest-meeting-times";

function slotLabel(
  slot: MeetingTimeSuggestion,
  timeZone: string,
  hourCycle: CalendarHourCycle | undefined,
): string {
  const start = new Date(slot.startAt);
  const end = new Date(slot.endAt);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return `${slot.startAt} – ${slot.endAt}`;
  }
  const locale = calendarPreferredLocale();
  const safeTimeZone = resolveValidTimeZone(timeZone);
  const dayFormat = cachedDateTimeFormat(locale, {
    timeZone: safeTimeZone,
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  const day = dayFormat.format(start);
  const endDay = dayFormat.format(end);
  const time = cachedDateTimeFormat(locale, {
    timeZone: safeTimeZone,
    hour: "numeric",
    minute: "2-digit",
    ...(hourCycle ? { hourCycle } : {}),
  });
  const endTime = time.format(end);
  return `${day}, ${time.format(start)} – ${endDay === day ? endTime : `${endDay}, ${endTime}`}`;
}

/**
 * The slots the agent's suggest-meeting-times call ranked, as chips over the grid. A click opens
 * the same unsaved draft the agent's navigate draft opens; nothing is saved.
 */
export function SuggestedSlotsBar({
  openDraft,
  timeZone,
  hourCycle,
  hidden = false,
}: {
  openDraft: RefObject<(request: CalendarAgentDraftRequest) => void>;
  timeZone: string;
  hourCycle?: CalendarHourCycle | undefined;
  hidden?: boolean;
}) {
  const t = useT();
  const queryClient = useQueryClient();
  const [dismissedAt, setDismissedAt] = useState<string | null>(null);

  const { data: stored } = useQuery<SuggestedSlotsState | null>({
    queryKey: QUERY_KEY,
    retry: false,
    queryFn: async () =>
      parseSuggestedSlotsState(await readClientAppState(SUGGESTED_SLOTS_KEY)),
  });
  const data = stored ? freshSuggestedSlots(stored, Date.now()) : null;

  useEffect(() => {
    const refresh = () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEY });
    };
    // Sync events can fail to arrive (a 409ing poll); the chat's own tool-done
    // event is the one signal that never leaves this window.
    const onToolDone = (event: Event) => {
      const detail = (
        event as CustomEvent<{ tool?: unknown; isError?: unknown }>
      ).detail;
      if (detail?.isError === true || typeof detail?.tool !== "string") return;
      if (detail.tool.endsWith(SUGGEST_TOOL)) refresh();
    };
    window.addEventListener("agentNative:refresh-data", refresh);
    window.addEventListener("agent-native:tool-done", onToolDone);
    return () => {
      window.removeEventListener("agentNative:refresh-data", refresh);
      window.removeEventListener("agent-native:tool-done", onToolDone);
    };
  }, [queryClient]);

  if (hidden || !data || data.createdAt === dismissedAt) return null;

  const dismiss = () => {
    setDismissedAt(data.createdAt);
    queryClient.setQueryData(QUERY_KEY, null);
    void deleteClientAppState(SUGGESTED_SLOTS_KEY).catch(() => {
      // The row stays; the local dismissal still hides this set until a newer one arrives.
    });
  };

  const isFocus = data.query.purpose === "focus";
  const draftTitle =
    data.query.title ??
    (isFocus ? t("calendarFocusBlocks.defaultTitle") : undefined);

  return (
    <div
      role="group"
      aria-label={
        isFocus
          ? t("calendarFocusBlocks.suggestionsLabel")
          : t("calendarStudio.meetingSuggestions")
      }
      data-floating-window=""
      data-suggested-slots-purpose={data.query.purpose ?? "meeting"}
      className="fixed inset-x-4 bottom-4 z-30 mx-auto flex w-fit max-w-[calc(100vw-2rem)] flex-wrap items-center justify-center gap-1 rounded-lg border bg-popover p-1 text-popover-foreground shadow-lg"
    >
      {isFocus ? (
        <span className="inline-flex items-center gap-1.5 px-2 text-xs font-medium text-muted-foreground">
          <IconFocus2 aria-hidden="true" className="size-3.5 shrink-0" />
          <span>{t("calendarFocusBlocks.suggestionsLabel")}</span>
        </span>
      ) : null}
      {data.slots.map((slot) => {
        const conflicts =
          slot.hardConflictParticipants.length +
          slot.softConflictParticipants.length;
        return (
          <Button
            key={`${slot.startAt}-${slot.endAt}`}
            type="button"
            variant="ghost"
            size="sm"
            data-start-at={slot.startAt}
            data-conflict-count={conflicts}
            onClick={() =>
              openDraft.current({
                draft: {
                  ...(draftTitle ? { title: draftTitle } : {}),
                  startAt: slot.startAt,
                  endAt: slot.endAt,
                  ...(data.query.calendarId
                    ? { calendarId: data.query.calendarId }
                    : {}),
                  ...(data.query.participants.length
                    ? { attendees: data.query.participants }
                    : {}),
                },
                view: undefined,
              })
            }
          >
            <span>{slotLabel(slot, timeZone, hourCycle)}</span>
            {conflicts > 0 ? (
              <span className="text-muted-foreground">
                {t("calendarStudio.suggestionConflicts", { count: conflicts })}
              </span>
            ) : null}
          </Button>
        );
      })}
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={t("calendarStudio.dismiss")}
        onClick={dismiss}
      >
        <IconX className="size-4" />
      </Button>
    </div>
  );
}
