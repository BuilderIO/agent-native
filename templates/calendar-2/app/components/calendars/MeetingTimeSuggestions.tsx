import { useT } from "@agent-native/core/client/i18n";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type {
  CalendarHourCycle,
  CalendarWorkingHours,
} from "@shared/calendar-view-settings";
import { IconWand } from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/house/forms";
import { useIsHouseSkin } from "@/components/house/kit";
import { cachedDateTimeFormat, resolveValidTimeZone } from "@/lib/cached-intl";
import { useActionMutation } from "@/lib/calendar-action-hooks";
import { calendarPreferredLocale } from "@/lib/calendar-dates";
import {
  meetingConflictSections,
  type MeetingConflictSection,
} from "@/lib/meeting-time-conflicts";
import {
  suggestMeetingTimes,
  type MeetingTimeSuggestion,
  type MeetingTimeWindow,
} from "@/lib/meeting-time-suggestions";

interface SuggestMeetingTimesResult {
  participants: Array<{
    email: string;
    busy: Array<{ start: string; end: string }>;
    unknown: boolean;
  }>;
}

export interface MeetingTimeSuggestionsProps {
  calendarId: string;
  participants: string[];
  /** Inclusive ISO-8601 start of the requested range. */
  from: string;
  /** Exclusive ISO-8601 end of the requested range. */
  to: string;
  durationMinutes: number;
  timeZone: string;
  /** The viewer's 12/24-hour preference; omitted follows the locale. */
  hourCycle?: CalendarHourCycle | undefined;
  preferredWorkingHours?: CalendarWorkingHours | undefined;
  workingHoursTimeZone?: string | undefined;
  auto?: boolean | undefined;
  onSelect: (suggestion: MeetingTimeSuggestion) => void;
  onHoverSuggestion?:
    | ((suggestion: MeetingTimeSuggestion | null) => void)
    | undefined;
  onShowUpcoming?: (() => void) | undefined;
}

interface SuggestionResult {
  signature: string;
  suggestions: MeetingTimeSuggestion[];
}

interface SuggestionError {
  signature: string;
  message: string;
}

/** Short zone label for a slot (e.g. "PST"); falls back to the IANA name. */
function shortTimeZoneLabel(date: Date, timeZone: string): string {
  try {
    const named = cachedDateTimeFormat(calendarPreferredLocale(), {
      timeZone,
      timeZoneName: "short",
    })
      .formatToParts(date)
      .find((part) => part.type === "timeZoneName")?.value;
    return named ?? timeZone;
  } catch {
    return timeZone;
  }
}

