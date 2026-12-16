import { useT } from "@agent-native/core/client/i18n";
import {
  IconCalendar,
  IconChevronDown,
  IconUserPlus,
  IconX,
} from "@tabler/icons-react";
import { useCallback, useEffect, useRef, useState } from "react";

import {
  CALENDAR_MEET_WITH_DURATIONS,
  DEFAULT_CALENDAR_MEET_WITH_DURATION,
  parseAttendeeEmail,
  splitAttendeeEmails,
  type CalendarMeetWithAttendee,
} from "../../../shared/calendar-meet-with";
import { Button } from "../ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../ui/tooltip";
import { ThreadActionKeycap } from "./ThreadActionKeycapTooltip";

export {
  CALENDAR_MEET_WITH_DURATIONS,
  DEFAULT_CALENDAR_MEET_WITH_DURATION,
  parseAttendeeEmail,
  splitAttendeeEmails,
  type CalendarMeetWithAttendee,
};

export interface CalendarMeetWithProps {
  /** See Your Day/Week only: disabled in other calendar modes (source `rr`). */
  disabled?: boolean;
  /**
   * The shared attendee list. Supplied by the workspace so the panel and the
   * agent read the same application-state snapshot; when omitted the panel
   * keeps the value locally (e.g. an isolated render).
   */
  attendees?: readonly CalendarMeetWithAttendee[];
  /**
   * The active find-time duration, or null when find time is closed. In the
   * source this is `calendar/meetWith/findTime/meetingDuration` and its
   * presence is what makes the primary button read `Cancel`.
   */
  findTimeDuration?: number | null;
  /** Called whenever an attendee is added or removed. */
  onAttendeesChange?: (attendees: readonly CalendarMeetWithAttendee[]) => void;
  /** Called when find time opens, changes duration, or cancels. */
  onFindTimeChange?: (duration: number | null) => void;
  syncError?: boolean;
  /**
   * Bumped to programmatically focus the attendee input, e.g. from the
   * "Meet With" command (source OpenFindTimeAction/CancelFindTimeAction both
   * restore focus here).
   */
  focusInputSignal?: number;
  /** Rendered inside the calendar rail, which supplies the column and border. */
  embedded?: boolean;
}

/**
 * The sidebar has a `Meet` header, an attendee field whose hover shows the `Meet` + `M` shortcut, a
 * `Find Time` button that becomes `Cancel` while find time is active, and a duration picker whose
 * hover tooltip reads `More durations`. The attendee list and find-time duration come from the
 * shared snapshot when the workspace supplies them, so Find Time, Cancel and add/remove all change
 * the same state the agent reads.
 */
