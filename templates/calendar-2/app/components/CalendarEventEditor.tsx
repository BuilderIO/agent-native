import { useT } from "@agent-native/core/client/i18n";
import { useDesignSystem } from "@agent-native/toolkit/design-system/context";
import { MenuRadioGroup } from "@/components/ui/base-ui/menu";
import { Skeleton } from "@/components/ui/skeleton";
import { sonnerToast } from "@/components/ui/sonner";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  OPEN_EDITOR_MAX_ATTENDEES,
  clipOpenEditorDescription,
  clipOpenEditorText,
  type OpenEditorState,
} from "@shared/calendar-open-editor";
import {
  type CalendarHourCycle,
  type CalendarWorkingHours,
  type CalendarMapProvider,
  type CalendarWeekStartsOn,
} from "@shared/calendar-view-settings";
import { allDayEventDateKey } from "@shared/calendar-visible-range";
import {
  type GoogleEventColorId,
  isGoogleEventColorId,
} from "@shared/event-colors";
import { EVENT_TITLE_MAX_LENGTH } from "@shared/event-title";
import type {
  CalendarEvent,
  CalendarEventAttendeeInput,
  CalendarEventConferenceAction,
  CalendarEventReminder,
  CalendarSource,
} from "@shared/types";
import { IconSun } from "@tabler/icons-react";
import {
  IconArrowBackUp,
  IconArrowsExchange,
  IconArrowRight,
  IconCheck,
  IconCalendarX,
  IconChevronDown,
  IconClockHour9,
  IconDots,
  IconMail,
  IconMapPin,
  IconRefresh,
  IconRepeatOff,
  IconUser,
  IconUsers,
  IconVideo,
  IconWorld,
  IconX,
} from "@tabler/icons-react";
import type { ComponentProps, FormEvent, RefObject } from "react";
import {
  forwardRef,
  Fragment,
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { calendarEventFields } from "@/components/calendar-event-fields";
import type {
  EditTarget,
  EventEditorBeforeClose,
  EventEditorType,
  EventEditorValues,
} from "@/components/calendar-event-helpers";
import {
  convertDateTimeInputZone,
  dateFromInputInZone,
  dateTimeInputForDateKey,
  dateTimeInputInZone,
  formatPanelDuration,
  formatEditorTime,
  formatRecurrenceLabel,
  isRecurrenceRule,
  getBirthdayRecurrence,
  getRecurrencePresets,
  inferEventTypeFromTitle,
  isCalendarEventCreateType,
  isValidTimeZone,
  RecurrenceText,
  renderEditorTimeZoneLabel,
  sortEditorParticipants,
  summarizeEditorParticipants,
} from "@/components/calendar-event-helpers";
import { calendarEventIsPast } from "@/components/calendar-event-past";
import { CalendarDateField } from "@/components/CalendarDateField";
import { EventAvailabilityFields } from "@/components/CalendarEventAvailabilityFields";
import { EventCalendarPicker } from "@/components/CalendarEventCalendarPicker";
import { EventDescriptionField } from "@/components/CalendarEventDescriptionField";
import type { EventEditorEventActions } from "@/components/CalendarEventEditorHeader";
import {
  EventEditorHeaderActions,
  EventTypeMenu,
} from "@/components/CalendarEventEditorHeader";
import { EVENT_EDITOR_SURFACE_ATTRIBUTE } from "@/components/CalendarEventEditorLayer";
import { CalendarEventMeetingNotes } from "@/components/CalendarEventMeetingNotes";
import { EventRemindersField } from "@/components/CalendarEventRemindersField";
import {
  EventAttachments,
  EventDerivedLinks,
  ParticipantOptionsMenu,
} from "@/components/CalendarEventSurfaces";
import type {} from "@/components/CalendarEventTitleField";
import { CalendarParticipantAvatar } from "@/components/CalendarParticipantAvatar";
import { shouldUpdateRsvp } from "@/components/calendars/calendar-rsvp";
import { CalendarConflictPreview } from "@/components/calendars/CalendarConflictPreview";
import {
  type EditorAttendee,
  editorAttendeeFromSaved,
  editorAttendeeFromSuggestion,
} from "@/components/calendars/editor-attendee";
import { MeetingTimeSuggestions } from "@/components/calendars/MeetingTimeSuggestions";
import {
  meetingProviderName,
  nativeConferenceVideoUrl,
} from "@/components/calendars/shortcut-meeting";
import { zoomMeetingRequest } from "@/components/calendars/zoom-meeting-request";
import { CalendarSeriesArrows } from "@/components/CalendarSeriesArrows";
import { CalendarSilentPrepBrief } from "@/components/CalendarSilentPrepBrief";
import { CalendarTimeCombobox } from "@/components/CalendarTimeCombobox";
import { CalendarTimeZoneCombobox } from "@/components/CalendarTimeZoneCombobox";
import { getParticipantEmailUrl } from "@/components/context-menu/CalendarEventContextMenu";
import {
  CustomRecurrenceDialog,
  canEditCustomRecurrence,
} from "@/components/CustomRecurrenceDialog";
import {
  rememberLocation,
  useRecentsAccount,
} from "@/components/event-recents";
import { EventAttachmentsInput } from "@/components/EventAttachmentsInput";
import {
  EventConferencingMenu,
  useAutoAddConferencingPrompt,
  withoutMeetingLink,
  type PendingMeetingLink,
} from "@/components/EventConferencingMenu";
import { EventLocationInput } from "@/components/EventLocationInput";
import {
  EventParticipantInput,
  type ParticipantSuggestion,
} from "@/components/EventParticipantInput";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/house/ActionMenu";
import { useConfirmation } from "@/components/house/dialogs";
import {
  EditorMenu,
  EditorMenuSeparator,
  RepeatAction,
  RepeatPreset,
} from "@/components/house/EditorMenu";
import { EventTitleEmoji } from "@/components/house/EventTitleEmoji";
import { Button, Input, Switch } from "@/components/house/forms";
import { InvitationResponse } from "@/components/house/InvitationResponse";
import { useIsHouseSkin } from "@/components/house/kit";
import { calendarLocationLinkUrl } from "@/components/settings/settings-behavior";
import { ButtonBase } from "@/components/ui/button";
import {
  callInteractiveAction as callAction,
  useActionQuery,
} from "@/lib/calendar-action-hooks";
import { restoreTimedEditorInputs } from "@/lib/calendar-all-day-restore";
import { getNewEventCalendarId } from "@/lib/calendar-create-default";
import { addDays, dateKey, parseDateKey } from "@/lib/calendar-dates";
import type { CalendarDraftTimeRange } from "@/lib/calendar-draft-time-range";
import { allDayEventDateKeys } from "@/lib/calendar-event-day-overlap";
import { calendarPlatformModifierHeld } from "@/lib/calendar-keyboard-shortcuts";
import { withOrganizerRow } from "@/lib/calendar-organizer-row";
import {
  isCalendarPhoneWidthViewport,
  isReferenceTabletShell,
} from "@/lib/calendar-phone-viewport";
import {
  useCarriedCreateEdits,
  type CarriedCreateEdits,
} from "@/lib/carried-create-edits";
import type {
  ConflictPreviewAlternative,
  EventConflictPreviewAnalysis,
} from "@/lib/conflict-preview";
import { moveRecurrenceStartDay } from "@/lib/custom-recurrence";
import { createEditorFlush } from "@/lib/editor-flush";
import {
  eventTypeCalendarDisabledReason,
  specialEventCalendarFor,
} from "@/lib/event-type-calendar-availability";
import type { MeetingTimeSuggestion } from "@/lib/meeting-time-suggestions";
import {
  DEFAULT_AUTOSAVE_DELAY_MS,
  getEditorCommitFailure,
  isEditorCommitDirty,
  isEditorCommitSaving,
  type EditorCommitIntent,
  type EditorCommitState,
  useEventEditorAutosave,
  useEventEditorCommitState,
} from "@/lib/use-event-editor-autosave";

import { CalendarJoinSplitButton } from "./CalendarJoinSplitButton";

import "./CalendarEventEditor.css";

export const OPEN_VALUES_EDIT_REPORT_DELAY_MS = 200;

const RSVP_STATUS_KEYS = {
  accepted: "calendarStudio.rsvpYes",
  declined: "calendarStudio.rsvpNo",
  tentative: "calendarStudio.rsvpMaybe",
  needsAction: "calendarStudio.rsvpNoResponse",
} as const;

function meetWithAutoTitle(
  people: readonly (CalendarEventAttendeeInput & {
    self?: boolean;
    resource?: boolean;
  })[],
  calendars: readonly CalendarSource[],
  t: ReturnType<typeof useT>,
): string {
  const ownEmails = new Set(
    calendars
      .map((calendar) => calendar.email?.trim().toLowerCase())
      .filter((email): email is string => Boolean(email)),
  );
  const filtered = people.filter((attendee) => {
    if (attendee.self || attendee.resource) return false;
    const email = attendee.email.trim().toLowerCase();
    return Boolean(email) && !ownEmails.has(email);
  });
  if (filtered.length === 0) return "";
  if (filtered.length >= 3) {
    return t("calendarStudio.groupMeetingTitle", {
      defaultValue: "Group meeting",
    });
  }
  return t("calendarStudio.meetingWithTitle", {
    name: filtered
      .map((attendee) => attendee.displayName || attendee.email)
      .join(", "),
  });
}

function isSameDraftWithMoreAttendees(
  previous: Extract<EditTarget, { mode: "create" }>,
  next: Extract<EditTarget, { mode: "create" }>,
) {
  if (previous.agentDraft || next.agentDraft) return false;
  if (!previous.initialAttendees?.length || !next.initialAttendees?.length) {
    return false;
  }
  const keys = new Set([...Object.keys(previous), ...Object.keys(next)]);
  keys.delete("initialAttendees");
  return [...keys].every((key) =>
    Object.is(
      (previous as Record<string, unknown>)[key],
      (next as Record<string, unknown>)[key],
    ),
  );
}

function allDayEditorEndDay(
  event: Pick<CalendarEvent, "startAt" | "endAt" | "startDate" | "endDate">,
  fallback: Date,
): Date {
  const { start, end } = allDayEventDateKeys(event);
  const startDay = parseDateKey(start);
  const endDay = parseDateKey(end);
  if (!endDay) return fallback;
  if (startDay && endDay.getTime() <= startDay.getTime()) return startDay;
  return addDays(endDay, -1);
}

const appliedCalendarRequests = new WeakSet<object>();

type EditorSchedule = Pick<
  CalendarEvent,
  "allDay" | "startAt" | "endAt" | "startDate" | "endDate"
>;

function scheduleKey(
  schedule: Pick<EditorSchedule, "allDay" | "startAt" | "endAt">,
): string {
  const point = (value: string) =>
    schedule.allDay ? value.slice(0, 10) : String(Date.parse(value));
  return `${schedule.allDay}|${point(schedule.startAt)}|${point(schedule.endAt)}`;
}

function editorScheduleInputs(
  schedule: EditorSchedule,
  timeZone: string,
): { start: string; end: string } {
  if (!schedule.allDay)
    return {
      start: dateTimeInputInZone(new Date(schedule.startAt), timeZone),
      end: dateTimeInputInZone(new Date(schedule.endAt), timeZone),
    };
  const start = allDayEventDateKeys(schedule).start;
  const fallback = parseDateKey(start) ?? new Date(schedule.startAt);
  return {
    start: `${start}T00:00`,
    end: `${dateKey(allDayEditorEndDay(schedule, fallback))}T00:00`,
  };
}

type EditorTitleFieldProps = Omit<
  ComponentProps<typeof Input>,
  "value" | "onChange"
> & {
  value: string;
  onValueChange: (next: string) => void;
  allowEmoji: boolean;
  showWrappedTitle: boolean;
};

const EditorTitleField = forwardRef<HTMLInputElement, EditorTitleFieldProps>(
  function EditorTitleField(
    {
      value,
      onValueChange,
      onBlur,
      allowEmoji,
      showWrappedTitle,
      ...inputProps
    },
    ref,
  ) {
    const [draft, setDraft] = useState(value);
    const draftRef = useRef(value);
    const pendingSentRef = useRef<string[]>([]);
    useEffect(() => {
      const pending = pendingSentRef.current;
      if (value === draftRef.current) {
        pending.length = 0;
        return;
      }
      const idx = pending.indexOf(value);
      if (idx !== -1) {
        pending.splice(0, idx + 1);
        return;
      }
      pending.length = 0;
      draftRef.current = value;
      setDraft(value);
    }, [value]);
    // Text and emoji changes share the editor's pending revision and autosave.
    const changeDraft = (next: string) => {
      if (next === draftRef.current) return;
      draftRef.current = next;
      pendingSentRef.current.push(next);
      setDraft(next);
      onValueChange(next);
    };
    return (
      <>
        <Input
          {...inputProps}
          ref={ref}
          value={draft}
          onBlur={(event) => {
            if (draftRef.current === value) pendingSentRef.current.length = 0;
            onBlur?.(event);
          }}
          onChange={(event) => changeDraft(event.target.value)}
        />
        {showWrappedTitle && draft ? (
          <span
            className="calendar-event-editor-title-display"
            aria-hidden="true"
          >
            {draft}
          </span>
        ) : null}
        {allowEmoji && <EventTitleEmoji title={draft} onChange={changeDraft} />}
      </>
    );
  },
);

export function CalendarEventEditor({
  // The contacts deviation's flag, passed down from the studio: this editor is rendered directly by
  // specs with no QueryClient, so it cannot read a flag hook itself.
  contactsNoticeEnabled = false,
  target,
  draftTimeRange,
  initialDraftTitle,
  consumePreviewSubmit,
  onDraftTitleChange,
  onDraftCalendarChange,
  onOpenValuesChange,
  seriesRecurrence,
  weekStartsOn = 0,
  hiddenWeekdays,
  hourCycle,
  workingHours,
  mapProvider = "google-maps",
  defaultTimeZoneId,
  defaultConferenceProviderId,
  defaultConferenceProviderForCalendar,
  titleFocusRequest,
  calendarFocusRequest,
  calendarRequest,
  attendeeFocusRequest,
  descriptionFocusRequest = 0,
  onDescriptionFocusHandled,
  locationFocusRequest = 0,
  dateFocusRequest = 0,
  endFocusRequest = 0,
  allDayFocusRequest = 0,
  timeZoneFocusRequest = 0,
  latestEvent,
  participantEvent,
  timeFocusRequest = 0,
  recurrenceFocusRequest = 0,
  reminderFocusRequest = 0,
  conferencingFocusRequest = 0,
  linksFocusRequest = 0,
  calendars,
  saving,
  error,
  beforeCloseRef,
  settleGuestSaveRef,
  carriedCreateEditsRef,
  createdDraftEventId = null,
  createdEventCommitted = false,
  createdEventHandoff = null,
  createAutosaveEnabled = true,
  deferCreateAutosaveWhileTyping = false,
  onCancel,
  onDraftApproval,
  onDelete,
  onSubmit,
  onSubmitFromTitle = onSubmit,
  onAutosaveSubmit,
  onConfirmPendingCreate,
  onConfirmCreatedDraft,
  onOpenTitleAgent,
  eventActions,
  onSelectSeriesEvent,
  onGoToEvent,
  onHoverSuggestion,
  onShowUpcomingSuggestions,
  conflictPreviewAnalysis,
  requestedConflictPreview,
  onConflictPreviewActiveOptionChange,
  showHeader = true,
  showHeaderClose = false,
  showHeaderDone = false,
  showCreateActions = true,
  referenceRail = false,
  mobilePopover = false,
}: {
  /** The documented contacts deviation, read by the studio where the providers exist. */
  contactsNoticeEnabled?: boolean;
  target: NonNullable<EditTarget>;
  draftTimeRange?: CalendarDraftTimeRange | undefined;
  initialDraftTitle?: string | undefined;
  consumePreviewSubmit?: (title: string) => boolean;
  /** Reports the typed title of a create draft so the grid chip can show it live. */
  onDraftTitleChange?: ((title: string) => void) | undefined;
  onDraftCalendarChange?: ((calendarId: string) => void) | undefined;
  /** Reports the editor's current field values, unsaved edits included; null once it closes. */
  onOpenValuesChange?:
    | ((values: OpenEditorState | null, revision?: number) => void)
    | undefined;
  /** The series rule an occurrence belongs to, read ahead of opening by the host. */
  seriesRecurrence?: { pending: boolean; lines: string[] | null } | undefined;
  weekStartsOn?: CalendarWeekStartsOn | undefined;
  hiddenWeekdays?: readonly number[] | undefined;
  hourCycle?: CalendarHourCycle | undefined;
  workingHours?: CalendarWorkingHours | undefined;
  mapProvider?: CalendarMapProvider | undefined;
  defaultTimeZoneId?: string | undefined;
  defaultConferenceProviderId?: "meet" | null | undefined;
  defaultConferenceProviderForCalendar?:
    | ((calendar: CalendarSource) => "meet" | null)
    | undefined;
  titleFocusRequest: number;
  calendarFocusRequest: number;
  calendarRequest?: { calendarId: string } | undefined;
  attendeeFocusRequest: number;
  descriptionFocusRequest?: number | undefined;
  onDescriptionFocusHandled?: ((request: number) => void) | undefined;
  locationFocusRequest?: number | undefined;
  dateFocusRequest?: number | undefined;
  endFocusRequest?: number | undefined;
  allDayFocusRequest?: number | undefined;
  timeZoneFocusRequest?: number | undefined;
  /** The open event as the latest read has it; untouched text fields follow it. */
  latestEvent?: CalendarEvent | undefined;
  participantEvent?: CalendarEvent | undefined;
  timeFocusRequest?: number | undefined;
  recurrenceFocusRequest?: number | undefined;
  reminderFocusRequest?: number | undefined;
  conferencingFocusRequest?: number | undefined;
  linksFocusRequest?: number | undefined;
  calendars: CalendarSource[];
  saving: boolean;
  error: string | null;
  beforeCloseRef: { current: EventEditorBeforeClose };
  settleGuestSaveRef: { current: (revision: number) => void };
  carriedCreateEditsRef?: RefObject<CarriedCreateEdits | null>;
  createdDraftEventId?: string | null | undefined;
  /** The open editor's event was just committed by an explicit Create on the create page. */
  createdEventCommitted?: boolean | undefined;
  createdEventHandoff?:
    | { sourceTarget: EditTarget; eventId: string }
    | null
    | undefined;
  createAutosaveEnabled?: boolean | undefined;
  deferCreateAutosaveWhileTyping?: boolean | undefined;
  onCancel: () => void;
  onDraftApproval?: ((discard: boolean) => Promise<void>) | undefined;
  onDelete: () => void;
  onSubmit: (values: EventEditorValues, revision: number) => Promise<boolean>;
  onSubmitFromTitle?: (
    values: EventEditorValues,
    revision: number,
  ) => Promise<boolean>;
  onConfirmPendingCreate?: (isCurrent: () => boolean) => void;
  onConfirmCreatedDraft?: () => void;
  /**
   * The idle autosave's own commit entry. It is not the user's commit point, so it commits the
   * draft without raising the pending-changes dialog; that dialog opens only on Enter/Save or on
   * leaving the event. Falls back to `onSubmit`.
   */
  onAutosaveSubmit?: (
    values: EventEditorValues,
    revision: number,
  ) => Promise<boolean>;
  onOpenTitleAgent?: (() => void) | undefined;
  eventActions?: EventEditorEventActions | undefined;
  onSelectSeriesEvent?: ((event: CalendarEvent) => void) | undefined;
  onGoToEvent?: (() => void) | undefined;
  onHoverSuggestion?:
    | ((suggestion: MeetingTimeSuggestion | null) => void)
    | undefined;
  onShowUpcomingSuggestions?: (() => void) | undefined;
  conflictPreviewAnalysis?: EventConflictPreviewAnalysis | null | undefined;
  requestedConflictPreview?:
    | {
        eventId: string;
        option: ConflictPreviewAlternative;
        seq: number;
      }
    | null
    | undefined;
  onConflictPreviewActiveOptionChange?:
    | ((optionId: string | null) => void)
    | undefined;
  showHeader?: boolean | undefined;
  showHeaderClose?: boolean | undefined;
  showHeaderDone?: boolean;
  showCreateActions?: boolean;
  referenceRail?: boolean;
  mobilePopover?: boolean;
}) {
  const t = useT();
  const house = useIsHouseSkin();
  const ScheduleControl = house ? Button : ButtonBase;
  const {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
  } = useConfirmation();
  const originalSkin = useDesignSystem()?.name === "reference";
  const initializedTarget = useRef<EditTarget>(null);
  // A create that resolves swaps the target for the saved event; the editor keeps its draft across
  // that swap, so acknowledgements started against the create still belong to this editor.
  const createdFromTarget = useRef<EditTarget>(null);
  const inferenceUndone = useRef(false);
  const titleInputRef = useRef<HTMLInputElement | null>(null);
  // Pending from the first render so the title input claims focus when it attaches, in the commit
  // itself, instead of waiting for the passive effect that runs after the browser has painted.
  const titleFocusPendingRef = useRef(titleFocusRequest > 0);
  const calendarSelectRef = useRef<HTMLButtonElement>(null);
  const reminderInputRef = useRef<HTMLInputElement>(null);
  const recurrenceTriggerRef = useRef<HTMLButtonElement>(null);
  const [recurrenceMenuOpen, setRecurrenceMenuOpen] = useState(false);
  const attendeeInputRef = useRef<HTMLInputElement>(null);
  const editorRootRef = useRef<HTMLDivElement>(null);
  const editorFormRef = useRef<HTMLFormElement>(null);
  const [title, setTitle] = useState("");
  const [titleFocused, setTitleFocused] = useState(false);
  const pendingTitleRef = useRef<{
    target: NonNullable<EditTarget>;
    title: string;
    baseRevision: number;
    revision: number;
  } | null>(null);
  const draftTitleReporterRef = useRef(onDraftTitleChange);
  draftTitleReporterRef.current = onDraftTitleChange;
  useEffect(() => {
    draftTitleReporterRef.current?.(title);
  }, [title]);
  const [eventType, setEventType] = useState<EventEditorType>("event");
  const [autoDeclineMeetings, setAutoDeclineMeetings] = useState(false);
  const [calendarId, setCalendarId] = useState("");
  const draftCalendarReporterRef = useRef(onDraftCalendarChange);
  draftCalendarReporterRef.current = onDraftCalendarChange;
  useEffect(() => {
    if (calendarId) draftCalendarReporterRef.current?.(calendarId);
  }, [calendarId]);
  const [startValue, setStartValue] = useState("");
  const [endValue, setEndValue] = useState("");
  const [allDay, setAllDay] = useState(false);
  const [scheduleInitialized, setScheduleInitialized] = useState(false);
  const [savedTimes, setSavedTimes] = useState<{
    start: string;
    end: string;
    schedule: EditorSchedule | null;
  } | null>(null);
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const recentsAccount = useRecentsAccount();
  const primaryTimeZone =
    defaultTimeZoneId ??
    (Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC");
  const [timeZone, setTimeZone] = useState(primaryTimeZone);
  const initialTimeZoneRef = useRef(primaryTimeZone);
  const openedTextRef = useRef<{
    title: string;
    location: string;
    // guard:allow-required-description - calendar event body field tracked for dirty comparison, not UI chrome
    description: string;
  } | null>(null);
  const openedTitleRef = useRef<{ title: string } | null>(null);
  // An event opened from the painted cache can carry text a newer read replaces a moment later;
  // a field the user has not touched takes the newer text instead of keeping the old one.
  const latestTitle = latestEvent?.title;
  const latestTitleMissing = latestEvent?.titleMissing;
  const latestLocation = latestEvent?.location;
  const latestDescription = latestEvent?.description;
  const latestEventId = latestEvent?.id;
  // The write's own optimistic cache echo reaches `latestEvent` before the
  // transition-deferred `title` state commits, so `title === opened.title`
  // cannot tell this editor's in-flight draft from an external change. The
  // pending ref is written synchronously with each keystroke, so it can.
  const pendingTitleDraft = (baseline: string) => {
    const pending = pendingTitleRef.current;
    return pending &&
      pending.target === target &&
      pending.title.trim() !== baseline.trim()
      ? pending
      : null;
  };
  useEffect(() => {
    const opened = openedTitleRef.current;
    if (
      !opened ||
      target.mode !== "edit" ||
      latestEventId !== target.event.id ||
      initializedTarget.current !== target
    )
      return;
    const before = opened.title.trim();
    const fresh = latestTitleMissing ? "" : (latestTitle ?? "");
    if (fresh.trim() === before) return;
    if (title.trim() !== before) return;
    if (pendingTitleDraft(before)) return;
    setTitle(fresh);
    opened.title = fresh;
  }, [latestEventId, latestTitle, latestTitleMissing, target, title]);
  useEffect(() => {
    const opened = openedTextRef.current;
    if (
      !opened ||
      target?.mode !== "edit" ||
      latestEventId !== target.event.id ||
      initializedTarget.current !== target
    )
      return;
    const freshTitle = latestTitleMissing ? "" : (latestTitle ?? "").trim();
    const titleDraft = pendingTitleDraft(opened.title);
    if (freshTitle !== opened.title) {
      if (titleDraft) {
        // Our own draft, echoed by the optimistic cache: keep it visible
        // without moving the opened baseline the next save diffs against.
        if (titleDraft.title.trim() === freshTitle && title !== freshTitle)
          setTitle(freshTitle);
      } else if (title === opened.title) {
        setTitle(freshTitle);
        opened.title = freshTitle;
      }
    }
    if (typeof latestDescription === "string") {
      const before = opened.description;
      const fresh = latestDescription.trim();
      if (fresh !== before && description.trim() === before) {
        setDescription(latestDescription);
        opened.description = fresh;
      }
    }
    if (typeof latestLocation === "string") {
      const before = opened.location;
      const fresh = latestLocation.trim();
      if (fresh !== before && location.trim() === before) {
        setLocation(latestLocation);
        opened.location = fresh;
      }
    }
  }, [
    latestEventId,
    latestTitle,
    latestTitleMissing,
    latestDescription,
    latestLocation,
    target,
    title,
    description,
    location,
  ]);
  const sentScheduleRef = useRef<string | undefined>(undefined);
  const openedScheduleRef = useRef<EditorSchedule | null>(null);
  const latestStartAt = latestEvent?.startAt;
  const latestEndAt = latestEvent?.endAt;
  const latestStartDate = latestEvent?.startDate;
  const latestEndDate = latestEvent?.endDate;
  const latestAllDay = latestEvent?.allDay;
  const [timeZoneEditing, setTimeZoneEditing] = useState(false);
  // Keep the conversion zone with the wall-time inputs when settings change
  // without replacing the open editor target.
  const [activeTimeZone, setActiveTimeZone] = useState(primaryTimeZone);
  const conflictScheduleRef = useRef({
    startValue,
    endValue,
    allDay,
    activeTimeZone,
  });
  conflictScheduleRef.current = {
    startValue,
    endValue,
    allDay,
    activeTimeZone,
  };
  const [conflictPreviewDraft, setConflictPreviewDraft] = useState<{
    eventId: string;
    optionId: string;
    originalStart: string;
    originalEnd: string;
    originalAllDay: boolean;
    history: Array<{
      optionId: string | null;
      start: string;
      end: string;
      allDay: boolean;
    }>;
  } | null>(null);
  const appliedConflictPreviewSeqRef = useRef<number | null>(null);
  const conflictPreviewTargetId =
    target.mode === "edit" ? target.event.id : null;
  useEffect(() => {
    setConflictPreviewDraft(null);
    appliedConflictPreviewSeqRef.current = null;
    onConflictPreviewActiveOptionChange?.(null);
  }, [conflictPreviewTargetId, onConflictPreviewActiveOptionChange]);
  const useEventTimeZone = activeTimeZone !== primaryTimeZone;
  const startInstant = useMemo(
    () => dateFromInputInZone(startValue, activeTimeZone),
    [startValue, activeTimeZone],
  );
  const endInstant = useMemo(
    () => dateFromInputInZone(endValue, activeTimeZone),
    [endValue, activeTimeZone],
  );
  useEffect(() => {
    const opened = openedScheduleRef.current;
    if (
      !opened ||
      target.mode !== "edit" ||
      latestEventId !== target.event.id ||
      initializedTarget.current !== target ||
      latestAllDay === undefined ||
      !latestStartAt ||
      !latestEndAt
    )
      return;
    const latest: EditorSchedule = {
      allDay: latestAllDay,
      startAt: latestStartAt,
      endAt: latestEndAt,
      startDate: latestStartDate,
      endDate: latestEndDate,
    };
    if (scheduleKey(latest) === scheduleKey(opened)) return;
    openedScheduleRef.current = latest;
    if (sentScheduleRef.current === scheduleKey(latest)) {
      sentScheduleRef.current = undefined;
      return;
    }
    const before = editorScheduleInputs(opened, activeTimeZone);
    if (
      allDay !== opened.allDay ||
      startValue !== before.start ||
      endValue !== before.end
    )
      return;
    const next = editorScheduleInputs(latest, activeTimeZone);
    setAllDay(latest.allDay);
    setStartValue(next.start);
    setEndValue(next.end);
    setSavedTimes(null);
  }, [
    scheduleInitialized,
    latestEventId,
    latestStartAt,
    latestEndAt,
    latestStartDate,
    latestEndDate,
    latestAllDay,
    target,
  ]);
  const [recurrence, setRecurrence] = useState<string[]>([]);
  // An occurrence carries no rule of its own; the master event owns it.
  const [seriesRule, setSeriesRule] = useState<
    | { state: "idle" }
    | { state: "failed" }
    | { state: "loaded"; lines: string[] }
  >({ state: "idle" });
  const [customRecurrenceOpen, setCustomRecurrenceOpen] = useState(false);
  const [attendees, setAttendees] = useState<EditorAttendee[]>([]);
  const [showAllEditorAttendees, setShowAllEditorAttendees] = useState(false);
  const [selfResponseExpanded, setSelfResponseExpanded] = useState(false);
  const [meetingAvailability, setMeetingAvailability] = useState<
    | { state: "loading" }
    | { state: "error" }
    | {
        state: "loaded";
        calendar: "free" | "busy" | "unknown";
        participants: Array<{
          email: string;
          status: "free" | "busy" | "unknown";
        }>;
      }
    | null
  >(null);
  const [attendeeDraft, setAttendeeDraft] = useState("");
  const [attendeesChanged, setAttendeesChanged] = useState(false);
  const [rsvpChanged, setRsvpChanged] = useState(false);
  const [transparency, setTransparency] = useState<"opaque" | "transparent">(
    "opaque",
  );
  const [visibility, setVisibility] = useState<
    "default" | "public" | "private" | "confidential"
  >("default");
  const [remindersUseDefault, setRemindersUseDefault] = useState(true);
  const [reminders, setReminders] = useState<CalendarEventReminder[]>([]);
  const [eventColorId, setEventColorId] = useState<GoogleEventColorId | null>(
    null,
  );
  const [savedMeetingUrl, setSavedMeetingUrl] = useState<
    string | null | undefined
  >();
  const [meetingReadState, setMeetingReadState] = useState<
    "idle" | "loading" | "unavailable"
  >("idle");
  const meetingGeneration = useRef(0);
  const [meetingScope, setMeetingScope] = useState(0);
  const [meetingReadRequest, setMeetingReadRequest] = useState<{
    eventId: string;
    generation: number;
    target: typeof target;
  } | null>(null);
  const [pendingMeetingLink, setPendingMeetingLink] = useState<
    PendingMeetingLink | undefined
  >();
  const [conferenceAction, setConferenceAction] = useState<
    "create_google_meet" | "remove" | undefined
  >();
  const conferenceManuallySelected = useRef(false);
  const [attachments, setAttachments] = useState<
    NonNullable<CalendarEvent["attachments"]>
  >([]);
  const savedAttachmentsRef = useRef<typeof attachments | null>(null);
  const [changedGoogleFields, setChangedGoogleFields] = useState<
    Set<
      | "recurrence"
      | "transparency"
      | "visibility"
      | "reminders"
      | "colorId"
      | "attachments"
    >
  >(() => new Set());
  const [formError, setFormError] = useState<string | null>(null);
  const commit = useEventEditorCommitState();
  const autosaveInFlightRef = useRef(false);
  const commitState = commit.state;
  const isSaving = isEditorCommitSaving(commitState) || saving;
  const commitFailure = getEditorCommitFailure(commitState);
  const commitFailureMessage =
    commitFailure?.cause instanceof Error
      ? commitFailure.cause.message
      : typeof commitFailure?.cause === "string" && commitFailure.cause.trim()
        ? commitFailure.cause
        : null;
  // A submit that returns false with no cause handed the save to the
  // confirmation dialog (pending guest changes), so it is not a failure and
  // must not offer a retry behind the open dialog.
  const retryableCommitFailure = commitFailure?.cause != null;
  const displayError = formError ?? error ?? commitFailureMessage;
  const flushRef = useRef(createEditorFlush());
  const submitLatestRef = useRef<() => Promise<boolean>>(async () => false);
  const currentTargetRef = useRef(target);
  currentTargetRef.current = target;
  const currentEditorSnapshot = () => ({
    target: currentTargetRef.current,
    revision: commit.stateRef.current.revision,
  });
  const getPendingTitle = (renderCommit: EditorCommitState = commitState) => {
    const pending = pendingTitleRef.current;
    const currentCommit = commit.stateRef.current;
    if (
      pending &&
      pending.target === target &&
      pending.baseRevision <= renderCommit.revision &&
      pending.revision <= currentCommit.revision &&
      pending.title.trim() !== openedTextRef.current?.title
    ) {
      return pending;
    }
    return null;
  };

  const [committedTimeRevision, setCommittedTimeRevision] = useState<number>();
  const markEdited = () => {
    setFormError(null);
    return commit.dispatch({ type: "EDIT" }).revision;
  };
  const changeCalendar = (value: string) => {
    const nextCalendar = calendars.find((calendar) => calendar.id === value);
    if (!nextCalendar) return;
    if (
      eventType !== "event" &&
      eventType !== "availabilityHold" &&
      (nextCalendar.provider !== "google_calendar" ||
        nextCalendar.primary !== true)
    ) {
      setFormError(t("calendarStudio.specialEventNeedsPrimaryCalendar"));
      return;
    }
    setCalendarId(value);
    if (target.mode === "edit") markEdited();
  };
  const carriedCreateEdits = useCarriedCreateEdits({
    carriedRef: carriedCreateEditsRef,
    fields: {
      title,
      location,
      description,
      startValue,
      endValue,
      allDay,
    },
    revision: () => commit.stateRef.current.revision,
  });

  const selectedCalendar = calendars.find(
    (calendar) => calendar.id === calendarId,
  );
  const isGoogleCalendar =
    (target.mode === "edit" && target.event.provider === "google_calendar") ||
    selectedCalendar?.provider === "google_calendar";
  const draftApproval =
    target.mode === "create" ? target.draftApproval : undefined;
  const readOnly =
    Boolean(draftApproval) ||
    (target.mode === "edit" &&
      (target.event.readOnly === true || selectedCalendar?.readOnly === true));
  const applyConflictPreviewOption = useCallback(
    (option: ConflictPreviewAlternative) => {
      if (target.mode !== "edit" || readOnly) return;
      const snap = conflictScheduleRef.current;
      const nextStart = dateTimeInputInZone(
        new Date(option.startAt),
        snap.activeTimeZone,
      );
      const nextEnd = dateTimeInputInZone(
        new Date(option.endAt),
        snap.activeTimeZone,
      );
      setConflictPreviewDraft((current) => {
        if (current && current.eventId === target.event.id) {
          if (current.optionId === option.id) return current;
          return {
            ...current,
            optionId: option.id,
            history: [
              ...current.history,
              {
                optionId: current.optionId,
                start: snap.startValue,
                end: snap.endValue,
                allDay: snap.allDay,
              },
            ],
          };
        }
        return {
          eventId: target.event.id,
          optionId: option.id,
          originalStart: snap.startValue,
          originalEnd: snap.endValue,
          originalAllDay: snap.allDay,
          history: [
            {
              optionId: null,
              start: snap.startValue,
              end: snap.endValue,
              allDay: snap.allDay,
            },
          ],
        };
      });
      setAllDay(false);
      setStartValue(nextStart);
      setEndValue(nextEnd);
      markEdited();
      onConflictPreviewActiveOptionChange?.(option.id);
    },
    [target, readOnly, onConflictPreviewActiveOptionChange],
  );
  const undoConflictPreviewOption = useCallback(() => {
    const current = conflictPreviewDraft;
    if (!current) return;
    const previous = current.history[current.history.length - 1];
    if (!previous) {
      setAllDay(current.originalAllDay);
      setStartValue(current.originalStart);
      setEndValue(current.originalEnd);
      setConflictPreviewDraft(null);
      onConflictPreviewActiveOptionChange?.(null);
      return;
    }
    setAllDay(previous.allDay);
    setStartValue(previous.start);
    setEndValue(previous.end);
    onConflictPreviewActiveOptionChange?.(previous.optionId);
    if (previous.optionId === null) {
      setConflictPreviewDraft(null);
    } else {
      setConflictPreviewDraft({
        ...current,
        optionId: previous.optionId,
        history: current.history.slice(0, -1),
      });
    }
  }, [conflictPreviewDraft, onConflictPreviewActiveOptionChange]);
  const cancelConflictPreviewOption = useCallback(() => {
    const current = conflictPreviewDraft;
    if (!current) return;
    setAllDay(current.originalAllDay);
    setStartValue(current.originalStart);
    setEndValue(current.originalEnd);
    setConflictPreviewDraft(null);
    onConflictPreviewActiveOptionChange?.(null);
  }, [conflictPreviewDraft, onConflictPreviewActiveOptionChange]);
  useEffect(() => {
    if (
      !requestedConflictPreview ||
      target.mode !== "edit" ||
      requestedConflictPreview.eventId !== target.event.id
    ) {
      return;
    }
    if (appliedConflictPreviewSeqRef.current === requestedConflictPreview.seq) {
      return;
    }
    appliedConflictPreviewSeqRef.current = requestedConflictPreview.seq;
    applyConflictPreviewOption(requestedConflictPreview.option);
  }, [requestedConflictPreview, target, applyConflictPreviewOption]);
  const preserveUnspecifiedEnd =
    target.mode === "edit" &&
    target.event.endTimeUnspecified === true &&
    !target.event.allDay;
  const savedConferenceUrl =
    target.mode === "edit"
      ? calendarEventFields(target.event, !readOnly).conferenceUrl
      : undefined;
  const conferenceUrl =
    pendingMeetingLink?.url ??
    (savedMeetingUrl === undefined
      ? savedConferenceUrl
      : (savedMeetingUrl ?? undefined));
  const joinMeeting = () => {
    if (!conferenceUrl) return;
    let provider: string | undefined;
    try {
      provider = meetingProviderName(conferenceUrl);
    } catch {
      provider = undefined;
    }
    const eventTitle = target.mode === "edit" ? target.event.title : title;
    sonnerToast.info(
      provider
        ? t("calendarStudio.joiningProviderMeetingTitle", { provider })
        : t("calendarStudio.joiningMeetingTitle"),
      eventTitle ? { description: `“${eventTitle}”` } : undefined,
    );
    window.open(conferenceUrl, "_blank", "noopener,noreferrer");
  };
  const savedAttendees =
    target.mode === "edit"
      ? withOrganizerRow(
          (participantEvent?.id === target.event.id
            ? participantEvent
            : target.event
          ).attendees ?? [],
          target.event,
        )
      : undefined;
  const selfAttendee = savedAttendees?.find((attendee) => attendee.self);
  const participantCounts = summarizeEditorParticipants(
    attendees,
    savedAttendees,
  );
  const participantResponseCounts = [
    ["accepted", "calendarStudio.participantsYes"],
    ["tentative", "calendarStudio.participantsMaybe"],
    ["declined", "calendarStudio.participantsNo"],
    ["needsAction", "calendarStudio.participantsAwaiting"],
  ] as const;
  const participantSummary = participantResponseCounts
    .flatMap(([status, key]) => {
      const count = participantCounts[status];
      return count ? [t(key, { count })] : [];
    })
    .join(", ");
  const compactGuestEntry = attendees.length === 0;
  const meetingParticipantEmails =
    target.mode === "create" && target.initialAttendees?.length
      ? [
          ...new Set(
            attendees.map((attendee) => attendee.email.trim().toLowerCase()),
          ),
        ]
          .sort()
          .join("\n")
      : "";
  // The suggestion cards render in edit mode, where the availability effect
  // above is intentionally not populated, so they need their own guest list.
  const canFindNewTime =
    target.mode === "edit" &&
    !allDay &&
    !readOnly &&
    attendees.some((attendee) => !attendee.self && !attendee.resource);
  // An organizer-created Google event has no self attendee row, so the organizer's own email is added
  // for the availability read.
  const suggestionParticipants = [
    ...new Set(
      [
        ...attendees.map((attendee) => attendee.email),
        ...(target.mode === "edit" &&
        target.event.organizerSelf === true &&
        target.event.organizerEmail
          ? [target.event.organizerEmail]
          : []),
      ]
        .map((email) => email.trim().toLowerCase())
        .filter(Boolean),
    ),
  ].sort();
  const editorParticipants =
    target.mode === "edit"
      ? sortEditorParticipants(attendees, savedAttendees)
      : attendees;
  const collapseParticipants =
    target.mode === "edit" && attendees.length >= 6 && !showAllEditorAttendees;
  const participantLimit =
    selfAttendee?.organizer &&
    target.mode === "edit" &&
    !(target.event.organizerPresent ?? target.event.organizerSelf !== undefined)
      ? 4
      : 3;
  const visibleParticipants = collapseParticipants
    ? editorParticipants.filter((attendee, index) => {
        const previous = savedAttendees?.find(
          (item) => item.email === attendee.email,
        );
        return (
          index < participantLimit ||
          !previous ||
          previous.organizer ||
          previous.self ||
          previous.resource
        );
      })
    : editorParticipants;
  const expandParticipants =
    collapseParticipants && visibleParticipants.length < attendees.length ? (
      <Button
        className="calendar-event-see-all-participants"
        type="button"
        variant="ghost"
        size="xs"
        onClick={() => setShowAllEditorAttendees(true)}
      >
        {t("calendarStudio.seeAllParticipants", {
          count: attendees.filter(
            (attendee) =>
              !savedAttendees?.find((item) => item.email === attendee.email)
                ?.resource,
          ).length,
        })}
      </Button>
    ) : null;
  const zoomRequest = zoomMeetingRequest({
    title,
    start: allDay ? null : startInstant,
    end: allDay ? null : endInstant,
    timeZone,
  });
  const compactMeetingEntry =
    target.mode === "create" || (!conferenceUrl && !conferenceAction);
  const hasJoinLink = Boolean(
    pendingMeetingLink || (conferenceUrl && !conferenceAction),
  );
  const isBirthdayEvent = eventType === "birthday";
  const isAvailabilityHold = eventType === "availabilityHold";
  const restrictLocationAndDescription =
    isAvailabilityHold || (isGoogleCalendar && eventType === "outOfOffice");
  const isStatusEvent =
    eventType === "focusTime" || eventType === "outOfOffice";
  const ownsEvent =
    target.mode === "create" ||
    target.event.organizerSelf !== false ||
    Boolean(selfAttendee?.organizer);
  const showFindNewTime = canFindNewTime && (isGoogleCalendar || ownsEvent);
  const hasConference = Boolean(
    pendingMeetingLink || (conferenceUrl && conferenceAction !== "remove"),
  );
  const locationRepeatsMeeting = Boolean(
    conferenceUrl &&
    location.trim() &&
    !/\s/.test(location.trim()) &&
    meetingProviderName(location.trim()) === "Google Meet",
  );
  const showLocationRow =
    !isBirthdayEvent &&
    !isAvailabilityHold &&
    !restrictLocationAndDescription &&
    (target.mode === "create" ||
      (!(readOnly && !location) &&
        !(locationRepeatsMeeting && !ownsEvent) &&
        (ownsEvent || Boolean(location))));

  useEffect(() => {
    if (!meetingParticipantEmails || !isGoogleCalendar || allDay) {
      setMeetingAvailability(null);
      return;
    }
    const start = dateFromInputInZone(startValue, activeTimeZone);
    const end = dateFromInputInZone(endValue, activeTimeZone);
    const participants = meetingParticipantEmails.split("\n");
    if (!start || !end || end <= start || participants.length > 49) {
      setMeetingAvailability({ state: "error" });
      return;
    }
    let active = true;
    setMeetingAvailability({ state: "loading" });
    const timer = window.setTimeout(() => {
      void callAction<{
        calendar: "free" | "busy" | "unknown";
        participants: Array<{
          email: string;
          status: "free" | "busy" | "unknown";
        }>;
      }>("get-meeting-availability", {
        calendarId,
        participants,
        from: start.toISOString(),
        to: end.toISOString(),
      }).then(
        (result) => {
          if (!active) return;
          const statuses = new Set(["free", "busy", "unknown"]);
          if (
            !result ||
            !statuses.has(result.calendar) ||
            !Array.isArray(result.participants) ||
            result.participants.length !== participants.length ||
            result.participants.some(
              (item, index) =>
                !item ||
                item.email !== participants[index] ||
                !statuses.has(item.status),
            )
          ) {
            setMeetingAvailability({ state: "error" });
            return;
          }
          setMeetingAvailability({ state: "loaded", ...result });
        },
        () => {
          if (active) setMeetingAvailability({ state: "error" });
        },
      );
    }, 300);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [
    meetingParticipantEmails,
    isGoogleCalendar,
    allDay,
    startValue,
    endValue,
    activeTimeZone,
    calendarId,
  ]);

  const markGoogleFieldChanged = (
    field:
      | "recurrence"
      | "transparency"
      | "visibility"
      | "reminders"
      | "colorId"
      | "attachments",
  ) => {
    setChangedGoogleFields((current) => new Set(current).add(field));
    markEdited();
  };

  const selectEventType = (nextType: EventEditorType): boolean => {
    if (target.mode !== "create") return false;
    // The type menu stays selectable on any calendar; a calendar that cannot hold the type is swapped
    // for a primary Google one, and only an account with none refuses.
    const specialCalendar =
      nextType === "event" || nextType === "availabilityHold"
        ? selectedCalendar
        : specialEventCalendarFor(calendars, selectedCalendar);
    if (!specialCalendar) {
      setFormError(t("calendarStudio.specialEventNeedsPrimaryCalendar"));
      return false;
    }
    if (
      (nextType === "focusTime" || nextType === "outOfOffice") &&
      conferenceAction !== undefined
    ) {
      setFormError(t("calendarStudio.statusEventMeetingUnsupported"));
      return false;
    }
    if (
      nextType === "outOfOffice" &&
      (location.trim() ||
        description.trim() ||
        attendees.length > 0 ||
        attendeeDraft.trim())
    ) {
      setFormError(t("calendarStudio.outOfOfficeEventFieldsUnsupported"));
      return false;
    }
    if (
      nextType === "birthday" &&
      (location.trim() ||
        description.trim() ||
        attendees.length > 0 ||
        attendeeDraft.trim() ||
        conferenceAction !== undefined)
    ) {
      setFormError(t("calendarStudio.birthdayEventFieldsUnsupported"));
      return false;
    }

    if (specialCalendar.id !== selectedCalendar?.id) {
      setCalendarId(specialCalendar.id);
      sonnerToast(
        t("calendarStudio.eventTypeSwappedCalendarTitle", {
          calendarName: specialCalendar.name,
        }),
        {
          description: t(
            `calendarStudio.eventTypeSwappedCalendarMessage.${nextType}`,
          ),
        },
      );
    }
    setEventType(nextType);
    if (nextType === "availabilityHold") {
      if (allDay) {
        const date = startValue.slice(0, 10);
        setStartValue(`${date}T09:00`);
        setEndValue(`${date}T09:30`);
      }
      setAllDay(false);
    } else if (nextType === "birthday") {
      const date = startValue.slice(0, 10);
      setAllDay(true);
      setStartValue(`${date}T00:00`);
      setEndValue(`${date}T00:00`);
      setTransparency("transparent");
      setVisibility("private");
      setChangedGoogleFields(
        (current) =>
          new Set([...current, "recurrence", "transparency", "visibility"]),
      );
    } else if (nextType === "focusTime" || nextType === "outOfOffice") {
      if (allDay) {
        const date = startValue.slice(0, 10);
        setStartValue(`${date}T09:00`);
        setEndValue(`${date}T09:30`);
      }
      setAllDay(false);
      setTransparency("opaque");
      if (eventType === "birthday") setVisibility("default");
      setChangedGoogleFields(
        (current) => new Set([...current, "transparency"]),
      );
    } else if (eventType !== "event") {
      setTransparency("opaque");
      setVisibility("default");
      setChangedGoogleFields(new Set());
    }
    markEdited();
    return true;
  };

  // A title that names a status event switches the type on its own, the way a
  // person reading it would expect, and the toast keeps that switch undoable.
  const inferEventTypeFromDraftTitle = (nextTitle: string) => {
    if (
      target.mode !== "create" ||
      eventType !== "event" ||
      allDay ||
      inferenceUndone.current
    )
      return;
    const inferred = inferEventTypeFromTitle(nextTitle, {
      focusTime: t("calendarStudio.focusTime"),
      outOfOffice: t("calendarStudio.outOfOffice"),
    });
    if (
      !inferred ||
      selectedCalendar?.provider !== "google_calendar" ||
      !selectedCalendar.primary ||
      conferenceAction !== undefined
    )
      return;
    const schedule = {
      allDay,
      startValue,
      endValue,
      transparency,
      visibility,
      changedGoogleFields,
    };
    if (!selectEventType(inferred)) return;
    sonnerToast(
      t("calendarStudio.eventTypeInferredTitle", {
        eventType: t(`calendarStudio.${inferred}`),
      }),
      {
        action: {
          label: t("calendarStudio.eventTypeInferredUndo"),
          onClick: () => {
            inferenceUndone.current = true;
            setEventType("event");
            setAllDay(schedule.allDay);
            setStartValue(schedule.startValue);
            setEndValue(schedule.endValue);
            setTransparency(schedule.transparency);
            setVisibility(schedule.visibility);
            setChangedGoogleFields(schedule.changedGoogleFields);
          },
        },
      },
    );
  };

  useEffect(() => {
    if (!target || initializedTarget.current === target) return;
    if (target.mode === "create" && calendars.length === 0) return;
    const previousTarget = initializedTarget.current;
    initializedTarget.current = target;
    if (
      previousTarget?.mode === "create" &&
      target.mode === "create" &&
      isSameDraftWithMoreAttendees(previousTarget, target)
    ) {
      const meetWithTitle = (people: CalendarEventAttendeeInput[]) =>
        meetWithAutoTitle(people, calendars, t);
      setTitle((current) =>
        current === meetWithTitle(previousTarget.initialAttendees ?? [])
          ? meetWithTitle(target.initialAttendees ?? [])
          : current,
      );
      setAttendees((current) => {
        const seen = new Set(
          current.map((attendee) => attendee.email.trim().toLowerCase()),
        );
        return [
          ...current,
          ...(target.initialAttendees ?? []).filter(
            (attendee) => !seen.has(attendee.email.trim().toLowerCase()),
          ),
        ];
      });
      setAttendeesChanged(true);
      return;
    }
    inferenceUndone.current = false;
    meetingGeneration.current++;
    setSavedMeetingUrl(undefined);
    const pendingMeeting =
      target.mode === "edit" &&
      target.event.conferenceData?.createRequestStatus === "pending" &&
      !nativeConferenceVideoUrl(target.event);
    setMeetingReadState(pendingMeeting ? "loading" : "idle");
    setMeetingReadRequest(
      pendingMeeting
        ? {
            eventId: target.event.id,
            generation: meetingGeneration.current,
            target,
          }
        : null,
    );
    if (
      previousTarget?.mode === "create" &&
      target.mode === "edit" &&
      createdEventHandoff?.sourceTarget === previousTarget &&
      createdEventHandoff.eventId === target.event.id
    ) {
      createdFromTarget.current = previousTarget;
      const previousCommit = commit.stateRef.current;
      if (previousCommit.kind === "save-failed") {
        commit.dispatch({ type: "SAVE_OK", revision: previousCommit.revision });
      }
      openedTextRef.current = {
        title: target.event.titleMissing ? "" : target.event.title.trim(),
        location: target.event.location.trim(),
        description: target.event.description.trim(),
      };
      // The create carried the Meet request; resending it on the next update would replace the
      // conference that request just made.
      setConferenceAction((action) =>
        action === "create_google_meet" ? undefined : action,
      );
      return;
    }
    createdFromTarget.current = null;
    const sameEvent =
      previousTarget?.mode === "edit" &&
      target.mode === "edit" &&
      previousTarget.event.id === target.event.id &&
      previousTarget.event.calendarId === target.event.calendarId;
    if (previousTarget && !sameEvent) setMeetingScope((scope) => scope + 1);
    const isEdit = target.mode === "edit";
    const createTimeZoneId =
      target.mode === "create" ? target.timeZoneId : undefined;
    const createDateZoneId = createTimeZoneId ?? defaultTimeZoneId;
    const createTimeZone = createTimeZoneId ?? primaryTimeZone;
    const initialZone = isEdit
      ? (target.event.startTimeZone ?? primaryTimeZone)
      : (createTimeZoneId ?? primaryTimeZone);
    const initialDisplayZone = isEdit ? primaryTimeZone : createTimeZone;
    const initialAllDay = isEdit
      ? target.event.allDay
      : (target.allDay ?? false);
    const initialDate = isEdit
      ? target.event.allDay
        ? (parseDateKey(
            allDayEventDateKey(target.event.startAt, target.event.startDate),
          ) ?? new Date(target.event.startAt))
        : new Date(target.event.startAt)
      : target.date;
    const initialDateKey = dateKey(initialDate);
    const startHour = isEdit ? initialDate.getHours() : target.hour;
    const startMinute = isEdit
      ? initialDate.getMinutes()
      : (target.minute ?? 0);
    const initialStart = initialAllDay
      ? `${dateKey(initialDate)}T00:00`
      : isEdit
        ? dateTimeInputInZone(initialDate, initialDisplayZone)
        : createTimeZoneId
          ? dateTimeInputForDateKey(initialDateKey, startHour, startMinute)
          : createDateZoneId
            ? dateTimeInputForDateKey(initialDateKey, startHour, startMinute)
            : dateTimeInputInZone(
                initialDate,
                createTimeZone,
                startHour,
                startMinute,
              );
    const initialStartInstant = initialAllDay
      ? null
      : dateFromInputInZone(initialStart, initialDisplayZone);
    const initialEndDate = initialStartInstant
      ? new Date(initialStartInstant.getTime() + 30 * 60_000)
      : initialDate;
    const initialEnd = isEdit
      ? target.event.allDay
        ? `${dateKey(allDayEditorEndDay(target.event, initialDate))}T00:00`
        : dateTimeInputInZone(new Date(target.event.endAt), initialDisplayZone)
      : initialAllDay
        ? `${dateKey(target.endDate ?? initialDate)}T00:00`
        : target.endMinute !== undefined
          ? createTimeZoneId || target.endDate
            ? dateTimeInputForDateKey(
                target.endDate ? dateKey(target.endDate) : initialDateKey,
                Math.floor(target.endMinute / 60),
                target.endMinute % 60,
              )
            : dateTimeInputInZone(
                initialDate,
                createTimeZone,
                Math.floor(target.endMinute / 60),
                target.endMinute % 60,
              )
          : dateTimeInputInZone(initialEndDate, createTimeZone);
    setTitle(
      isEdit
        ? target.event.titleMissing
          ? ""
          : target.event.title
        : (initialDraftTitle ??
            target.initialTitle ??
            (target.initialAttendees?.length
              ? meetWithAutoTitle(target.initialAttendees, calendars, t)
              : "")),
    );
    const existingEventType =
      isEdit && isCalendarEventCreateType(target.event.eventType)
        ? target.event.eventType
        : "event";
    setEventType(existingEventType);
    const initialCalendarId = isEdit
      ? target.event.calendarId
      : (target.calendarId ?? getNewEventCalendarId(calendars));
    const initialCalendar = calendars.find(
      (calendar) => calendar.id === initialCalendarId,
    );
    setCalendarId(initialCalendarId);
    setStartValue(initialStart);
    setEndValue(initialEnd);
    setAllDay(initialAllDay);
    setSavedTimes(null);
    setLocation(
      isEdit ? target.event.location : (target.initialLocation ?? ""),
    );
    setDescription(
      isEdit ? target.event.description : (target.initialDescription ?? ""),
    );
    sentScheduleRef.current = undefined;
    openedTextRef.current = isEdit
      ? {
          title: target.event.titleMissing ? "" : target.event.title.trim(),
          location: (target.event.location ?? "").trim(),
          description: (target.event.description ?? "").trim(),
        }
      : null;
    openedTitleRef.current = isEdit
      ? { title: (target.event.titleMissing ? "" : target.event.title).trim() }
      : null;
    openedScheduleRef.current = isEdit
      ? {
          allDay: target.event.allDay,
          startAt: target.event.startAt,
          endAt: target.event.endAt,
          startDate: target.event.startDate,
          endDate: target.event.endDate,
        }
      : null;
    setScheduleInitialized(true);
    setTimeZone(initialZone);
    initialTimeZoneRef.current = initialZone;
    setTimeZoneEditing(false);
    setActiveTimeZone(initialDisplayZone);
    setRecurrence(isEdit ? (target.event.recurrence ?? []) : []);
    setAttendees(
      isEdit
        ? withOrganizerRow(target.event.attendees ?? [], target.event).map(
            editorAttendeeFromSaved,
          )
        : (target.initialAttendees ?? []),
    );
    setAttendeeDraft("");
    setShowAllEditorAttendees(false);
    setSelfResponseExpanded(false);
    setAttendeesChanged(!isEdit && Boolean(target.initialAttendees?.length));
    setRsvpChanged(false);
    setTransparency(
      existingEventType === "birthday"
        ? "transparent"
        : existingEventType === "focusTime" ||
            existingEventType === "outOfOffice"
          ? "opaque"
          : isEdit
            ? (target.event.transparency ?? "opaque")
            : initialAllDay
              ? "transparent"
              : "opaque",
    );
    setVisibility(
      existingEventType === "birthday"
        ? "private"
        : isEdit
          ? (target.event.visibility ?? "default")
          : "default",
    );
    setRemindersUseDefault(
      isEdit ? (target.event.remindersUseDefault ?? true) : !initialAllDay,
    );
    setReminders(isEdit ? (target.event.reminders ?? []) : []);
    setEventColorId(
      isEdit && isGoogleEventColorId(target.event.colorId)
        ? target.event.colorId
        : null,
    );
    conferenceManuallySelected.current = false;
    setConferenceAction(
      !isEdit &&
        (initialCalendar && defaultConferenceProviderForCalendar
          ? defaultConferenceProviderForCalendar(initialCalendar)
          : defaultConferenceProviderId) === "meet" &&
        initialCalendar?.provider === "google_calendar" &&
        initialCalendar.connectionStatus === "connected" &&
        initialCalendar.readOnly === false &&
        (initialCalendar.accessRole === "owner" ||
          initialCalendar.accessRole === "writer")
        ? "create_google_meet"
        : undefined,
    );
    setPendingMeetingLink(undefined);
    setAttachments(isEdit ? (target.event.attachments ?? []) : []);
    savedAttachmentsRef.current = null;
    setChangedGoogleFields(
      new Set(!isEdit && initialAllDay ? ["reminders"] : []),
    );
    setFormError(null);
    commit.dispatch({ type: "RESET" });
    setCommittedTimeRevision(undefined);
    const carried = isEdit
      ? carriedCreateEdits.carriedChangesFor(target.event)
      : null;
    if (!carried) return;
    if (carried.title !== undefined) setTitle(carried.title);
    if (carried.location !== undefined) setLocation(carried.location);
    if (carried.description !== undefined) setDescription(carried.description);
    if (carried.startValue !== undefined) setStartValue(carried.startValue);
    if (carried.endValue !== undefined) setEndValue(carried.endValue);
    if (carried.allDay !== undefined) setAllDay(carried.allDay);
    markEdited();
  }, [
    target,
    createdEventHandoff,
    calendars,
    defaultConferenceProviderId,
    defaultConferenceProviderForCalendar,
    initialDraftTitle,
    primaryTimeZone,
  ]);

  useEffect(() => {
    if (
      target.mode !== "create" ||
      conferenceManuallySelected.current ||
      !defaultConferenceProviderForCalendar
    )
      return;
    const calendar = calendars.find((item) => item.id === calendarId);
    if (!calendar) return;
    setConferenceAction(
      defaultConferenceProviderForCalendar(calendar) === "meet" &&
        calendar.provider === "google_calendar" &&
        calendar.connectionStatus === "connected" &&
        calendar.readOnly === false &&
        (calendar.accessRole === "owner" || calendar.accessRole === "writer")
        ? "create_google_meet"
        : undefined,
    );
  }, [target, calendars, calendarId, defaultConferenceProviderForCalendar]);

  const appliedDraftRangeRef = useRef<CalendarDraftTimeRange | null>(null);
  useEffect(() => {
    if (target.mode !== "create" || !draftTimeRange) return;
    if (appliedDraftRangeRef.current === draftTimeRange) return;
    appliedDraftRangeRef.current = draftTimeRange;
    if (draftTimeRange.allDay) {
      const lastDay = parseDateKey(draftTimeRange.endDate);
      if (!lastDay) throw new Error("Invalid draft end date");
      setAllDay(true);
      setStartValue(`${draftTimeRange.startDate}T00:00`);
      setEndValue(`${dateKey(addDays(lastDay, -1))}T00:00`);
      return;
    }
    setAllDay(false);
    const zone = target.timeZoneId ?? primaryTimeZone;
    setActiveTimeZone(zone);
    setStartValue(dateTimeInputInZone(new Date(draftTimeRange.startAt), zone));
    setEndValue(dateTimeInputInZone(new Date(draftTimeRange.endAt), zone));
  }, [target, draftTimeRange, primaryTimeZone]);

  const claimTitleFocus = (input: HTMLInputElement | null) => {
    if (!input || !titleFocusPendingRef.current) return false;
    input.focus();
    if (document.activeElement !== input) return false;
    titleFocusPendingRef.current = false;
    input.select();
    return true;
  };
  const attachTitleInput = (input: HTMLInputElement | null) => {
    titleInputRef.current = input;
    claimTitleFocus(input);
  };

  useEffect(() => {
    titleFocusPendingRef.current = titleFocusRequest > 0;
    if (!titleFocusPendingRef.current) return;
    // Focus on mount, not a frame later: a frame can arrive hundreds of milliseconds late and the
    // first keystrokes would go to the page's shortcuts. The request stays pending until the title
    // really holds focus, however late it becomes focusable (a cold chunk can keep the surface
    // hidden or the field disabled for seconds); the person's own click or key ends it.
    let frame = 0;
    const retry = () => {
      if (claimTitleFocus(titleInputRef.current)) return;
      frame = window.requestAnimationFrame(retry);
    };
    const release = () => {
      titleFocusPendingRef.current = false;
      window.cancelAnimationFrame(frame);
    };
    document.addEventListener("pointerdown", release, true);
    document.addEventListener("keydown", release, true);
    retry();
    return () => {
      titleFocusPendingRef.current = false;
      window.cancelAnimationFrame(frame);
      document.removeEventListener("pointerdown", release, true);
      document.removeEventListener("keydown", release, true);
    };
  }, [titleFocusRequest]);

  useEffect(() => {
    if (linksFocusRequest <= 0) return;
    const focusRequest = window.requestAnimationFrame(() => {
      const field = editorRootRef.current?.querySelector<HTMLElement>(
        '[data-calendar-field="links"]',
      );
      field?.focus();
    });
    return () => window.cancelAnimationFrame(focusRequest);
  }, [linksFocusRequest]);

  useEffect(() => {
    if (conferencingFocusRequest <= 0) return;
    // The catalog binds `e j` to edit conferencing. The trigger marks itself
    // with data-calendar-field so this request has a stable target whichever
    // variant (add or provider) the editor is showing.
    const focusRequest = window.requestAnimationFrame(() => {
      const trigger = editorRootRef.current?.querySelector<HTMLElement>(
        '[data-calendar-field="conferencing"]',
      );
      trigger?.focus();
    });
    return () => window.cancelAnimationFrame(focusRequest);
  }, [conferencingFocusRequest]);

  useEffect(() => {
    if (calendarFocusRequest > 0) calendarSelectRef.current?.focus();
  }, [calendarFocusRequest]);

  useEffect(() => {
    if (!calendarRequest || appliedCalendarRequests.has(calendarRequest))
      return;
    appliedCalendarRequests.add(calendarRequest);
    changeCalendar(calendarRequest.calendarId);
  }, [calendarRequest]);

  useEffect(() => {
    if (attendeeFocusRequest > 0) attendeeInputRef.current?.focus();
  }, [attendeeFocusRequest]);

  useEffect(() => {
    if (locationFocusRequest <= 0) return;
    const focusRequest = window.requestAnimationFrame(() => {
      const field = editorRootRef.current?.querySelector<HTMLElement>(
        ".calendar-event-editor-location input:not(:disabled), .calendar-event-editor-location-display[tabindex]",
      );
      if (field instanceof HTMLInputElement) {
        field.focus();
        field.select();
      } else if (field) {
        field.dataset.selectOnEdit = "true";
        field.focus();
      }
    });
    return () => window.cancelAnimationFrame(focusRequest);
  }, [locationFocusRequest]);

  useEffect(() => {
    if (dateFocusRequest <= 0) return;
    const focusRequest = window.requestAnimationFrame(() => {
      editorRootRef.current
        ?.querySelector<HTMLElement>(".calendar-event-editor-date-trigger")
        ?.focus();
    });
    return () => window.cancelAnimationFrame(focusRequest);
  }, [dateFocusRequest]);

  useEffect(() => {
    if (endFocusRequest <= 0) return;
    const focusRequest = window.requestAnimationFrame(() => {
      editorRootRef.current
        ?.querySelector<HTMLElement>(
          ".calendar-event-editor-time-field--end input",
        )
        ?.focus();
    });
    return () => window.cancelAnimationFrame(focusRequest);
  }, [endFocusRequest]);

  useEffect(() => {
    if (allDayFocusRequest <= 0) return;
    const focusRequest = window.requestAnimationFrame(() => {
      const toggle = editorRootRef.current?.querySelector<HTMLButtonElement>(
        "#calendar-event-all-day",
      );
      if (toggle && !toggle.disabled) toggle.click();
    });
    return () => window.cancelAnimationFrame(focusRequest);
  }, [allDayFocusRequest]);

  useEffect(() => {
    if (timeZoneFocusRequest <= 0) return;
    const focusRequest = window.requestAnimationFrame(() => {
      const root = editorRootRef.current;
      if (!root) return;
      const collapsed = root.querySelector<HTMLButtonElement>(
        ".calendar-event-editor-timezone",
      );
      if (collapsed && !collapsed.disabled) collapsed.click();
      window.requestAnimationFrame(() => {
        const selector =
          root.dataset.zoneShortcutTarget === "switch"
            ? ".calendar-event-editor-timezone-expanded button"
            : ".calendar-event-editor-timezone-input";
        root.querySelector<HTMLElement>(selector)?.focus();
      });
    });
    return () => window.cancelAnimationFrame(focusRequest);
  }, [timeZoneFocusRequest]);

  useEffect(() => {
    if (timeFocusRequest <= 0) return;
    // The start-time field sits in the same lazily loaded editor, so poll for it
    // and stop as soon as it holds focus.
    let cancelled = false;
    let attempts = 0;
    const poll = window.setInterval(() => {
      if (cancelled) return;
      attempts += 1;
      // Ask for the input itself: a selector list would return the wrapper div
      // first (it is the ancestor and comes first in document order).
      const field =
        document.querySelector<HTMLElement>(
          ".calendar-event-editor-time-field--start input",
        ) ??
        document.querySelector<HTMLElement>(
          ".calendar-event-editor-time-field--start",
        );
      if (field) {
        if (document.activeElement !== field) field.focus();
        if (document.activeElement === field) window.clearInterval(poll);
      }
      if (attempts >= 40) window.clearInterval(poll);
    }, 150);
    return () => {
      cancelled = true;
      window.clearInterval(poll);
    };
  }, [timeFocusRequest, target.mode]);

  useEffect(() => {
    if (reminderFocusRequest <= 0) return;
    let cancelled = false;
    let attempts = 0;
    let poll = 0;
    const focusField = () => {
      const field =
        reminderInputRef.current ??
        editorRootRef.current?.querySelector<HTMLElement>(
          ".calendar-event-editor-reminders-input",
        );
      if (!field) return false;
      if (document.activeElement !== field) field.focus();
      return document.activeElement === field;
    };
    if (focusField()) return;
    const frame = window.requestAnimationFrame(() => {
      if (cancelled || focusField()) return;
      poll = window.setInterval(() => {
        if (cancelled) return;
        attempts += 1;
        if (focusField() || attempts >= 40) window.clearInterval(poll);
      }, 50);
    });
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(frame);
      if (poll) window.clearInterval(poll);
    };
  }, [reminderFocusRequest, target.mode]);

  const seriesEventId =
    target.mode === "edit" &&
    target.event.provider === "google_calendar" &&
    target.event.recurringEventId &&
    !target.event.recurrence?.length
      ? target.event.id
      : null;
  useEffect(() => {
    setSeriesRule({ state: "idle" });
    if (!seriesEventId || seriesRecurrence) return;
    const controller = new AbortController();
    callAction<{ recurrence: string[] | null }>(
      "get-event-series",
      { eventId: seriesEventId },
      { method: "GET", signal: controller.signal },
    ).then(
      (series) =>
        setSeriesRule(
          series.recurrence?.length
            ? { state: "loaded", lines: series.recurrence }
            : { state: "failed" },
        ),
      () => {
        if (!controller.signal.aborted) setSeriesRule({ state: "failed" });
      },
    );
    return () => controller.abort();
  }, [seriesEventId, seriesRecurrence !== undefined]);
  const seriesLines = seriesRecurrence
    ? seriesRecurrence.lines
    : seriesRule.state === "loaded"
      ? seriesRule.lines
      : null;
  const seriesRuleLoading =
    seriesEventId !== null &&
    (seriesRecurrence ? seriesRecurrence.pending : seriesRule.state === "idle");
  const shownRecurrence =
    recurrence.length > 0 || changedGoogleFields.has("recurrence")
      ? recurrence
      : (seriesLines ?? []);

  const buildOpenValues = (): OpenEditorState => {
    let startAt: string | null;
    let endAt: string | null;
    if (allDay) {
      const lastDay = parseDateKey(endValue.slice(0, 10));
      startAt = parseDateKey(startValue.slice(0, 10))
        ? startValue.slice(0, 10)
        : null;
      endAt = lastDay ? dateKey(addDays(lastDay, 1)) : null;
    } else {
      startAt = startInstant?.toISOString() ?? null;
      endAt = endInstant?.toISOString() ?? null;
    }
    return {
      eventId: target.mode === "edit" ? target.event.id : null,
      isDraft: target.mode === "create",
      dirty: target.mode === "create" || isEditorCommitDirty(commitState),
      calendarId,
      eventType,
      title: clipOpenEditorText(title),
      description: clipOpenEditorDescription(description),
      startAt,
      endAt,
      allDay,
      timeZone,
      location: clipOpenEditorText(location),
      attendees: attendees
        .slice(0, OPEN_EDITOR_MAX_ATTENDEES)
        .map((attendee) => attendee.email),
      ...(attendees.length > OPEN_EDITOR_MAX_ATTENDEES
        ? { attendeesTruncated: true }
        : {}),
    };
  };
  const buildOpenValuesRef = useRef(buildOpenValues);
  buildOpenValuesRef.current = buildOpenValues;

  const openValuesReporterRef = useRef(onOpenValuesChange);
  openValuesReporterRef.current = onOpenValuesChange;
  useEffect(() => {
    if (initializedTarget.current !== target) return;
    if (target.mode !== "edit") {
      openValuesReporterRef.current?.(
        buildOpenValuesRef.current(),
        commit.stateRef.current.revision,
      );
      return;
    }
    const timer = window.setTimeout(() => {
      openValuesReporterRef.current?.(buildOpenValuesRef.current());
    }, OPEN_VALUES_EDIT_REPORT_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [
    target,
    calendarId,
    eventType,
    title,
    description,
    startValue,
    endValue,
    allDay,
    activeTimeZone,
    timeZone,
    location,
    attendees,
    commitState,
  ]);
  useEffect(
    () => () => {
      const reporter = openValuesReporterRef.current;
      if (!reporter) return;
      const values = buildOpenValuesRef.current();
      if (values.isDraft) reporter(values);
      reporter(null);
    },
    [],
  );

  const submitOnce = async (
    intent: EditorCommitIntent = "explicit",
    expectedRevision?: number,
    renderCommit: EditorCommitState = commitState,
    submitExplicit = onSubmit,
    titleOverride?: string,
  ): Promise<boolean> => {
    const currentCommit = commit.stateRef.current;
    if (renderCommit.revision !== currentCommit.revision) {
      return false;
    }
    const revision = renderCommit.revision;
    if (expectedRevision !== undefined && expectedRevision !== revision) {
      return false;
    }
    if (
      target.mode === "edit" &&
      (readOnly ||
        !isEditorCommitDirty(renderCommit) ||
        !isEditorCommitDirty(currentCommit))
    ) {
      return !formError;
    }
    if (saving) return false;
    if (isEditorCommitSaving(currentCommit)) return false;
    const nextCommit =
      intent === "autosave"
        ? commit.dispatch({ type: "AUTOSAVE_DUE", revision })
        : currentCommit.kind === "save-failed"
          ? commit.dispatch({ type: "RETRY", intent: "explicit" })
          : commit.dispatch({
              type: "SAVE_START",
              intent: "explicit",
              revision,
            });
    if (nextCommit.kind !== "saving" || nextCommit.revision !== revision) {
      return false;
    }
    let start = dateFromInputInZone(startValue, activeTimeZone);
    let end = dateFromInputInZone(endValue, activeTimeZone);
    if (allDay) {
      start = parseDateKey(startValue.slice(0, 10));
      const endInclusive = parseDateKey(endValue.slice(0, 10));
      end = endInclusive ? addDays(endInclusive, 1) : null;
    } else {
      // An all-day save replaces the editor baseline. Keep the exact timed
      // instants for matching inputs, since the same clock time can occur twice.
      const opened = openedScheduleRef.current;
      const saved = opened?.allDay ? savedTimes?.schedule : opened;
      if (target.mode === "edit" && saved && !saved.allDay) {
        const inputs = editorScheduleInputs(saved, activeTimeZone);
        if (startValue === inputs.start) start = new Date(saved.startAt);
        if (endValue === inputs.end) end = new Date(saved.endAt);
      }
    }
    if (
      !calendarId ||
      !start ||
      (!preserveUnspecifiedEnd && (!end || end <= start))
    ) {
      const message = t("calendarStudio.eventDatesRequired");
      setFormError(message);
      commit.dispatch({ type: "SAVE_FAILED", revision, cause: message });
      return false;
    }
    const startAt = allDay ? dateKey(start) : start.toISOString();
    const endAt = preserveUnspecifiedEnd
      ? target.event.endAt
      : allDay
        ? dateKey(end!)
        : end!.toISOString();
    const birthday = eventType === "birthday";
    // Any outgoing rule on a series instance reads as a series change, so an
    // existing birthday resends its yearly rule only when the rule itself moves.
    const birthdayRuleChanged =
      target.mode !== "edit" ||
      target.event.eventType !== "birthday" ||
      getBirthdayRecurrence(target.event.startAt).join() !==
        getBirthdayRecurrence(startAt).join();
    const statusType = eventType === "focusTime" || eventType === "outOfOffice";
    const meetingWriteGeneration = meetingGeneration.current;
    const effectiveTitle = titleOverride ?? title;
    const submitValues = {
      calendarId,
      title: effectiveTitle.trim(),
      ...(target.mode === "edit" && openedTextRef.current
        ? {
            titleChanged: effectiveTitle.trim() !== openedTextRef.current.title,
          }
        : {}),
      startAt,
      endAt,
      allDay,
      ...(isAvailabilityHold ? { availabilityHold: true as const } : {}),
      ...(target.mode === "edit" && openedScheduleRef.current
        ? { savedSchedule: openedScheduleRef.current }
        : {}),
      location: birthday ? "" : location.trim(),
      description: birthday ? "" : description.trim(),
      ...(target.mode === "edit" && openedTextRef.current && !birthday
        ? {
            openedTitle: openedTextRef.current.title,
            titleChanged: effectiveTitle.trim() !== openedTextRef.current.title,
            locationChanged: location.trim() !== openedTextRef.current.location,
            descriptionChanged:
              description.trim() !== openedTextRef.current.description,
          }
        : {}),
      ...(birthday
        ? { transparency: "transparent" as const }
        : statusType
          ? { transparency: "opaque" as const }
          : target.mode === "create" || changedGoogleFields.has("transparency")
            ? { transparency }
            : {}),
      ...(birthday
        ? { visibility: "private" as const }
        : changedGoogleFields.has("visibility")
          ? { visibility }
          : {}),
      ...(!birthday && (attendeesChanged || rsvpChanged)
        ? {
            attendees,
            ...(attendeesChanged ? { attendeesChanged: true } : {}),
            ...(rsvpChanged ? { rsvpChanged: true } : {}),
          }
        : {}),
      ...(!birthday &&
      !statusType &&
      changedGoogleFields.has("attachments") &&
      attachments !== savedAttachmentsRef.current
        ? { attachments }
        : {}),
      ...(isGoogleCalendar
        ? {
            ...(!birthday &&
            !(
              target.mode === "edit" &&
              calendarId !== target.event.calendarId &&
              !target.event.startTimeZone &&
              timeZone === initialTimeZoneRef.current
            )
              ? { timeZone }
              : {}),
            ...(birthday
              ? birthdayRuleChanged
                ? { recurrence: getBirthdayRecurrence(startAt) }
                : {}
              : changedGoogleFields.has("recurrence")
                ? { recurrence }
                : {}),
            ...(target.mode === "create" &&
            eventType !== "event" &&
            !isAvailabilityHold
              ? { eventType }
              : {}),
            ...(target.mode === "create" && statusType
              ? {
                  autoDeclineMode: autoDeclineMeetings
                    ? ("declineOnlyNewConflictingInvitations" as const)
                    : ("declineNone" as const),
                }
              : {}),
            ...(changedGoogleFields.has("reminders")
              ? { remindersUseDefault, reminders }
              : {}),
            ...(target.mode === "edit"
              ? changedGoogleFields.has("colorId")
                ? { colorId: eventColorId }
                : {}
              : eventColorId != null
                ? { colorId: eventColorId }
                : {}),
            ...(!birthday && !statusType
              ? pendingMeetingLink
                ? {
                    customConferenceUrl: pendingMeetingLink.url,
                    ...(pendingMeetingLink.title
                      ? { customConferenceName: pendingMeetingLink.title }
                      : {}),
                  }
                : conferenceAction
                  ? { conferenceAction }
                  : {}
              : {}),
          }
        : {}),
    };
    if (target.mode === "create")
      carriedCreateEdits.recordSentCreate({
        revision,
        calendarId,
        title: effectiveTitle.trim(),
        startAt,
      });
    const sentSchedule = scheduleKey({ allDay, startAt, endAt });
    sentScheduleRef.current =
      openedScheduleRef.current &&
      scheduleKey(openedScheduleRef.current) === sentSchedule
        ? undefined
        : sentSchedule;
    const isTargetStillMine = () => {
      const current = currentEditorSnapshot();
      return (
        current.target === target ||
        (createdFromTarget.current === target && current.target.mode === "edit")
      );
    };
    let saved = false;
    try {
      saved =
        intent === "autosave" && onAutosaveSubmit
          ? await onAutosaveSubmit(submitValues, revision)
          : await submitExplicit(submitValues, revision);
    } catch (cause: unknown) {
      if (isTargetStillMine()) {
        sentScheduleRef.current = undefined;
        commit.dispatch({ type: "SAVE_FAILED", revision, cause });
      }
      throw cause;
    }
    if (saved) {
      if (!birthday && submitValues.location) {
        rememberLocation(recentsAccount, { name: submitValues.location });
      }
      if (target.mode === "edit") carriedCreateEdits.settleCarried();
      if (isTargetStillMine()) {
        if (openedTextRef.current && submitValues.titleChanged !== false)
          openedTextRef.current.title = submitValues.title;
        // Each link edit creates a new list. Acknowledge only the list sent,
        // so an edit made during this save still goes out on the next one.
        if (submitValues.attachments)
          savedAttachmentsRef.current = submitValues.attachments;
        if (target.mode === "edit")
          openedScheduleRef.current = { allDay, startAt, endAt };
        commit.dispatch({ type: "SAVE_OK", revision });
      }
      const current = currentEditorSnapshot();
      if (
        pendingMeetingLink &&
        meetingGeneration.current === meetingWriteGeneration &&
        current.target === target
      ) {
        setSavedMeetingUrl(pendingMeetingLink.url);
        setPendingMeetingLink(undefined);
        setConferenceAction(undefined);
      } else if (
        conferenceAction === "remove" &&
        meetingGeneration.current === meetingWriteGeneration &&
        current.target === target
      ) {
        setSavedMeetingUrl(null);
        setConferenceAction(undefined);
      }
      if (
        conferenceAction === "create_google_meet" &&
        target.mode === "edit" &&
        meetingGeneration.current === meetingWriteGeneration &&
        current.target === target
      ) {
        setConferenceAction(undefined);
        setSavedMeetingUrl(null);
        setMeetingReadState("loading");
        setMeetingReadRequest({
          eventId: target.event.id,
          generation: meetingWriteGeneration,
          target,
        });
      }
      if (current.target === target && current.revision === revision) {
        setRsvpChanged(false);
      }
    } else if (isTargetStillMine()) {
      sentScheduleRef.current = undefined;
      commit.dispatch({ type: "SAVE_FAILED", revision, cause: null });
    }
    return saved;
  };
  const submit = ({
    eventSubmit,
    intent = "explicit",
    expectedRevision,
    retryIfChanged = false,
    submitExplicit = onSubmit,
  }: {
    eventSubmit?: FormEvent<HTMLFormElement>;
    intent?: EditorCommitIntent;
    expectedRevision?: number;
    retryIfChanged?: boolean;
    submitExplicit?: typeof onSubmit;
  } = {}): Promise<boolean> => {
    eventSubmit?.preventDefault();
    const pendingTitle = getPendingTitle(commitState);
    const effectiveCommit = pendingTitle
      ? commit.stateRef.current
      : commitState;
    const snapshot = { target, revision: effectiveCommit.revision };
    return flushRef.current(
      snapshot,
      () =>
        submitOnce(
          intent,
          expectedRevision,
          effectiveCommit,
          submitExplicit,
          pendingTitle?.title,
        ),
      (started) => {
        const current = currentEditorSnapshot();
        return (
          current.target === started.target &&
          current.revision === started.revision
        );
      },
      retryIfChanged || (eventSubmit && intent === "explicit")
        ? () => submitLatestRef.current()
        : undefined,
    );
  };
  submitLatestRef.current = () => submit();
  const canConfirmCreatedDraft = (state: typeof commitState) =>
    target.mode === "edit" &&
    target.event.id === createdDraftEventId &&
    !isEditorCommitDirty(state);
  // Enter confirms a clean autosaved draft in the form capture handler.
  // Release the field so Escape closes the confirmed event, not its picker.
  const retainDateFocus = !canConfirmCreatedDraft(commitState);
  const confirmDraft = () => {
    const pending = commit.stateRef.current;
    if (
      target.mode === "create" &&
      (pending.kind === "saved" ||
        (pending.kind === "saving" && pending.intent === "autosave"))
    ) {
      onConfirmPendingCreate?.(() => commit.stateRef.current === pending);
      return true;
    }
    if (canConfirmCreatedDraft(pending)) onConfirmCreatedDraft?.();
    return false;
  };

  const submitTitle = (submitExplicit = onSubmitFromTitle) => {
    titleInputRef.current?.blur();
    if (confirmDraft() || isSaving) return;
    void submit({ submitExplicit });
  };
  useEffect(() => {
    if (
      scheduleInitialized &&
      consumePreviewSubmit?.(title) &&
      target.mode === "create" &&
      !readOnly
    )
      submitTitle();
  });

  const isAgentDraft = target.mode === "create" && target.agentDraft === true;
  const [exitMeetWithResolve, setExitMeetWithResolve] = useState<
    ((discard: boolean) => void) | null
  >(null);
  const isMeetWithDraft =
    target.mode === "create" &&
    !target.agentDraft &&
    Boolean(target.initialAttendees?.length);
  const showDraftCreateActions = showCreateActions;
  const showCreatedDraftActions =
    target.mode === "edit" &&
    (target.event.id === createdDraftEventId || createdEventCommitted);
  const previousMeetWithAttendeesRef = useRef<{
    target: EditTarget;
    attendees: CalendarEventAttendeeInput[];
  } | null>(null);
  useEffect(() => {
    if (!isMeetWithDraft) {
      previousMeetWithAttendeesRef.current = null;
      return;
    }
    const previous = previousMeetWithAttendeesRef.current;
    previousMeetWithAttendeesRef.current = { target, attendees };
    if (!previous || previous.target !== target) return;
    if (
      previous.attendees.length === attendees.length &&
      previous.attendees.every(
        (item, index) =>
          item.email.trim().toLowerCase() ===
          attendees[index]?.email.trim().toLowerCase(),
      )
    ) {
      return;
    }
    const prevAuto = meetWithAutoTitle(previous.attendees, calendars, t);
    const nextAuto = meetWithAutoTitle(attendees, calendars, t);
    setTitle((current) =>
      current === "" || current === prevAuto ? nextAuto : current,
    );
  }, [isMeetWithDraft, target, attendees, calendars, t]);
  const meetWithTitleFor = (people: CalendarEventAttendeeInput[]) =>
    meetWithAutoTitle(people, calendars, t);
  beforeCloseRef.current = async (reason) => {
    if (conflictPreviewDraft) {
      suppressAutosave();
      cancelConflictPreviewOption();
      return true;
    }
    if (reason === "switch") {
      if (target.mode === "edit") {
        if (isEditorCommitSaving(commit.stateRef.current)) return true;
        if (autosaveInFlightRef.current) {
          if (isEditorCommitDirty(commit.stateRef.current))
            return submit({ retryIfChanged: true });
          return true;
        }
      } else if (
        isEditorCommitSaving(commit.stateRef.current) ||
        autosaveInFlightRef.current
      ) {
        // A create already committed to an in-flight write is saved; switching to another draft
        // or event must not re-submit it or block on it.
        return true;
      }
    }
    if (isMeetWithDraft) {
      const liveTitle = getPendingTitle(commitState)?.title ?? title;
      const generatedTitles = [
        meetWithTitleFor(target.initialAttendees ?? []),
        meetWithTitleFor(attendees),
      ];
      const untouched =
        (!liveTitle.trim() || generatedTitles.includes(liveTitle)) &&
        !location.trim() &&
        !description.trim() &&
        recurrence.length === 0 &&
        transparency === (target.allDay ? "transparent" : "opaque") &&
        visibility === "default" &&
        remindersUseDefault === !target.allDay &&
        reminders.length === 0 &&
        eventColorId === null &&
        attachments.length === 0 &&
        eventType === "event" &&
        !conferenceManuallySelected.current &&
        calendarId === (target.calendarId ?? getNewEventCalendarId(calendars));
      if (untouched) return true;
      return new Promise<boolean>((resolve) =>
        setExitMeetWithResolve(() => resolve),
      );
    }
    if (isAgentDraft) return true;
    if (reason === "escape") {
      const autosavedCreate =
        target.mode === "edit" && target.event.id === createdDraftEventId;
      if (target.mode === "create") {
        suppressAutosave();
        if (
          isEditorCommitSaving(commit.stateRef.current) ||
          autosaveInFlightRef.current
        ) {
          onCancel();
          return false;
        }
      }
      if (autosavedCreate) {
        onCancel();
        return false;
      }
    }
    if (target.mode === "edit") return submit();
    const liveTitle = getPendingTitle(commitState)?.title ?? title;
    if (commit.stateRef.current.revision > 0 || Boolean(liveTitle.trim())) {
      let saved = false;
      try {
        saved = await submit();
      } catch {
        saved = false;
      }
      if (saved) return true;
      if (commit.stateRef.current.kind === "save-failed") {
        onCancel();
        return true;
      }
      return false;
    }
    return true;
  };
  settleGuestSaveRef.current = (revision) => {
    const current = currentEditorSnapshot();
    if (
      (current.target !== target &&
        !(
          createdFromTarget.current === target && current.target.mode === "edit"
        )) ||
      current.revision !== revision
    )
      return;
    if (openedTextRef.current) openedTextRef.current.title = title.trim();
    commit.dispatch({ type: "SAVE_OK", revision });
    setAttendeesChanged(false);
    setRsvpChanged(false);
    setChangedGoogleFields(new Set());
  };

  const updateStartDate = (nextDate: string) => {
    const previousStart = parseDateKey(startValue.slice(0, 10));
    const previousEnd = parseDateKey(endValue.slice(0, 10));
    const nextStart = parseDateKey(nextDate);
    const dayShift =
      previousStart && nextStart
        ? Math.round(
            (nextStart.getTime() - previousStart.getTime()) / 86_400_000,
          )
        : 0;
    setStartValue(`${nextDate}T${startValue.slice(11, 16) || "09:00"}`);
    const savedSeries =
      target.mode === "edit" &&
      Boolean(target.event.recurringEventId || target.event.recurrence?.length);
    if (!savedSeries && previousStart && dayShift)
      setRecurrence((lines) =>
        moveRecurrenceStartDay(lines, startValue.slice(0, 10), nextDate),
      );
    if (previousEnd && dayShift) {
      setEndValue(
        `${dateKey(addDays(previousEnd, dayShift))}T${endValue.slice(11, 16) || "09:30"}`,
      );
    }
    markEdited();
  };

  const updateEndDate = (nextDate: string) => {
    const nextEnd = `${nextDate}T${endValue.slice(11, 16) || "00:00"}`;
    if (allDay) {
      const start = parseDateKey(startValue.slice(0, 10));
      const end = parseDateKey(endValue.slice(0, 10));
      const next = parseDateKey(nextDate);
      if (start && end && next && next < start) {
        const spanDays = Math.round(
          (end.getTime() - start.getTime()) / 86_400_000,
        );
        setStartValue(`${dateKey(addDays(next, -spanDays))}T00:00`);
      }
    } else {
      const previousStart = dateFromInputInZone(startValue, activeTimeZone);
      const previousEnd = dateFromInputInZone(endValue, activeTimeZone);
      const nextEndDate = dateFromInputInZone(nextEnd, activeTimeZone);
      if (
        previousStart &&
        previousEnd &&
        nextEndDate &&
        nextEndDate < previousStart
      ) {
        setStartValue(
          dateTimeInputInZone(
            new Date(
              nextEndDate.getTime() -
                (previousEnd.getTime() - previousStart.getTime()),
            ),
            activeTimeZone,
          ),
        );
      }
    }
    setEndValue(nextEnd);
    markEdited();
  };

  const endMenuAnchorRef = useRef<{ start: string; end: string } | null>(null);
  const takeEndMenuAnchor = () => {
    const anchor = endMenuAnchorRef.current;
    endMenuAnchorRef.current = null;
    return anchor;
  };
  const commitStartTime = (
    nextStart: string,
    nextFocus?: EventTarget | null,
  ) => {
    if (
      nextFocus instanceof HTMLInputElement &&
      editorFormRef.current &&
      nextFocus
        .closest(".calendar-event-editor-time-field--end")
        ?.closest("form") === editorFormRef.current
    ) {
      endMenuAnchorRef.current = { start: startValue, end: endValue };
    }
    const previousStart = dateFromInputInZone(startValue, activeTimeZone);
    const previousEnd = dateFromInputInZone(endValue, activeTimeZone);
    const nextStartDate = dateFromInputInZone(nextStart, activeTimeZone);
    if (previousStart && previousEnd && nextStartDate) {
      setEndValue(
        dateTimeInputInZone(
          new Date(
            previousEnd.getTime() +
              nextStartDate.getTime() -
              previousStart.getTime(),
          ),
          activeTimeZone,
        ),
      );
    }
    setStartValue(nextStart);
    setCommittedTimeRevision(markEdited());
  };

  const commitEndTime = (nextEnd: string) => {
    const previousStart = dateFromInputInZone(startValue, activeTimeZone);
    const previousEnd = dateFromInputInZone(endValue, activeTimeZone);
    const nextEndDate = dateFromInputInZone(nextEnd, activeTimeZone);
    if (
      previousStart &&
      previousEnd &&
      nextEndDate &&
      nextEndDate < previousStart
    ) {
      setStartValue(
        dateTimeInputInZone(
          new Date(
            nextEndDate.getTime() -
              (previousEnd.getTime() - previousStart.getTime()),
          ),
          activeTimeZone,
        ),
      );
    }
    setEndValue(nextEnd);
    setCommittedTimeRevision(markEdited());
    if (
      previousStart &&
      nextEndDate &&
      nextEndDate.getTime() === previousStart.getTime()
    ) {
      setFormError(t("calendarStudio.eventDatesRequired"));
    }
  };

  const updateAllDay = (nextAllDay: boolean) => {
    if (nextAllDay === allDay) return;
    setAllDay(nextAllDay);
    if (target.mode === "create" && eventType === "event") {
      setTransparency(nextAllDay ? "transparent" : "opaque");
    }
    if (nextAllDay || selectedCalendar?.defaultReminders) {
      setRemindersUseDefault(!nextAllDay);
      setReminders([]);
      markGoogleFieldChanged("reminders");
    }
    if (nextAllDay) {
      setSavedTimes({
        start: startValue.slice(11),
        end: endValue.slice(11),
        schedule: openedScheduleRef.current?.allDay
          ? (savedTimes?.schedule ?? null)
          : openedScheduleRef.current,
      });
      setStartValue(`${startValue.slice(0, 10)}T00:00`);
      setEndValue(`${endValue.slice(0, 10)}T00:00`);
    } else if (allDay) {
      const startDay = startValue.slice(0, 10);
      const endDay = endValue.slice(0, 10);
      const restored = savedTimes ?? {
        start: "12:00",
        end: startDay === endDay ? "12:30" : "12:00",
      };
      const schedule = savedTimes?.schedule;
      const original =
        schedule && !schedule.allDay
          ? editorScheduleInputs(schedule, activeTimeZone)
          : null;
      // A repeated hour can end at the same wall time without crossing midnight.
      if (
        original &&
        original.start === `${startDay}T${restored.start}` &&
        original.end === `${endDay}T${restored.end}`
      ) {
        setStartValue(original.start);
        setEndValue(original.end);
      } else {
        const inputs = restoreTimedEditorInputs(startDay, endDay, restored);
        setStartValue(inputs.startAt);
        setEndValue(inputs.endAt);
      }
    }
    markEdited();
  };

  const updateTimeZoneBasis = (nextUseEventTimeZone: boolean) => {
    const nextTimeZone = nextUseEventTimeZone ? timeZone : primaryTimeZone;
    if (!allDay && activeTimeZone !== nextTimeZone) {
      setStartValue((value) =>
        convertDateTimeInputZone(value, activeTimeZone, nextTimeZone),
      );
      setEndValue((value) =>
        convertDateTimeInputZone(value, activeTimeZone, nextTimeZone),
      );
    }
    setActiveTimeZone(nextTimeZone);
  };

  const selectTimeZone = (nextZone: string) => {
    if (!isValidTimeZone(nextZone) || nextZone === activeTimeZone) return;
    setTimeZone(nextZone);
    setActiveTimeZone(nextZone);
    markEdited();
  };

  const addSuggestedAttendee = (participant: ParticipantSuggestion) => {
    const email = participant.email.trim().toLowerCase();
    if (attendees.some((attendee) => attendee.email.toLowerCase() === email))
      return;
    setAttendees((current) => [
      ...current,
      editorAttendeeFromSuggestion(participant),
    ]);
    setAttendeesChanged(true);
    setFormError(null);
    markEdited();
  };

  const autoAddPrompt = useAutoAddConferencingPrompt();
  const changeConferenceAction = (
    action: CalendarEventConferenceAction | undefined,
  ) => {
    meetingGeneration.current++;
    setMeetingReadState("idle");
    setMeetingReadRequest(null);
    conferenceManuallySelected.current = true;
    setConferenceAction(action);
    markEdited();
  };

  const changeLocation = (value: string) => {
    setLocation(value);
    markEdited();
  };

  const changeDescription = (value: string) => {
    setDescription(value);
    markEdited();
  };

  const guestsOtherThanSelf = attendees.filter(
    (attendee) => attendee.email !== selfAttendee?.email,
  );
  const editorParticipantEmailUrl =
    target.mode === "edit"
      ? getParticipantEmailUrl({
          ...target.event,
          title: title || target.event.title,
          attendees: attendees.map((attendee) => ({
            ...attendee,
            self: attendee.email === selfAttendee?.email,
          })),
        })
      : null;
  const changeAllParticipants = (
    change: "required" | "optional" | "remove",
  ) => {
    setAttendees((current) =>
      change === "remove"
        ? current.filter((attendee) => attendee.email === selfAttendee?.email)
        : current.map((attendee) =>
            attendee.email === selfAttendee?.email
              ? attendee
              : { ...attendee, optional: change === "optional" },
          ),
    );
    setAttendeesChanged(true);
    markEdited();
  };

  const setMyRsvp = (responseStatus: "accepted" | "declined" | "tentative") => {
    if (
      !selfAttendee ||
      !shouldUpdateRsvp(
        attendees.find((attendee) => attendee.email === selfAttendee.email)
          ?.responseStatus,
        responseStatus,
      )
    )
      return;
    setAttendees((current) =>
      current.map((attendee) =>
        attendee.email === selfAttendee.email
          ? { ...attendee, responseStatus }
          : attendee,
      ),
    );
    setRsvpChanged(true);
    markEdited();
  };

  const isSelfOrganizerRow = (attendee: { email: string }) =>
    Boolean(
      selfAttendee?.organizer &&
      attendee.email === selfAttendee.email &&
      savedAttendees?.find((item) => item.email === attendee.email)?.organizer,
    );
  const currentSelfResponse = selfAttendee
    ? attendees.find((attendee) => attendee.email === selfAttendee.email)
        ?.responseStatus
    : undefined;
  const selfResponseControl = selfAttendee ? (
    house ? (
      <div className="calendar-event-rsvp">
        <InvitationResponse
          value={currentSelfResponse}
          disabled={selectedCalendar?.readOnly === true}
          onRespond={setMyRsvp}
        />
      </div>
    ) : (
      <div
        className="calendar-event-rsvp"
        role="group"
        aria-label={t("calendarStudio.respondToInvitation")}
      >
        <div className="calendar-event-rsvp-options">
          {(
            [
              { label: t("calendarStudio.rsvpYes"), value: "accepted" },
              { label: t("calendarStudio.rsvpNo"), value: "declined" },
              { label: t("calendarStudio.rsvpMaybe"), value: "tentative" },
            ] as const
          ).map((option) => (
            <button
              key={option.value}
              type="button"
              value={option.value}
              aria-pressed={currentSelfResponse === option.value}
              disabled={selectedCalendar?.readOnly === true}
              onClick={() => setMyRsvp(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>
    )
  ) : null;

  const hasCreateCommitIntent =
    Boolean(title.trim()) ||
    Boolean(location.trim()) ||
    Boolean(description.trim()) ||
    attendeesChanged ||
    conferenceManuallySelected.current ||
    changedGoogleFields.has("recurrence") ||
    changedGoogleFields.has("attachments");

  const creatingOrJustCreated =
    target.mode === "create" || target.justCreated === true;
  const referencePhoneSheet =
    creatingOrJustCreated &&
    (showHeaderDone || originalSkin) &&
    typeof window !== "undefined" &&
    isCalendarPhoneWidthViewport();
  const referenceTabletSheet =
    creatingOrJustCreated &&
    isReferenceTabletShell() &&
    window.matchMedia("(min-width: 769px) and (orientation: portrait)").matches;
  const compactDraftSheet = referencePhoneSheet || referenceTabletSheet;
  const compactCreateHeader =
    compactDraftSheet &&
    target.mode === "create" &&
    showDraftCreateActions &&
    !draftApproval &&
    !isAgentDraft &&
    !readOnly;
  const compactDraftReady =
    compactCreateHeader &&
    (hasCreateCommitIntent || isEditorCommitDirty(commitState));
  const draftActionsInMenu =
    showHeader &&
    !isAgentDraft &&
    !readOnly &&
    (target.mode === "create"
      ? compactDraftReady || (referenceRail && showDraftCreateActions)
      : (referenceRail || (compactDraftSheet && showHeaderDone)) &&
        showCreatedDraftActions);

  const lastEditorActivityAtRef = useRef(0);
  const noteEditorActivity = () => {
    lastEditorActivityAtRef.current = Date.now();
  };
  const { suppressAutosave } = useEventEditorAutosave({
    commit,
    enabled:
      !isAgentDraft &&
      !conflictPreviewDraft &&
      !attendeeDraft.trim() &&
      (target.mode === "edit" ||
        (createAutosaveEnabled &&
          !(titleFocused && (originalSkin || deferCreateAutosaveWhileTyping)) &&
          eventType !== "availabilityHold" &&
          hasCreateCommitIntent)),
    readOnly,
    externalSaving: saving,
    delayMs:
      target.mode === "edit" &&
      target.event.id !== createdDraftEventId &&
      commitState.revision === committedTimeRevision
        ? 0
        : DEFAULT_AUTOSAVE_DELAY_MS,
    lastActivityAt: () => lastEditorActivityAtRef.current,
    onAutosave: async (revision) => {
      autosaveInFlightRef.current = true;
      try {
        return await submit({ intent: "autosave", expectedRevision: revision });
      } finally {
        autosaveInFlightRef.current = false;
      }
    },
  });

  const recurrencePresets = getRecurrencePresets(startValue, shownRecurrence);
  const allDayDateRange = allDay;
  const showEndDate =
    !preserveUnspecifiedEnd &&
    (allDayDateRange || startValue.slice(0, 10) !== endValue.slice(0, 10));
  const durationMinutes = useMemo(() => {
    const start =
      allDay && savedTimes
        ? dateFromInputInZone(
            `${startValue.slice(0, 10)}T${savedTimes.start}`,
            activeTimeZone,
          )
        : startInstant;
    const end =
      allDay && savedTimes
        ? dateFromInputInZone(
            `${endValue.slice(0, 10)}T${savedTimes.end}`,
            activeTimeZone,
          )
        : endInstant;
    return Math.max(
      0,
      Math.round(((end?.getTime() ?? 0) - (start?.getTime() ?? 0)) / 60_000),
    );
  }, [
    allDay,
    savedTimes,
    startValue,
    endValue,
    activeTimeZone,
    startInstant,
    endInstant,
  ]);
  // Suggesting another time needs a search range wider than the meeting
  // itself; a range equal to the duration can only ever return the current
  // slot. Start at the edited start and search the next 24 hours.
  const suggestionRangeEnd = startInstant
    ? new Date(startInstant.getTime() + 24 * 60 * 60 * 1000)
    : null;
  const canSuggestForDraft =
    target.mode === "create" &&
    Boolean(target.initialAttendees?.length) &&
    !allDay &&
    !readOnly &&
    attendees.some((attendee) => !attendee.self && !attendee.resource);
  const draftSuggestionRangeStart = canSuggestForDraft
    ? dateFromInputInZone(`${startValue.slice(0, 10)}T00:00`, activeTimeZone)
    : null;
  const draftSuggestionRangeEnd = draftSuggestionRangeStart
    ? new Date(draftSuggestionRangeStart.getTime() + 24 * 60 * 60 * 1000)
    : null;
  const selectSuggestedTime = (suggestion: MeetingTimeSuggestion) => {
    setStartValue(
      dateTimeInputInZone(new Date(suggestion.startAt), activeTimeZone),
    );
    setEndValue(
      dateTimeInputInZone(new Date(suggestion.endAt), activeTimeZone),
    );
    markEdited();
  };
  const durationLabel = formatPanelDuration(durationMinutes);
  const startTimeDisplay = useMemo(
    () =>
      formatEditorTime(
        startValue,
        activeTimeZone,
        hourCycle,
        compactDraftSheet,
      ),
    [startValue, activeTimeZone, hourCycle, compactDraftSheet, t],
  );
  const endTimeDisplay = useMemo(
    () =>
      formatEditorTime(endValue, activeTimeZone, hourCycle, compactDraftSheet),
    [endValue, activeTimeZone, hourCycle, compactDraftSheet, t],
  );
  const latestReminderEvent =
    target.mode === "edit" &&
    latestEvent?.id === target.event.id &&
    !changedGoogleFields.has("reminders")
      ? latestEvent
      : undefined;
  const useDefaultReminders = latestReminderEvent
    ? (latestReminderEvent.remindersUseDefault ?? true)
    : remindersUseDefault;
  const defaultReminderValues = useDefaultReminders
    ? (selectedCalendar?.defaultReminders ?? null)
    : null;
  const eventHasEnded =
    target.mode === "edit" &&
    calendarEventIsPast(target.event, new Date(), activeTimeZone);
  const reminderControl = (
    <EventRemindersField
      reminders={
        defaultReminderValues ??
        (latestReminderEvent
          ? (latestReminderEvent.reminders ?? [])
          : reminders)
      }
      calendarDefaults={selectedCalendar?.defaultReminders ?? null}
      defaultsPending={useDefaultReminders && defaultReminderValues === null}
      allDay={allDay}
      readOnly={readOnly}
      inputRef={reminderInputRef}
      onChange={(next) => {
        setRemindersUseDefault(next.useDefault);
        setReminders(next.reminders);
        markGoogleFieldChanged("reminders");
      }}
    />
  );
  const supportsRecurrence =
    isGoogleCalendar &&
    !isBirthdayEvent &&
    !isAvailabilityHold &&
    (target.mode === "edit" || eventType === "event");
  const canEditRecurrence =
    supportsRecurrence && !readOnly && !preserveUnspecifiedEnd;
  const [scheduleExpanded, setScheduleExpanded] = useState(false);
  const scheduleTargetId = target.mode === "edit" ? target.event.id : null;
  useEffect(() => setScheduleExpanded(false), [scheduleTargetId]);
  useEffect(() => {
    if (recurrenceFocusRequest <= 0 || !canEditRecurrence) return;
    const frame = window.requestAnimationFrame(() => {
      setScheduleExpanded(true);
      setRecurrenceMenuOpen(true);
      recurrenceTriggerRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [recurrenceFocusRequest, canEditRecurrence]);
  const readOnlyScheduleRows =
    allDay ||
    timeZone !== primaryTimeZone ||
    useEventTimeZone ||
    recurrence.length > 0 ||
    (target.mode === "edit" && Boolean(target.event.recurringEventId));
  const referenceCreateSheet =
    referencePhoneSheet || (creatingOrJustCreated && isReferenceTabletShell());
  const canCollapseSchedule =
    !referenceCreateSheet &&
    (isGoogleCalendar || ownsEvent) &&
    !readOnly &&
    !allDay &&
    timeZone === primaryTimeZone &&
    !useEventTimeZone &&
    !timeZoneEditing &&
    !scheduleExpanded &&
    (target.mode !== "edit" || !target.event.recurringEventId) &&
    recurrence.length === 0;
  const scheduleRowVariant =
    !house && canCollapseSchedule ? "compact" : "expanded";
  const compactScheduleRow = scheduleRowVariant === "compact";
  const localSheetRows =
    referenceCreateSheet &&
    !isGoogleCalendar &&
    !readOnly &&
    !isBirthdayEvent &&
    !isAvailabilityHold;
  const timeZoneControl =
    (isGoogleCalendar ||
      localSheetRows ||
      (referenceRail &&
        ownsEvent &&
        !readOnly &&
        !isAvailabilityHold &&
        !isStatusEvent)) &&
    !allDay &&
    !isBirthdayEvent ? (
      !timeZoneEditing ? (
        <ScheduleControl
          className="calendar-event-editor-timezone"
          type="button"
          variant="ghost"
          size="default"
          aria-label={t("calendarStudio.timeZone")}
          disabled={
            (readOnly && timeZone === primaryTimeZone && !useEventTimeZone) ||
            preserveUnspecifiedEnd
          }
          onClick={() => setTimeZoneEditing(true)}
        >
          {(timeZone === primaryTimeZone &&
            (target.mode === "create" ||
              (compactDraftSheet && !useEventTimeZone))) ||
          compactScheduleRow
            ? t("calendarStudio.timeZone")
            : renderEditorTimeZoneLabel(activeTimeZone)}
        </ScheduleControl>
      ) : (
        <div className="calendar-event-editor-timezone-expanded">
          {useEventTimeZone || activeTimeZone !== timeZone ? (
            <ScheduleControl
              className="calendar-event-editor-timezone-swap"
              type="button"
              variant="ghost"
              size="icon-sm"
              title={
                activeTimeZone === timeZone
                  ? t("calendarStudio.switchToPrimaryTimeZone")
                  : readOnly
                    ? t("calendarStudio.switchToEventTimeZone")
                    : t("calendarStudio.switchToEventTimeZoneToEdit")
              }
              aria-label={
                activeTimeZone === timeZone
                  ? t("calendarStudio.switchToPrimaryTimeZone")
                  : t("calendarStudio.switchToEventTimeZone")
              }
              disabled={preserveUnspecifiedEnd}
              onMouseDown={(press) => press.preventDefault()}
              onClick={() => updateTimeZoneBasis(activeTimeZone !== timeZone)}
            >
              <IconArrowsExchange
                size={14}
                stroke={1.5}
                aria-hidden="true"
                style={{
                  transform: `rotateY(${activeTimeZone === timeZone ? 180 : 0}deg)`,
                }}
              />
            </ScheduleControl>
          ) : null}
          <CalendarTimeZoneCombobox
            autoFocus
            value={activeTimeZone}
            ariaLabel={t("calendarStudio.timeZone")}
            placeholder={t("calendarStudio.timeZone")}
            removeLabel={t("calendarStudio.removeRecentTimeZone")}
            removeAction={
              house ? t("calendarStudio.removeRecentTimeZoneAction") : undefined
            }
            disabled={preserveUnspecifiedEnd}
            readOnly={readOnly || activeTimeZone !== timeZone}
            onSelect={selectTimeZone}
            onDismiss={() => setTimeZoneEditing(false)}
          />
        </div>
      )
    ) : null;
  const resetTimeZoneControl = (
    <ScheduleControl
      className="calendar-event-editor-timezone-reset"
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label={t("calendarStudio.useLocalTimeZone")}
      title={t("calendarStudio.useLocalTimeZone")}
      disabled={
        !useEventTimeZone ||
        readOnly ||
        preserveUnspecifiedEnd ||
        timeZoneEditing
      }
      onClick={() => updateTimeZoneBasis(false)}
    >
      <IconArrowBackUp size={14} stroke={1.5} aria-hidden="true" />
    </ScheduleControl>
  );
  const presetRows = supportsRecurrence
    ? recurrencePresets.map((preset, index) => (
        <RepeatPreset
          key={index}
          value={String(index)}
          checked={preset === shownRecurrence}
          disabled={shownRecurrence.some((line) => /^RRULE;[^:]+:/i.test(line))}
          onSelect={() => {
            if (preset === shownRecurrence) return;
            setRecurrence([
              ...preset,
              ...shownRecurrence.filter((line) => !isRecurrenceRule(line)),
            ]);
            markGoogleFieldChanged("recurrence");
          }}
        >
          <RecurrenceText recurrence={preset} start={startValue} />
        </RepeatPreset>
      ))
    : null;
  const localRecurrenceControl = localSheetRows ? (
    <EditorMenu
      trigger={
        <ScheduleControl
          className="calendar-event-editor-property-button"
          ref={recurrenceTriggerRef}
          type="button"
          variant="ghost"
          aria-label={t("calendarStudio.recurrence")}
        >
          <span>{t("calendarStudio.recurrence")}</span>
          <IconChevronDown
            className="calendar-event-editor-field-chevron"
            size={14}
            aria-hidden="true"
          />
        </ScheduleControl>
      }
      anchorRef={recurrenceTriggerRef}
      width={240}
    >
      <RepeatAction>{t("calendarStudio.doesNotRepeat")}</RepeatAction>
    </EditorMenu>
  ) : null;
  const recurrenceControl = supportsRecurrence ? (
    <EditorMenu
      open={recurrenceMenuOpen}
      onOpenChange={(open) => {
        if (open && !canEditRecurrence) return;
        if (open) setScheduleExpanded(true);
        setRecurrenceMenuOpen(open);
      }}
      trigger={
        <ScheduleControl
          className="calendar-event-editor-property-button"
          ref={recurrenceTriggerRef}
          type="button"
          variant="ghost"
          disabled={!canEditRecurrence}
          data-has-rule={shownRecurrence.length ? "true" : undefined}
          aria-label={
            shownRecurrence.length
              ? `${t("calendarStudio.recurrence")}: ${formatRecurrenceLabel(shownRecurrence, undefined, true)}`
              : t("calendarStudio.recurrence")
          }
        >
          <span>
            {shownRecurrence.length ? (
              <RecurrenceText
                recurrence={shownRecurrence}
                start={startValue}
                timeZone={activeTimeZone}
              />
            ) : seriesRuleLoading ? (
              <Skeleton className="h-3.5 w-24" aria-hidden="true" />
            ) : (
              t("calendarStudio.recurrence")
            )}
          </span>
          <IconChevronDown
            className="calendar-event-editor-field-chevron"
            size={14}
            aria-hidden="true"
          />
        </ScheduleControl>
      }
      anchorRef={recurrenceTriggerRef}
      width={240}
      onCloseAutoFocus={(event) => {
        // Radix restores focus after the Design dialog has already focused its first field.
        if (
          recurrenceTriggerRef.current?.ownerDocument.activeElement?.closest(
            ".calendar-custom-recurrence[data-an-house-app]",
          )
        )
          event.preventDefault();
      }}
    >
      {shownRecurrence.length ? (
        <>
          <RepeatAction
            leading={<IconRepeatOff size={14} aria-hidden="true" />}
            onSelect={() => {
              setRecurrence([]);
              markGoogleFieldChanged("recurrence");
            }}
          >
            {t("calendarStudio.doesNotRepeat")}
          </RepeatAction>
          <EditorMenuSeparator />
        </>
      ) : null}
      {house ? (
        <MenuRadioGroup
          value={String(recurrencePresets.indexOf(shownRecurrence))}
        >
          {presetRows}
        </MenuRadioGroup>
      ) : (
        presetRows
      )}
      <EditorMenuSeparator />
      <RepeatAction
        disabled={!canEditCustomRecurrence(shownRecurrence, startValue)}
        onSelect={() => setCustomRecurrenceOpen(true)}
      >
        {t("calendarStudio.custom")}
      </RepeatAction>
    </EditorMenu>
  ) : (
    localRecurrenceControl
  );
  const roomSuggestions: ParticipantSuggestion[] = calendars
    .filter((calendar) =>
      /@resource\.calendar\.google\.com$/i.test(calendar.id),
    )
    .map((calendar) => ({
      email: calendar.id,
      displayName: calendar.name,
      resource: true,
    }));
  const eventTypeOptions: { value: EventEditorType; label: string }[] = [
    { value: "event", label: t("calendarStudio.event") },
    { value: "focusTime", label: t("calendarStudio.focusTime") },
    { value: "outOfOffice", label: t("calendarStudio.outOfOffice") },
    { value: "birthday", label: t("calendarStudio.birthday") },
    {
      value: "availabilityHold",
      label: t("calendarStudio.availabilityHold"),
    },
  ];

  // A from-Gmail event keeps its source type even though the editor state is
  // "event"; every other reason follows the type the user picked.
  const disabledCalendarReason = (calendar: CalendarSource): string | null => {
    const reason = eventTypeCalendarDisabledReason(
      target.mode === "edit" && target.event.eventType === "fromGmail"
        ? "fromGmail"
        : eventType === "availabilityHold"
          ? "event"
          : eventType,
      calendar,
    );
    return reason
      ? t(`calendarStudio.disabledCalendarTooltip.${reason}`)
      : null;
  };

  return (
    <TooltipProvider delayDuration={0}>
      <div
        ref={editorRootRef}
        className="calendar-event-editor"
        data-event-editor
        data-calendar-event-editor
        {...{ [EVENT_EDITOR_SURFACE_ATTRIBUTE]: "" }}
        data-mode={target.mode}
        data-reference-rail={referenceRail ? "true" : undefined}
        data-reference-create-sheet={referenceCreateSheet ? "true" : undefined}
        data-all-day={allDay}
        data-zone-shortcut-target={
          !useEventTimeZone && timeZone !== primaryTimeZone ? "switch" : "input"
        }
        data-visibility={visibility}
        onPointerDownCapture={noteEditorActivity}
        onInputCapture={noteEditorActivity}
        onKeyDown={(keyEvent) => {
          noteEditorActivity();
          if (
            !hasJoinLink ||
            keyEvent.repeat ||
            keyEvent.altKey ||
            keyEvent.shiftKey ||
            keyEvent.key.toLowerCase() !== "j" ||
            !calendarPlatformModifierHeld(keyEvent) ||
            (keyEvent.target as Element).closest(
              "input, textarea, select, [contenteditable='true']",
            )
          )
            return;
          keyEvent.preventDefault();
          joinMeeting();
        }}
      >
        <AlertDialog
          open={exitMeetWithResolve !== null}
          onOpenChange={(open) => {
            if (open) return;
            exitMeetWithResolve?.(false);
            setExitMeetWithResolve(null);
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {t("calendarStudio.exitMeetWithTitle")}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {t("calendarStudio.exitMeetWithDescription")}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>
                {t("calendarStudio.continueEditing")}
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  exitMeetWithResolve?.(true);
                  setExitMeetWithResolve(null);
                }}
              >
                {t("calendarStudio.exitMeetWithDiscard")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        {customRecurrenceOpen && (
          <CustomRecurrenceDialog
            returnFocus={recurrenceTriggerRef}
            lines={shownRecurrence}
            start={startValue}
            timeZone={activeTimeZone}
            weekStartsOn={weekStartsOn}
            onClose={() => setCustomRecurrenceOpen(false)}
            onSave={(lines) => {
              setRecurrence(lines);
              markGoogleFieldChanged("recurrence");
              setCustomRecurrenceOpen(false);
            }}
          />
        )}
        {showHeader ? (
          <div className="calendar-event-editor-header">
            <div className="calendar-right-tabs calendar-event-editor-kind-tabs">
              {target.mode === "edit" && !ownsEvent ? (
                <div className="calendar-event-editor-kind">
                  {eventTypeOptions.find((option) => option.value === eventType)
                    ?.label ?? t("calendarStudio.event")}
                </div>
              ) : (
                <EventTypeMenu
                  value={eventType}
                  labels={
                    Object.fromEntries(
                      eventTypeOptions.map((option) => [
                        option.value,
                        option.label,
                      ]),
                    ) as Record<EventEditorType, string>
                  }
                  canChange={target.mode === "create" && !draftApproval}
                  onSelect={selectEventType}
                />
              )}
            </div>
            {target.mode === "create" &&
            !draftApproval &&
            !draftActionsInMenu &&
            !compactCreateHeader &&
            (showDraftCreateActions || isAgentDraft) ? (
              <div className="calendar-event-editor-header-commit">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isSaving}
                  onClick={onCancel}
                >
                  {t("calendarStudio.cancel")}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={isSaving || readOnly}
                  onClick={() => void submit()}
                >
                  {isSaving
                    ? t("calendarStudio.saving")
                    : t("calendarStudio.create")}
                </Button>
              </div>
            ) : null}
            {target.mode === "edit" && !ownsEvent && !showHeaderClose ? null : (
              <EventEditorHeaderActions
                event={target.mode === "edit" ? target.event : null}
                canModify={!readOnly}
                saving={isSaving}
                showClose={showHeaderClose || compactCreateHeader}
                showDone={showHeaderDone || compactDraftReady}
                doneLabel={
                  compactDraftReady && referencePhoneSheet
                    ? t("calendarStudio.create")
                    : undefined
                }
                autoFocusDone={!referenceTabletSheet && !compactCreateHeader}
                draftCommit={
                  draftActionsInMenu
                    ? {
                        create: target.mode === "create",
                        submit: compactDraftReady
                          ? () =>
                              submitTitle(
                                referenceTabletSheet
                                  ? onSubmitFromTitle
                                  : onSubmit,
                              )
                          : () => editorFormRef.current?.requestSubmit(),
                        cancel: onCancel,
                      }
                    : undefined
                }
                {...(eventActions === undefined
                  ? {}
                  : { actions: eventActions })}
                onGoToEvent={onGoToEvent}
                timeZone={primaryTimeZone}
                weekStartsOn={weekStartsOn}
                hiddenWeekdays={hiddenWeekdays}
                onDelete={onDelete}
                onClose={() =>
                  void (async () => {
                    if (!(await beforeCloseRef.current())) return;
                    onCancel();
                  })()
                }
              />
            )}
          </div>
        ) : null}
        <form
          ref={editorFormRef}
          className="calendar-event-editor-form"
          onSubmit={(eventSubmit) => {
            if (draftApproval) {
              eventSubmit.preventDefault();
              return;
            }
            const submitExplicit =
              document.activeElement === titleInputRef.current
                ? onSubmitFromTitle
                : onSubmit;
            confirmDraft();
            void submit({ eventSubmit, submitExplicit }).then((saved) => {
              if (saved && currentTargetRef.current === target) confirmDraft();
            });
          }}
          onKeyDownCapture={(keyEvent) => {
            if (
              keyEvent.key === "Enter" &&
              !keyEvent.repeat &&
              !readOnly &&
              keyEvent.target === keyEvent.currentTarget
            ) {
              keyEvent.preventDefault();
              keyEvent.currentTarget.requestSubmit();
              return;
            }
            if (
              keyEvent.key === "Enter" &&
              !keyEvent.repeat &&
              !readOnly &&
              !keyEvent.nativeEvent.isComposing &&
              keyEvent.nativeEvent.keyCode !== 229 &&
              (keyEvent.target as Element).matches(
                ".calendar-event-editor-times input, .calendar-event-editor-date-range input",
              )
            )
              confirmDraft();
          }}
        >
          <div className="calendar-event-editor-title-wrap">
            <EditorTitleField
              allowEmoji={house && target.mode === "edit" && !readOnly}
              showWrappedTitle={originalSkin}
              key={meetingScope}
              ref={attachTitleInput}
              className="calendar-event-editor-title"
              aria-label={t("calendarStudio.title")}
              value={title}
              maxLength={EVENT_TITLE_MAX_LENGTH}
              placeholder={
                target.mode === "create" && onOpenTitleAgent
                  ? t("calendarStudio.createTitlePlaceholder")
                  : target.mode === "create" && !referenceCreateSheet
                    ? t("calendarStudio.requiredTitlePlaceholder")
                    : t("calendarStudio.titlePlaceholder")
              }
              onValueChange={(next) => {
                draftTitleReporterRef.current?.(next);
                startTransition(() => {
                  setTitle(next);
                  const previousRevision = commit.stateRef.current.revision;
                  const nextRevision = markEdited();
                  const prevPending = pendingTitleRef.current;
                  const baseRevision =
                    prevPending &&
                    prevPending.target === target &&
                    prevPending.revision === previousRevision
                      ? prevPending.baseRevision
                      : previousRevision;
                  pendingTitleRef.current = {
                    target,
                    title: next,
                    baseRevision,
                    revision: nextRevision,
                  };
                  inferEventTypeFromDraftTitle(next);
                });
              }}
              onFocus={() => setTitleFocused(true)}
              onBlur={() => setTitleFocused(false)}
              onKeyDown={(keyEvent) => {
                if (
                  keyEvent.key === " " &&
                  !keyEvent.nativeEvent.isComposing &&
                  !keyEvent.altKey &&
                  !keyEvent.ctrlKey &&
                  !keyEvent.metaKey &&
                  !keyEvent.shiftKey &&
                  target.mode === "create" &&
                  !keyEvent.currentTarget.value.trim() &&
                  !isSaving &&
                  onOpenTitleAgent
                ) {
                  keyEvent.preventDefault();
                  keyEvent.stopPropagation();
                  onOpenTitleAgent();
                  return;
                }
                if (
                  keyEvent.key === "Enter" &&
                  !keyEvent.shiftKey &&
                  !keyEvent.nativeEvent.isComposing &&
                  keyEvent.nativeEvent.keyCode !== 229
                ) {
                  keyEvent.preventDefault();
                  if (keyEvent.repeat || readOnly) return;
                  submitTitle();
                  return;
                }
                if (keyEvent.key !== "Escape") return;
                if (target.mode === "create") {
                  suppressAutosave();
                  keyEvent.preventDefault();
                  keyEvent.stopPropagation();
                }
                keyEvent.currentTarget.blur();
              }}
              readOnly={readOnly}
            />
          </div>
          {!allDay ? (
            <div className="calendar-event-editor-times">
              <CalendarTimeCombobox
                className="calendar-event-editor-time-field--start"
                fitText={house}
                icon={
                  originalSkin && mobilePopover ? (
                    <IconClockHour9 size={15} aria-hidden="true" />
                  ) : undefined
                }
                value={startValue}
                idleText={startTimeDisplay}
                hourCycle={hourCycle}
                ariaLabel={t("calendarStudio.starts")}
                placeholder={t("calendarStudio.startTimePlaceholder")}
                disabled={allDay || preserveUnspecifiedEnd}
                readOnly={readOnly}
                onCommit={commitStartTime}
              />
              {!preserveUnspecifiedEnd ? (
                <CalendarTimeCombobox
                  className="calendar-event-editor-time-field--end"
                  fitText={house}
                  icon={<IconArrowRight size={15} aria-hidden="true" />}
                  value={endValue}
                  relativeTo={startValue}
                  idleText={endTimeDisplay}
                  detail={durationLabel}
                  detailAfterText={endTimeDisplay}
                  takeEndMenuAnchor={takeEndMenuAnchor}
                  hourCycle={hourCycle}
                  ariaLabel={t("calendarStudio.ends")}
                  placeholder={t("calendarStudio.endTimePlaceholder")}
                  disabled={allDay}
                  readOnly={readOnly}
                  onCommit={commitEndTime}
                />
              ) : null}
            </div>
          ) : null}
          <div
            className="calendar-event-editor-date-range"
            data-all-day={allDayDateRange ? "true" : undefined}
          >
            <CalendarDateField
              value={startValue.slice(0, 10)}
              /*
               * The composer shows Start, End and then ONE date field labeled "Day"; a second date
               * field appears only when the range spans days. The multi-day start field keeps the
               * "Starts" label, and the single-date field must not use it, or its accessible name
               * reads "Starts, Thu Nov 5 26" instead of "Day".
               */
              ariaLabel={
                showEndDate
                  ? t("calendarStudio.starts")
                  : t("calendarStudio.day")
              }
              weekStartsOn={weekStartsOn}
              includeYear={target.mode === "create"}
              leadingIcon={allDay || house}
              disabled={readOnly || preserveUnspecifiedEnd}
              retainFocusOnCommit={retainDateFocus}
              onSelectDate={updateStartDate}
            />
            {house && showEndDate && (
              <IconArrowRight size={16} aria-hidden="true" />
            )}
            {showEndDate ? (
              <CalendarDateField
                value={endValue.slice(0, 10)}
                ariaLabel={t("calendarStudio.ends")}
                weekStartsOn={weekStartsOn}
                includeYear={target.mode === "create"}
                disabled={readOnly || preserveUnspecifiedEnd}
                retainFocusOnCommit={retainDateFocus}
                onSelectDate={updateEndDate}
              />
            ) : null}
          </div>
          <div
            className="calendar-event-editor-schedule-options"
            data-compact={compactScheduleRow ? "true" : undefined}
          >
            {compactScheduleRow ? (
              <div
                className="calendar-event-editor-schedule-compact"
                role="group"
                aria-label={t("calendarStudio.showScheduleOptions")}
              >
                <button
                  id="calendar-event-all-day"
                  type="button"
                  role="switch"
                  aria-checked={allDay}
                  aria-label={t("calendarStudio.allDay")}
                  data-state={allDay ? "checked" : "unchecked"}
                  disabled={
                    readOnly ||
                    preserveUnspecifiedEnd ||
                    isBirthdayEvent ||
                    isAvailabilityHold ||
                    isStatusEvent
                  }
                  onClick={() => updateAllDay(!allDay)}
                >
                  {t("calendarStudio.allDay")}
                </button>
                {timeZoneControl}
                {recurrenceControl ??
                  (referenceRail &&
                  !isGoogleCalendar &&
                  eventType === "event" ? (
                    <ButtonBase type="button" variant="ghost" disabled>
                      {t("calendarStudio.recurrence")}
                    </ButtonBase>
                  ) : null)}
              </div>
            ) : (
              <>
                {readOnly || !ownsEvent ? null : (
                  <div className="calendar-event-editor-all-day-row">
                    {house && <IconSun size={16} aria-hidden="true" />}
                    <Switch
                      id="calendar-event-all-day"
                      size="sm"
                      checked={allDay}
                      onCheckedChange={updateAllDay}
                      disabled={
                        readOnly ||
                        preserveUnspecifiedEnd ||
                        isBirthdayEvent ||
                        isAvailabilityHold ||
                        isStatusEvent
                      }
                      aria-label={t("calendarStudio.allDay")}
                    />
                    <label htmlFor="calendar-event-all-day">
                      {target.mode === "create"
                        ? t("calendarStudio.createAllDay")
                        : t("calendarStudio.allDay")}
                    </label>
                  </div>
                )}
                {timeZoneControl && (!readOnly || readOnlyScheduleRows) ? (
                  <div className="calendar-event-editor-timezone-row">
                    <IconWorld size={16} aria-hidden="true" />
                    {timeZoneControl}
                    {useEventTimeZone ? resetTimeZoneControl : null}
                  </div>
                ) : null}
                {recurrenceControl &&
                (!readOnly ||
                  recurrence.length > 0 ||
                  (target.mode === "edit" && target.event.recurringEventId)) ? (
                  <div className="calendar-event-editor-recurrence-row">
                    <IconRefresh size={16} stroke={1.4} aria-hidden="true" />
                    {recurrenceControl}
                    {target.mode === "edit" &&
                    target.event.recurringEventId &&
                    onSelectSeriesEvent ? (
                      <CalendarSeriesArrows
                        event={target.event}
                        previousLabel={t("calendarStudio.goToPreviousInSeries")}
                        nextLabel={t("calendarStudio.goToNextInSeries")}
                        failedLabel={t("calendarStudio.seriesLookupFailed")}
                        onSelectEvent={onSelectSeriesEvent}
                      />
                    ) : null}
                  </div>
                ) : null}
              </>
            )}
            {isGoogleCalendar &&
            isStatusEvent &&
            !readOnly &&
            target.mode === "create" ? (
              <div
                className="calendar-event-editor-auto-decline-row"
                data-auto-decline-row="true"
              >
                {house && <IconCalendarX size={16} aria-hidden="true" />}
                <Switch
                  id="autoDeclineSwitch"
                  size="sm"
                  checked={autoDeclineMeetings}
                  onCheckedChange={setAutoDeclineMeetings}
                  aria-label={t("calendarStudio.autoDeclineMeetings")}
                />
                <label htmlFor="autoDeclineSwitch">
                  {t("calendarStudio.autoDeclineMeetings")}
                </label>
              </div>
            ) : null}
          </div>
          {meetingAvailability ? (
            <section
              className="calendar-event-editor-meeting-availability"
              aria-live="polite"
            >
              <strong>{t("calendarStudio.meetingAvailability")}</strong>
              {meetingAvailability.state === "loading" ? (
                t("calendarStudio.checkingMeetingAvailability")
              ) : meetingAvailability.state === "error" ? (
                t("calendarStudio.meetingAvailabilityUnavailable")
              ) : (
                <>
                  {[
                    {
                      email: t("calendarStudio.selectedCalendarAvailability"),
                      status: meetingAvailability.calendar,
                    },
                    ...meetingAvailability.participants,
                  ].map((item) => (
                    <div key={item.email}>
                      <span>{item.email}</span>
                      <span>
                        {t(
                          item.status === "unknown"
                            ? "calendarStudio.meetingAvailabilityUnknown"
                            : `calendarStudio.${item.status}`,
                        )}
                      </span>
                    </div>
                  ))}
                </>
              )}
            </section>
          ) : null}
          {canSuggestForDraft ? (
            <MeetingTimeSuggestions
              auto
              calendarId={calendarId}
              participants={suggestionParticipants}
              from={draftSuggestionRangeStart?.toISOString() ?? ""}
              to={draftSuggestionRangeEnd?.toISOString() ?? ""}
              durationMinutes={durationMinutes}
              timeZone={activeTimeZone}
              hourCycle={hourCycle}
              preferredWorkingHours={workingHours}
              workingHoursTimeZone={defaultTimeZoneId}
              onSelect={selectSuggestedTime}
              onHoverSuggestion={onHoverSuggestion}
              onShowUpcoming={onShowUpcomingSuggestions}
            />
          ) : null}
          {target.mode === "edit" && conflictPreviewAnalysis ? (
            <CalendarConflictPreview
              analysis={conflictPreviewAnalysis}
              timeZone={activeTimeZone}
              hourCycle={hourCycle}
              activeOptionId={conflictPreviewDraft?.optionId ?? null}
              canUndo={conflictPreviewDraft !== null}
              isSaving={isSaving}
              onPreviewOption={applyConflictPreviewOption}
              onUndo={undoConflictPreviewOption}
              onCancelPreview={cancelConflictPreviewOption}
              onSavePreview={() => {
                setConflictPreviewDraft(null);
                onConflictPreviewActiveOptionChange?.(null);
                void submit();
              }}
            />
          ) : null}
          {isGoogleCalendar || (!isBirthdayEvent && !isAvailabilityHold) ? (
            <div
              className={`calendar-event-editor-google-fields${showFindNewTime ? " calendar-event-editor-google-fields--with-find-time" : ""}`}
            >
              {canFindNewTime && showFindNewTime ? (
                <MeetingTimeSuggestions
                  calendarId={target.event.calendarId}
                  participants={suggestionParticipants}
                  from={startInstant?.toISOString() ?? ""}
                  to={suggestionRangeEnd?.toISOString() ?? ""}
                  durationMinutes={durationMinutes}
                  timeZone={activeTimeZone}
                  hourCycle={hourCycle}
                  preferredWorkingHours={workingHours}
                  workingHoursTimeZone={defaultTimeZoneId}
                  onSelect={(suggestion) => {
                    const nextStart = dateTimeInputInZone(
                      new Date(suggestion.startAt),
                      activeTimeZone,
                    );
                    const nextEnd = dateTimeInputInZone(
                      new Date(suggestion.endAt),
                      activeTimeZone,
                    );
                    setStartValue(nextStart);
                    setEndValue(nextEnd);
                    markEdited();
                  }}
                />
              ) : null}
              {!isBirthdayEvent && !isAvailabilityHold ? (
                <section
                  className={`calendar-event-editor-guests${compactGuestEntry ? " calendar-event-editor-guests--compact" : ""}`}
                  data-mode={target.mode}
                >
                  {target.mode === "edit" && participantCounts.count > 2 ? (
                    <div className="calendar-event-editor-participant-header">
                      <IconUsers size={15} aria-hidden="true" />
                      <span>
                        <span>
                          {t("calendarStudio.participantsCount", {
                            count: participantCounts.count,
                          })}
                        </span>
                        {participantSummary ? (
                          <small>{participantSummary}</small>
                        ) : null}
                      </span>
                      {editorParticipantEmailUrl ? (
                        <a
                          className="calendar-event-guest-email"
                          href={editorParticipantEmailUrl}
                          aria-label={t(
                            "calendarStudio.commandLabels.emailParticipants",
                            { count: participantCounts.count },
                          )}
                          title={t(
                            "calendarStudio.commandLabels.emailParticipants",
                            { count: participantCounts.count },
                          )}
                        >
                          <IconMail size={16} aria-hidden="true" />
                        </a>
                      ) : null}
                      <ParticipantOptionsMenu
                        emails={attendees.map((attendee) => attendee.email)}
                        canEdit={!readOnly}
                        hasOptional={guestsOtherThanSelf.some(
                          (attendee) => attendee.optional,
                        )}
                        hasRequired={guestsOtherThanSelf.some(
                          (attendee) => !attendee.optional,
                        )}
                        onChange={changeAllParticipants}
                      />
                    </div>
                  ) : null}
                  {attendees.length > 0 ? (
                    <div className="calendar-event-editor-guest-list">
                      {visibleParticipants.map((attendee, index) => {
                        const sourceAttendee = savedAttendees?.find(
                          (item) => item.email === attendee.email,
                        );
                        const attendeeName =
                          sourceAttendee?.displayName ??
                          attendee.displayName ??
                          attendee.email;
                        const responseStatus =
                          attendee.responseStatus ??
                          sourceAttendee?.responseStatus;
                        return (
                          <Fragment key={attendee.email}>
                            {index === participantLimit
                              ? expandParticipants
                              : null}
                            <div className="calendar-event-editor-guest">
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <CalendarParticipantAvatar
                                    key={`${attendee.email}:${sourceAttendee?.participantPhoto?.url ?? ""}`}
                                    className="calendar-event-editor-guest-avatar"
                                    name={attendeeName}
                                    label={
                                      responseStatus
                                        ? t(
                                            "calendarStudio.participantRsvpTooltip",
                                            {
                                              name: attendeeName,
                                              status: t(
                                                RSVP_STATUS_KEYS[
                                                  responseStatus
                                                ],
                                              ),
                                            },
                                          )
                                        : attendeeName
                                    }
                                    photo={
                                      sourceAttendee?.resource
                                        ? undefined
                                        : sourceAttendee?.participantPhoto
                                    }
                                    tabIndex={responseStatus ? 0 : undefined}
                                  >
                                    {responseStatus &&
                                    responseStatus !== "needsAction" &&
                                    !sourceAttendee?.resource ? (
                                      <span
                                        className="calendar-event-guest-badge"
                                        data-response={responseStatus}
                                      >
                                        {responseStatus === "accepted" ? (
                                          <IconCheck size={8} stroke={3} />
                                        ) : responseStatus === "declined" ? (
                                          <IconX size={8} stroke={3} />
                                        ) : (
                                          "?"
                                        )}
                                      </span>
                                    ) : null}
                                  </CalendarParticipantAvatar>
                                </TooltipTrigger>
                                {responseStatus ? (
                                  <TooltipContent side="top">
                                    {t(
                                      "calendarStudio.participantRsvpTooltip",
                                      {
                                        name: attendeeName,
                                        status: t(
                                          RSVP_STATUS_KEYS[responseStatus],
                                        ),
                                      },
                                    )}
                                  </TooltipContent>
                                ) : null}
                              </Tooltip>
                              {(() => {
                                const details = (
                                  <>
                                    <span className="calendar-event-editor-guest-name">
                                      {attendeeName}
                                    </span>
                                    {sourceAttendee?.organizer ? (
                                      <div className="calendar-event-editor-guest-role">
                                        {t("calendarStudio.organizer")}
                                      </div>
                                    ) : null}
                                    {attendee.optional ? (
                                      <small>
                                        {t("calendarStudio.optional")}
                                      </small>
                                    ) : null}
                                  </>
                                );
                                return isSelfOrganizerRow(attendee) ? (
                                  <button
                                    type="button"
                                    className="calendar-event-editor-guest-details calendar-event-editor-guest-toggle"
                                    aria-expanded={selfResponseExpanded}
                                    onClick={() =>
                                      setSelfResponseExpanded(
                                        (current) => !current,
                                      )
                                    }
                                  >
                                    {details}
                                  </button>
                                ) : (
                                  <span className="calendar-event-editor-guest-details">
                                    {details}
                                  </span>
                                );
                              })()}
                              {!readOnly &&
                              attendee.email !== selfAttendee?.email &&
                              !attendees.find(
                                (item) => item.email === attendee.email,
                              )?.resource &&
                              !sourceAttendee?.resource ? (
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button
                                      className="calendar-icon-button calendar-event-editor-guest-menu"
                                      type="button"
                                      variant="ghost"
                                      size="icon-sm"
                                      aria-label={`${t("calendarStudio.moreParticipantActions")} ${attendee.email}`}
                                    >
                                      <IconDots size={13} />
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end">
                                    <DropdownMenuItem asChild>
                                      <a href={`mailto:${attendee.email}`}>
                                        <IconMail size={14} />
                                        {t("calendarStudio.participantEmail")}
                                      </a>
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      onSelect={() => {
                                        setAttendees((current) =>
                                          current.map((item) =>
                                            item.email === attendee.email
                                              ? {
                                                  ...item,
                                                  optional: !item.optional,
                                                }
                                              : item,
                                          ),
                                        );
                                        setAttendeesChanged(true);
                                        markEdited();
                                      }}
                                    >
                                      {attendee.optional
                                        ? t("calendarStudio.markRequired")
                                        : t("calendarStudio.markOptional")}
                                    </DropdownMenuItem>
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              ) : null}
                              {!readOnly &&
                              attendee.email !== selfAttendee?.email &&
                              !sourceAttendee?.organizer ? (
                                <Button
                                  className="calendar-icon-button"
                                  type="button"
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={`${t("calendarStudio.removeGuest")} ${attendee.email}`}
                                  onClick={() => {
                                    setAttendees((current) =>
                                      current.filter(
                                        (item) => item.email !== attendee.email,
                                      ),
                                    );
                                    setAttendeesChanged(true);
                                    markEdited();
                                  }}
                                >
                                  <IconX size={13} />
                                </Button>
                              ) : null}
                            </div>
                            {selfAttendee &&
                            attendee.email === selfAttendee.email &&
                            (!isSelfOrganizerRow(attendee) ||
                              selfResponseExpanded)
                              ? selfResponseControl
                              : null}
                          </Fragment>
                        );
                      })}
                      {visibleParticipants.length <= participantLimit
                        ? expandParticipants
                        : null}
                    </div>
                  ) : null}
                  {target.mode === "edit" && target.event.createdBy ? (
                    <div className="calendar-event-editor-created-by">
                      <IconUser size={18} aria-hidden="true" />
                      <span>
                        {t(/* i18n-key-ignore */ "calendarStudio.createdBy")}{" "}
                        <span className="calendar-event-editor-created-by-name">
                          {target.event.createdBy}
                        </span>
                      </span>
                    </div>
                  ) : null}
                  {!readOnly ? (
                    <div
                      className={`calendar-event-editor-guest-add${compactGuestEntry ? " calendar-event-editor-guest-add--compact" : ""}`}
                    >
                      {compactGuestEntry ? (
                        <svg
                          className="calendar-event-editor-leading-icon"
                          width={15}
                          height={15}
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={1.5}
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <circle cx="12" cy="6.5" r="4.4" />
                          <path d="M4 21.5a1.5 1.5 0 0 1-1.4-2c1.1-3.2 4.8-5.3 9.4-5.3s8.3 2.1 9.4 5.3a1.5 1.5 0 0 1-1.4 2Z" />
                        </svg>
                      ) : null}
                      <EventParticipantInput
                        contactsNoticeEnabled={contactsNoticeEnabled}
                        rooms={roomSuggestions}
                        inputRef={attendeeInputRef}
                        value={attendeeDraft}
                        onValueChange={setAttendeeDraft}
                        selectedEmails={attendees.map(
                          (attendee) => attendee.email,
                        )}
                        onAdd={addSuggestedAttendee}
                        placeholder={t(
                          compactGuestEntry
                            ? "calendarStudio.participantsAndRooms"
                            : "calendarStudio.addParticipantOrRoom",
                        )}
                        ariaLabel={t("calendarStudio.participantsAndRooms")}
                      />
                    </div>
                  ) : null}
                </section>
              ) : null}
              {!isBirthdayEvent &&
              !isAvailabilityHold &&
              !isStatusEvent &&
              (hasConference || (!readOnly && ownsEvent)) ? (
                <section
                  key={meetingScope}
                  className={`calendar-event-editor-meeting${compactMeetingEntry ? " calendar-event-editor-meeting--compact" : ""}${hasJoinLink || attendees.length > 0 ? " calendar-event-editor-meeting--divided" : ""}`}
                >
                  {hasJoinLink ? (
                    <>
                      <CalendarJoinSplitButton
                        className="calendar-event-editor-join-button"
                        conferenceUrl={conferenceUrl}
                        onJoin={joinMeeting}
                        label={(() => {
                          const fields = calendarEventFields(
                            target.mode === "edit" ? target.event : undefined,
                            !readOnly,
                            conferenceUrl,
                          );
                          return t(fields.joinKey, {
                            provider: fields.provider ?? "",
                          });
                        })()}
                        menuLabel={t("calendarStudio.joinMeeting")}
                        menuExtra={
                          !readOnly ? (
                            <DropdownMenuItem
                              onSelect={() => {
                                if (pendingMeetingLink) {
                                  setLocation((value) =>
                                    withoutMeetingLink(
                                      value,
                                      pendingMeetingLink.url,
                                    ),
                                  );
                                  setDescription((value) =>
                                    withoutMeetingLink(
                                      value,
                                      pendingMeetingLink.url,
                                    ),
                                  );
                                  setPendingMeetingLink(undefined);
                                } else if (conferenceUrl) {
                                  setLocation((value) =>
                                    withoutMeetingLink(value, conferenceUrl),
                                  );
                                  setDescription((value) =>
                                    withoutMeetingLink(value, conferenceUrl),
                                  );
                                }
                                conferenceManuallySelected.current = true;
                                meetingGeneration.current++;
                                setMeetingReadState("idle");
                                setMeetingReadRequest(null);
                                setConferenceAction(
                                  (
                                    savedMeetingUrl === undefined
                                      ? savedConferenceUrl
                                      : savedMeetingUrl
                                  )
                                    ? "remove"
                                    : undefined,
                                );
                                markEdited();
                              }}
                            >
                              {t("calendarStudio.removeMeetingLink")}
                            </DropdownMenuItem>
                          ) : null
                        }
                      />
                      <EventConferencingMenu
                        googleMeetAvailable={isGoogleCalendar}
                        variant="provider"
                        event={
                          target.mode === "edit" ? target.event : undefined
                        }
                        conferenceUrl={conferenceUrl}
                        conferenceAction={conferenceAction}
                        pendingLink={pendingMeetingLink}
                        onPendingLinkChange={setPendingMeetingLink}
                        readOnly={readOnly}
                        location={location}
                        description={description}
                        fieldName="conferencing"
                        onConferenceActionChange={changeConferenceAction}
                        onLocationChange={changeLocation}
                        onDescriptionChange={changeDescription}
                        onAutoAddPrompt={autoAddPrompt.show}
                        zoomRequest={zoomRequest}
                      />
                    </>
                  ) : meetingReadState !== "idle" ? (
                    <div
                      role="status"
                      className="calendar-event-editor-meeting-note"
                    >
                      {meetingReadState === "loading"
                        ? t("calendarStudio.meetingLinkLoading")
                        : t("calendarStudio.meetingLinkUnavailable")}
                      {meetingReadState === "unavailable" &&
                        target.mode === "edit" && (
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() => {
                              setMeetingReadState("loading");
                              setMeetingReadRequest({
                                eventId: target.event.id,
                                generation: meetingGeneration.current,
                                target,
                              });
                            }}
                          >
                            {t("calendarStudio.retry")}
                          </button>
                        )}
                    </div>
                  ) : conferenceAction === "create_google_meet" ? (
                    <>
                      <div className="calendar-event-editor-section-title">
                        <IconVideo
                          className="calendar-event-editor-leading-icon"
                          size={15}
                          aria-hidden="true"
                        />
                        {compactMeetingEntry
                          ? t("calendarStudio.conferencing")
                          : t("calendarStudio.googleMeet")}
                      </div>
                      <p className="calendar-event-editor-meeting-note">
                        {t("calendarStudio.meetingLinkWillBeCreated")}
                      </p>
                      <EventConferencingMenu
                        googleMeetAvailable={isGoogleCalendar}
                        variant="provider"
                        event={
                          target.mode === "edit" ? target.event : undefined
                        }
                        conferenceUrl={conferenceUrl}
                        conferenceAction={conferenceAction}
                        pendingLink={pendingMeetingLink}
                        onPendingLinkChange={setPendingMeetingLink}
                        readOnly={readOnly}
                        location={location}
                        description={description}
                        fieldName="conferencing"
                        onConferenceActionChange={changeConferenceAction}
                        onLocationChange={changeLocation}
                        onDescriptionChange={changeDescription}
                        onAutoAddPrompt={autoAddPrompt.show}
                        zoomRequest={zoomRequest}
                      />
                    </>
                  ) : conferenceAction === "remove" ? (
                    <>
                      <div className="calendar-event-editor-section-title">
                        <IconVideo
                          className="calendar-event-editor-leading-icon"
                          size={15}
                          aria-hidden="true"
                        />
                        {compactMeetingEntry
                          ? t("calendarStudio.conferencing")
                          : t("calendarStudio.googleMeet")}
                      </div>
                      <p className="calendar-event-editor-meeting-note">
                        {t("calendarStudio.meetingLinkWillBeRemoved")}
                      </p>
                      <EventConferencingMenu
                        googleMeetAvailable={isGoogleCalendar}
                        variant="provider"
                        event={
                          target.mode === "edit" ? target.event : undefined
                        }
                        conferenceUrl={conferenceUrl}
                        conferenceAction={conferenceAction}
                        pendingLink={pendingMeetingLink}
                        onPendingLinkChange={setPendingMeetingLink}
                        readOnly={readOnly}
                        location={location}
                        description={description}
                        fieldName="conferencing"
                        onConferenceActionChange={changeConferenceAction}
                        onLocationChange={changeLocation}
                        onDescriptionChange={changeDescription}
                        onAutoAddPrompt={autoAddPrompt.show}
                        zoomRequest={zoomRequest}
                      />
                    </>
                  ) : (
                    <>
                      <EventConferencingMenu
                        googleMeetAvailable={isGoogleCalendar}
                        variant="add"
                        conferenceAction={conferenceAction}
                        pendingLink={pendingMeetingLink}
                        onPendingLinkChange={setPendingMeetingLink}
                        readOnly={readOnly}
                        location={location}
                        description={description}
                        fieldName="conferencing"
                        onConferenceActionChange={changeConferenceAction}
                        onLocationChange={changeLocation}
                        onDescriptionChange={changeDescription}
                        onAutoAddPrompt={autoAddPrompt.show}
                        zoomRequest={zoomRequest}
                      />
                    </>
                  )}
                </section>
              ) : null}
              {!isBirthdayEvent &&
              !isAvailabilityHold &&
              !isStatusEvent &&
              !readOnly ? (
                <CalendarEventMeetingNotes
                  {...(target.mode === "edit" ? { event: target.event } : {})}
                  showUnavailable={referenceRail}
                />
              ) : null}
            </div>
          ) : null}
          {showLocationRow ? (
            <label
              className={`calendar-dialog-field calendar-event-editor-location${hasJoinLink ? " calendar-event-editor-location--divided" : ""}`}
            >
              <IconMapPin
                className="calendar-event-editor-leading-icon"
                size={15}
                aria-hidden="true"
              />
              <EventLocationInput
                value={locationRepeatsMeeting ? "" : location}
                ariaLabel={t("calendarStudio.location")}
                placeholder={
                  target.mode === "create" || !showHeader
                    ? t("calendarStudio.location")
                    : t("calendarStudio.locationPlaceholder")
                }
                onValueChange={(next) => {
                  setLocation(next);
                  markEdited();
                }}
                readOnly={readOnly}
                mapHref={
                  locationRepeatsMeeting
                    ? null
                    : calendarLocationLinkUrl(location, mapProvider)
                }
              />
            </label>
          ) : null}
          {target.mode === "edit" && !isBirthdayEvent ? (
            <EventDerivedLinks
              event={{
                description,
                location,
                attachments,
              }}
            />
          ) : null}
          {!isBirthdayEvent &&
          !isAvailabilityHold &&
          !((readOnly || !ownsEvent) && attachments.length === 0) ? (
            <EventAttachmentsInput
              fieldName="links"
              restingLabel={
                referenceCreateSheet
                  ? t("calendarStudio.docsAndLinks")
                  : undefined
              }
              attachments={attachments}
              readOnly={readOnly || !ownsEvent || isStatusEvent}
              hideInput={readOnly || !ownsEvent}
              onChange={(next) => {
                setAttachments(next);
                markGoogleFieldChanged("attachments");
                markEdited();
              }}
            />
          ) : target.mode === "edit" ? (
            <EventAttachments attachments={target.event.attachments} />
          ) : null}
          {!isBirthdayEvent &&
          !restrictLocationAndDescription &&
          !((readOnly || !ownsEvent) && !description.trim()) ? (
            <EventDescriptionField
              key={
                target.mode === "edit" &&
                target.event.id !== createdEventHandoff?.eventId
                  ? target.event.id
                  : "create"
              }
              value={description}
              readOnly={readOnly}
              deferUntilActivation={target.mode === "edit"}
              focusRequest={descriptionFocusRequest}
              onFocusRequestHandled={onDescriptionFocusHandled}
              onChange={(value) => {
                setDescription(value);
                markEdited();
              }}
            />
          ) : null}
          <label className="calendar-dialog-field calendar-event-editor-calendar">
            <EventCalendarPicker
              ref={calendarSelectRef}
              calendars={calendars}
              selectedCalendar={selectedCalendar}
              blockedCalendarsCount={
                target.mode === "edit"
                  ? (target.event.blockedOnCalendars?.length ?? 0)
                  : 0
              }
              disabled={readOnly}
              calendarDisabledReason={disabledCalendarReason}
              isCalendarDisabled={(calendar) =>
                disabledCalendarReason(calendar) !== null ||
                calendar.readOnly === true ||
                (calendar.provider === "google_calendar" &&
                  (calendar.readOnly !== false ||
                    (calendar.accessRole !== "owner" &&
                      calendar.accessRole !== "writer"))) ||
                (target.mode === "edit" &&
                  target.event.calendarId !== calendar.id &&
                  (target.event.provider === "google_calendar" ||
                    calendar.provider === "google_calendar") &&
                  !(
                    target.event.provider === "google_calendar" &&
                    calendar.provider === "google_calendar" &&
                    target.event.connectionId &&
                    calendar.connectionId === target.event.connectionId &&
                    (!target.event.eventType ||
                      target.event.eventType === "default") &&
                    !target.event.recurringEventId &&
                    (!target.event.recurrence?.length ||
                      target.event.organizerSelf === true)
                  ))
              }
              eventColorId={eventColorId}
              colorPickerEnabled={
                isGoogleCalendar &&
                !readOnly &&
                !isBirthdayEvent &&
                !isAvailabilityHold
              }
              onCalendarChange={changeCalendar}
              onColorChange={(colorId) => {
                setEventColorId(colorId);
                markGoogleFieldChanged("colorId");
              }}
            />
          </label>
          {!isBirthdayEvent && !isAvailabilityHold ? (
            <div className="calendar-event-editor-google-settings">
              <EventAvailabilityFields
                transparency={transparency}
                visibility={visibility}
                availabilityDisabled={readOnly || isStatusEvent}
                visibilityDisabled={readOnly}
                onTransparencyChange={(value) => {
                  setTransparency(value);
                  markGoogleFieldChanged("transparency");
                }}
                onVisibilityChange={(value) => {
                  setVisibility(value);
                  markGoogleFieldChanged("visibility");
                }}
              />
              {localSheetRows ? (
                <EventRemindersField
                  reminders={[]}
                  calendarDefaults={null}
                  defaultsPending={false}
                  allDay={allDay}
                  readOnly
                  onChange={() => {}}
                />
              ) : !isGoogleCalendar || isStatusEvent || eventHasEnded ? null : (
                reminderControl
              )}
            </div>
          ) : isGoogleCalendar &&
            !isStatusEvent &&
            !isAvailabilityHold &&
            !eventHasEnded ? (
            <div className="calendar-event-editor-google-settings">
              {reminderControl}
            </div>
          ) : null}
          {target.mode === "edit" ? (
            <CalendarSilentPrepBrief eventId={target.event.id} />
          ) : null}
          {draftApproval ? (
            <p className="whitespace-pre-line text-sm">
              {draftApproval.summary}
            </p>
          ) : null}
          {displayError ? (
            <p className="calendar-dialog-error" role="alert">
              {displayError}
            </p>
          ) : null}
          {target.mode === "edit" &&
          (error !== null || retryableCommitFailure) ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isSaving || readOnly}
              onClick={() => void submit()}
            >
              {t("calendarStudio.retry")}
            </Button>
          ) : null}
          {isAgentDraft ? (
            <div className="calendar-event-editor-draft-actions">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isSaving}
                onClick={
                  draftApproval ? () => void onDraftApproval?.(true) : onCancel
                }
              >
                {t("calendarStudio.discard")}
              </Button>
              <Button
                data-review-id={draftApproval?.reviewId}
                type={draftApproval ? "button" : "submit"}
                variant="default"
                size="sm"
                disabled={isSaving || (readOnly && !draftApproval)}
                onClick={
                  draftApproval
                    ? () => void onDraftApproval?.(false)
                    : undefined
                }
              >
                {isSaving
                  ? t("calendarStudio.saving")
                  : t("calendarStudio.save")}
              </Button>
            </div>
          ) : null}
          {!isAgentDraft &&
          !draftActionsInMenu &&
          (target.mode === "create"
            ? showDraftCreateActions && !showHeader
            : showCreatedDraftActions) ? (
            <div className="calendar-event-editor-draft-actions">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isSaving}
                onClick={onCancel}
              >
                {t("calendarStudio.cancel")}
              </Button>
              <Button
                type="submit"
                variant="default"
                size="sm"
                disabled={isSaving || readOnly}
              >
                {isSaving
                  ? t("calendarStudio.saving")
                  : target.mode === "create"
                    ? t("calendarStudio.create")
                    : t("calendarStudio.save")}
              </Button>
            </div>
          ) : null}
        </form>
      </div>
      {meetingReadRequest && (
        <SavedMeetingRead
          eventId={meetingReadRequest.eventId}
          calendarId={
            meetingReadRequest.target.mode === "edit"
              ? meetingReadRequest.target.event.calendarId
              : ""
          }
          onResult={(url) => {
            if (
              meetingGeneration.current !== meetingReadRequest.generation ||
              currentEditorSnapshot().target !== meetingReadRequest.target
            )
              return;
            setSavedMeetingUrl(url ?? null);
            setMeetingReadState(url ? "idle" : "unavailable");
            setMeetingReadRequest(null);
          }}
        />
      )}
      {autoAddPrompt.dialog}
    </TooltipProvider>
  );
}

function SavedMeetingRead({
  eventId,
  calendarId,
  onResult,
}: {
  eventId: string;
  calendarId: string;
  onResult: (url: string | undefined) => void;
}) {
  const query = useActionQuery<{ event: CalendarEvent | null }>(
    "get-calendar-event",
    { eventId },
    { enabled: false, staleTime: 0, queryKeyScope: [calendarId] },
  );
  const callback = useRef(onResult);
  callback.current = onResult;
  const refetch = useRef(query.refetch);
  refetch.current = query.refetch;
  useEffect(() => {
    let active = true;
    void refetch.current({ throwOnError: true }).then(
      (result) => {
        if (!active) return;
        const url = nativeConferenceVideoUrl(result.data?.event ?? undefined);
        callback.current(url);
      },
      () => {
        if (active) callback.current(undefined);
      },
    );
    return () => {
      active = false;
    };
  }, [eventId, calendarId]);
  return null;
}