function ConflictTooltipContent({
  sections,
  t,
}: {
  sections: MeetingConflictSection[];
  t: (key: string, options?: Record<string, unknown>) => string;
}) {
  return (
    <div className="calendar-event-editor-suggestion-tooltip">
      {sections.map((section) => (
        <div
          key={section.kind}
          className="calendar-event-editor-suggestion-tooltip-section"
        >
          <div className="calendar-event-editor-suggestion-tooltip-heading">
            {t(
              section.kind === "hard"
                ? "calendarStudio.suggestionHardConflicts"
                : "calendarStudio.suggestionSoftConflicts",
              { count: section.participants.length },
            )}
          </div>
          <ul className="calendar-event-editor-suggestion-tooltip-list">
            {section.shown.map((email) => (
              <li
                key={email}
                className="calendar-event-editor-suggestion-tooltip-email"
              >
                {email}
              </li>
            ))}
            {section.overflow > 0 ? (
              <li className="calendar-event-editor-suggestion-tooltip-more">
                {t("calendarStudio.suggestionAdditionalConflicts", {
                  count: section.overflow,
                })}
              </li>
            ) : null}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function MeetingTimeSuggestions({
  calendarId,
  participants,
  from,
  to,
  durationMinutes,
  timeZone,
  hourCycle,
  preferredWorkingHours,
  workingHoursTimeZone,
  auto = false,
  onSelect,
  onHoverSuggestion,
  onShowUpcoming,
}: MeetingTimeSuggestionsProps) {
  const house = useIsHouseSkin();
  const Action = house ? Button : "button";
  const t = useT();
  // Audit 15:27 (row 612 returned): a mutation with no resources invalidates EVERY ["action"] query on
  // success, so each click of this read-only button would refetch the whole page's action queries - a
  // Google burst for a read that changed nothing. The flag turns that invalidation off; the click still
  // carries the interactive scope.
  const suggestMeetingTimesCall = useActionMutation<SuggestMeetingTimesResult>(
    "suggest-meeting-times",
    { skipActionQueryInvalidation: true },
  );
  const [result, setResult] = useState<SuggestionResult | null>(null);
  const [error, setError] = useState<SuggestionError | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const requestRef = useRef(0);
  const inFlightSignatureRef = useRef<string | null>(null);

  // Identify the inputs a set of suggestions belongs to. Changing any of them
  // invalidates the previous list and any request already in flight.
  const signature = JSON.stringify([
    calendarId,
    participants,
    from,
    to,
    durationMinutes,
    timeZone,
    preferredWorkingHours,
    workingHoursTimeZone,
  ]);

  const [emptyAuto, setEmptyAuto] = useState(false);

  useEffect(() => {
    requestRef.current += 1;
    inFlightSignatureRef.current = null;
    setIsLoading(false);
    setError(null);
    setEmptyAuto(false);
    if (!auto) setResult(null);
    return () => {
      requestRef.current += 1;
      inFlightSignatureRef.current = null;
    };
  }, [signature, auto]);

  const windowObj: MeetingTimeWindow = { start: from, end: to };
  const activeSuggestions = result
    ? auto || result.signature === signature
      ? result.suggestions
      : []
    : [];
  const activeError =
    error && error.signature === signature ? error.message : null;

  const handleSuggest = async () => {
    if (inFlightSignatureRef.current === signature) return;
    const requestId = requestRef.current + 1;
    requestRef.current = requestId;
    const requestSignature = signature;
    inFlightSignatureRef.current = requestSignature;
    setIsLoading(true);
    setError(null);
    setEmptyAuto(false);
    if (!auto) setResult(null);
    try {
      const response = await suggestMeetingTimesCall.mutateAsync({
        calendarId,
        participants,
        from,
        to,
      });
      if (requestId !== requestRef.current) return;
      const ranked = suggestMeetingTimes({
        windows: [windowObj],
        durationMinutes,
        schedules: response.participants,
        workingHours: preferredWorkingHours?.enabled
          ? {
              timeZone: workingHoursTimeZone ?? timeZone,
              periods: preferredWorkingHours.periods,
            }
          : { timeZone },
      });
      if (ranked.length === 0) {
        if (auto) {
          setResult(null);
          setEmptyAuto(true);
          return;
        }
        setError({
          signature: requestSignature,
          message: t("calendarStudio.suggestionNoTimes"),
        });
        return;
      }
      setResult({ signature: requestSignature, suggestions: ranked });
    } catch {
      if (requestId !== requestRef.current) return;
      if (auto) {
        setResult(null);
      }
      setError({
        signature: requestSignature,
        message: t("calendarStudio.suggestionUnavailable"),
      });
    } finally {
      if (requestId === requestRef.current) {
        inFlightSignatureRef.current = null;
        setIsLoading(false);
      }
    }
  };

  const handleSuggestRef = useRef(handleSuggest);
  handleSuggestRef.current = handleSuggest;
  useEffect(() => {
    if (!auto || !from || !to || participants.length === 0) return;
    const timer = globalThis.setTimeout(() => {
      void handleSuggestRef.current();
    }, 250);
    return () => globalThis.clearTimeout(timer);
  }, [auto, signature, from, to, participants.length]);

  const safeTimeZone = resolveValidTimeZone(timeZone);
  const rangeStart = new Date(from);
  const rawRangeEnd = new Date(to);
  const rangeEnd =
    !Number.isNaN(rawRangeEnd.getTime()) &&
    rawRangeEnd.getTime() > rangeStart.getTime()
      ? new Date(rawRangeEnd.getTime() - 1)
      : rawRangeEnd;
  const rangeFormatter = cachedDateTimeFormat(calendarPreferredLocale(), {
    timeZone: safeTimeZone,
    month: "short",
    day: "numeric",
  });
  const formatRange = (
    rangeFormatter as Intl.DateTimeFormat & {
      formatRange?: (startDate: Date, endDate: Date) => string;
    }
  ).formatRange;
  const rangeLabel = Number.isNaN(rangeStart.getTime())
    ? ""
    : !Number.isNaN(rangeEnd.getTime()) &&
        rangeFormatter.format(rangeStart) !== rangeFormatter.format(rangeEnd)
      ? formatRange
        ? formatRange.call(rangeFormatter, rangeStart, rangeEnd)
        : `${rangeFormatter.format(rangeStart)} – ${rangeFormatter.format(rangeEnd)}`
      : rangeFormatter.format(rangeStart);

  if (auto && activeError && !isLoading && activeSuggestions.length === 0) {
    return null;
  }

  return (
    <div className="calendar-event-editor-suggestions">
      {auto ? (
        <div className="calendar-event-editor-suggestions-heading">
          {isLoading
            ? t("calendarStudio.suggestionLoading")
            : activeSuggestions.length > 0
              ? t("calendarStudio.suggestionBestTimesFor", {
                  range: rangeLabel,
                })
              : null}
        </div>
      ) : (
        <Action
          {...(house ? { variant: "ghost" as const } : {})}
          type="button"
          className="calendar-event-editor-find-new-time"
          onClick={handleSuggest}
          disabled={isLoading}
        >
          <IconWand size={16} aria-hidden="true" />
          <span>
            {isLoading
              ? t("calendarStudio.suggestionLoading")
              : t("calendarStudio.findNewTime")}
          </span>
        </Action>
      )}
      {auto && emptyAuto && !isLoading && activeSuggestions.length === 0 ? (
        <button
          type="button"
          className="calendar-event-editor-suggestions-upcoming"
          onClick={() => onShowUpcoming?.()}
        >
          {t("calendarStudio.suggestionShowUpcomingTimes", {
            defaultValue: "Show upcoming times to meet",
          })}
        </button>
      ) : null}
      {!auto && activeError ? (
        <div className="calendar-event-editor-suggestions-error" role="alert">
          {activeError}
        </div>
      ) : null}
      {activeSuggestions.length > 0 ? (
        <TooltipProvider>
          <ul
            className="calendar-event-editor-suggestion-list"
            aria-label={t("calendarStudio.meetingSuggestions")}
          >
            {activeSuggestions.map((suggestion) => {
              const start = new Date(suggestion.startAt);
              const end = new Date(suggestion.endAt);
              const formatter = cachedDateTimeFormat(
                calendarPreferredLocale(),
                {
                  timeZone: safeTimeZone,
                  hour: "numeric",
                  minute: "2-digit",
                  ...(hourCycle ? { hourCycle } : {}),
                },
              );
              const timeRange = `${formatter.format(start)} – ${formatter.format(end)}`;
              const timeWithZone = `${timeRange} ${shortTimeZoneLabel(start, safeTimeZone)}`;
              const conflictCount =
                suggestion.hardConflictParticipants.length +
                suggestion.softConflictParticipants.length;
              const unknownCount = suggestion.unknownParticipants.length;
              const statusLabel =
                conflictCount > 0
                  ? t("calendarStudio.suggestionConflicts", {
                      count: conflictCount,
                    })
                  : unknownCount > 0
                    ? t("calendarStudio.suggestionUnknown", {
                        count: unknownCount,
                      })
                    : t("calendarStudio.everyoneFree");
              const conflictSections = meetingConflictSections(suggestion);
              const button = (
                <button
                  type="button"
                  className="calendar-event-editor-suggestion"
                  data-start-at={suggestion.startAt}
                  data-conflict-count={conflictCount}
                  data-unknown-count={unknownCount}
                  onMouseEnter={() => onHoverSuggestion?.(suggestion)}
                  onMouseLeave={() => onHoverSuggestion?.(null)}
                  onClick={() => onSelect(suggestion)}
                >
                  <span>{timeWithZone}</span>
                  <span className="calendar-event-editor-suggestion-conflicts">
                    {statusLabel}
                  </span>
                </button>
              );
              return (
                <li key={`${suggestion.startAt}-${suggestion.endAt}`}>
                  {conflictSections.length > 0 ? (
                    <Tooltip>
                      <TooltipTrigger asChild>{button}</TooltipTrigger>
                      <TooltipContent
                        side="bottom"
                        align="start"
                        className="calendar-event-editor-suggestion-tooltip-content"
                      >
                        <ConflictTooltipContent
                          sections={conflictSections}
                          t={t}
                        />
                      </TooltipContent>
                    </Tooltip>
                  ) : unknownCount === 0 ? (
                    <Tooltip>
                      <TooltipTrigger asChild>{button}</TooltipTrigger>
                      <TooltipContent
                        side="bottom"
                        align="start"
                        className="calendar-event-editor-suggestion-tooltip-content"
                      >
                        {t("calendarStudio.everyoneFree")}
                      </TooltipContent>
                    </Tooltip>
                  ) : (
                    button
                  )}
                </li>
              );
            })}
          </ul>
        </TooltipProvider>
      ) : null}
    </div>
  );
}