export function CalendarMeetWith({
  disabled = false,
  attendees: controlledAttendees,
  findTimeDuration: controlledFindTimeDuration,
  onAttendeesChange,
  onFindTimeChange,
  syncError = false,
  focusInputSignal = 0,
  embedded = false,
}: CalendarMeetWithProps) {
  const t = useT();
  const inputRef = useRef<HTMLInputElement>(null);
  const [localAttendees, setLocalAttendees] = useState<
    readonly CalendarMeetWithAttendee[]
  >([]);
  const [localFindTimeDuration, setLocalFindTimeDuration] = useState<
    number | null
  >(null);
  const [inputValue, setInputValue] = useState("");
  const [hasError, setHasError] = useState(false);

  const attendees = controlledAttendees ?? localAttendees;
  const findTimeDuration =
    controlledFindTimeDuration === undefined
      ? localFindTimeDuration
      : controlledFindTimeDuration;

  const commitAttendees = useCallback(
    (next: readonly CalendarMeetWithAttendee[]) => {
      if (controlledAttendees === undefined) setLocalAttendees(next);
      onAttendeesChange?.(next);
    },
    [controlledAttendees, onAttendeesChange],
  );

  const commitFindTime = useCallback(
    (duration: number | null) => {
      if (controlledFindTimeDuration === undefined) {
        setLocalFindTimeDuration(duration);
      }
      onFindTimeChange?.(duration);
    },
    [controlledFindTimeDuration, onFindTimeChange],
  );

  const findTimeActive = findTimeDuration !== null;
  const selectedDuration =
    findTimeDuration ?? DEFAULT_CALENDAR_MEET_WITH_DURATION;

  useEffect(() => {
    if (focusInputSignal > 0) inputRef.current?.focus();
  }, [focusInputSignal]);

  const addAttendees = useCallback(
    (raw: string) => {
      if (disabled) return;
      const parts = splitAttendeeEmails(raw);
      if (parts.length === 0) return;
      const emails: string[] = [];
      let hasInvalid = false;
      for (const part of parts) {
        const email = parseAttendeeEmail(part);
        if (email) {
          emails.push(email);
        } else {
          hasInvalid = true;
        }
      }
      if (hasInvalid) {
        setHasError(true);
        return;
      }
      setHasError(false);
      setInputValue("");
      const existing = new Set(attendees.map((attendee) => attendee.email));
      const additions: string[] = [];
      for (const email of emails) {
        if (existing.has(email)) continue;
        existing.add(email);
        additions.push(email);
      }
      if (additions.length === 0) return;
      commitAttendees([...attendees, ...additions.map((email) => ({ email }))]);
    },
    [attendees, commitAttendees, disabled],
  );

  const removeAttendee = useCallback(
    (email: string) => {
      if (disabled) return;
      const next = attendees.filter((attendee) => attendee.email !== email);
      commitAttendees(next);
      // Removing the last attendee clears find time.
      if (next.length === 0) commitFindTime(null);
    },
    [attendees, commitAttendees, commitFindTime, disabled],
  );

  const onCancel = useCallback(() => {
    commitFindTime(null);
    inputRef.current?.focus();
  }, [commitFindTime]);

  const onFindTime = useCallback(() => {
    commitFindTime(selectedDuration);
  }, [commitFindTime, selectedDuration]);

  // Picking a duration opens find time if it is closed. Once it is open, a pick only updates the
  // duration.
  const onDurationChange = useCallback(
    (duration: number) => {
      commitFindTime(duration);
    },
    [commitFindTime],
  );

  return (
    <aside
      aria-label={t("mail.calendar.meetWith")}
      className={
        embedded
          ? "MeetWith flex flex-col gap-3"
          : "MeetWith flex w-[240px] shrink-0 flex-col gap-3 overflow-y-auto border-l border-border/60 px-4 py-5"
      }
      data-testid="calendar-meet-with"
    >
      <label
        className="MeetWith-header flex items-center gap-2"
        htmlFor="attendees"
      >
        <IconCalendar
          aria-hidden="true"
          className="size-4 text-muted-foreground"
        />
        <h2 className="text-[13px] font-medium text-foreground">
          {t("mail.calendar.meet")}
        </h2>
      </label>

      <div className="flex flex-col gap-2">
        {attendees.length > 0 ? (
          <ul
            className="flex flex-wrap gap-1"
            aria-label={t("mail.calendar.attendees")}
          >
            {attendees.map((attendee) => (
              <li
                key={attendee.email}
                className="inline-flex items-center gap-1 rounded-full bg-muted/70 px-2 py-0.5 text-[12px] leading-5"
              >
                <span className="max-w-[150px] truncate">{attendee.email}</span>
                <button
                  type="button"
                  className="inline-flex items-center"
                  aria-label={t("mail.calendar.removeAttendee")}
                  disabled={disabled}
                  onClick={() => removeAttendee(attendee.email)}
                >
                  <IconX aria-hidden="true" className="size-3" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}

        <div className="flex items-center gap-2 rounded-md border border-border/70 px-2 py-1.5 focus-within:ring-1 focus-within:ring-ring">
          <IconUserPlus
            aria-hidden="true"
            className="size-4 shrink-0 text-muted-foreground"
          />
          <TooltipProvider delayDuration={600}>
            <Tooltip>
              <TooltipTrigger asChild>
                <input
                  ref={inputRef}
                  id="attendees"
                  type="text"
                  className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-muted-foreground"
                  aria-label={t("mail.calendar.who")}
                  placeholder={t("mail.calendar.attendeePlaceholder")}
                  value={inputValue}
                  disabled={disabled}
                  onChange={(event) => {
                    setInputValue(event.target.value);
                    setHasError(false);
                  }}
                  onKeyDown={(event) => {
                    if (event.nativeEvent.isComposing || event.repeat) return;
                    if (
                      event.key === "Enter" &&
                      !event.metaKey &&
                      !event.ctrlKey &&
                      !event.altKey
                    ) {
                      event.preventDefault();
                      if (!inputValue.trim()) {
                        if (attendees.length > 0 && !findTimeActive) {
                          onFindTime();
                        }
                        return;
                      }
                      addAttendees(inputValue);
                      return;
                    }
                    if (
                      event.key === "Escape" &&
                      !event.metaKey &&
                      !event.ctrlKey &&
                      !event.altKey &&
                      !event.shiftKey
                    ) {
                      event.preventDefault();
                      event.stopPropagation();
                      if (inputValue) {
                        setInputValue("");
                        setHasError(false);
                        return;
                      }
                      if (attendees.length > 0) {
                        commitAttendees([]);
                        if (findTimeActive) commitFindTime(null);
                        return;
                      }
                      inputRef.current?.blur();
                    }
                  }}
                  onBlur={() => addAttendees(inputValue)}
                />
              </TooltipTrigger>
              <TooltipContent side="right" sideOffset={6}>
                <span>{t("mail.calendar.meet")}</span>
                <span className="ml-2 inline-flex items-center gap-1">
                  <ThreadActionKeycap>M</ThreadActionKeycap>
                </span>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>

        {hasError ? (
          <p role="alert" className="text-[12px] text-destructive">
            {t("mail.calendar.invalidAttendee")}
          </p>
        ) : null}

        {syncError ? (
          <p
            role="alert"
            data-testid="calendar-meet-with-sync-error"
            className="text-[12px] text-destructive"
          >
            {t("mail.calendar.meetWithSaveError")}
          </p>
        ) : null}
      </div>

      {attendees.length > 0 ? (
        <div className="MeetWith-findTimeContainer flex items-center gap-2">
          {findTimeActive ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled}
              onClick={onCancel}
            >
              {t("mail.calendar.cancel")}
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled}
              onClick={onFindTime}
            >
              {t("mail.calendar.findTime")}
            </Button>
          )}

          <TooltipProvider delayDuration={600}>
            <Tooltip>
              <TooltipTrigger asChild>
                <span>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={t("mail.calendar.moreDurations")}
                        disabled={disabled}
                        className="gap-1 px-2"
                      >
                        <span>{`${selectedDuration}m`}</span>
                        <IconChevronDown
                          aria-hidden="true"
                          className="size-3.5"
                        />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {CALENDAR_MEET_WITH_DURATIONS.map((duration) => (
                        <DropdownMenuItem
                          key={duration}
                          onSelect={() => onDurationChange(duration)}
                        >
                          {`${duration}m`}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </span>
              </TooltipTrigger>
              <TooltipContent side="top" sideOffset={6}>
                {t("mail.calendar.moreDurations")}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      ) : null}
    </aside>
  );
}
