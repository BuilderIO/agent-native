import {
  actionErrorCode,
  actionErrorMessage,
} from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import type { GoogleEventColorId } from "@shared/event-colors";
import { EVENT_TITLE_CONFLICT_CODE } from "@shared/event-title";
import type {
  CalendarEvent,
  CalendarEventUpdateType,
  CalendarSource,
} from "@shared/types";
import type { Dispatch, RefObject, SetStateAction } from "react";

import type {
  EditTarget,
  EventEditorValues,
} from "@/components/calendar-event-helpers";
import { dateKeyAtTimeZone } from "@/components/calendar-grid-time-zone";
import { guestSaveParticipantName } from "@/components/calendars/calendar-guest-participants";
import {
  pendingChangeIsNoEmailOnly,
  pendingChangeNeedsRecurringScope,
  pendingChangeIsOnlySeriesRule,
  pendingChangeIsOnlyUpdatedResponse,
  pendingChangeRemovesRecurrence,
  pendingChangeSnapshotFromEditorValues,
  pendingChangeSnapshotFromEvent,
} from "@/components/calendars/calendar-pending-changes";
import {
  confirmedRsvpResponseWrite,
  isGoogleCalendarInvite,
  type RsvpResponseAnswer,
} from "@/components/calendars/calendar-rsvp";
import { calendarRsvpOrganizerName } from "@/components/calendars/calendar-rsvp-response-copy";
import { dateKey, parseDateKey } from "@/lib/calendar-dates";
import { isCalendarSessionError } from "@/lib/calendar-event-read-retry";
import { eventScheduleUpdateFields } from "@/lib/calendar-event-schedule";
import { recurringMoveChangesDay } from "@/lib/calendar-recurring-move";
import {
  appEventIdForClientId,
  isProviderWritePendingError,
  isUncertainWriteError,
  newClientEventId,
} from "@/lib/client-event-id";
import {
  draftClientEventId,
  draftClientMutationId,
} from "@/lib/pending-create-draft";

import {
  isRecurringSeriesAddressable,
  recurringScopeOptions,
  type RecurringScopeOptions,
} from "./calendar-recurring-scope";

export type PendingEventSave = {
  values: EventEditorValues;
  revision: number;
  invite?: boolean;
  /**
 * Warning shown before a save that clears recurrence: committing it deletes the rest of the
 * series and the series parent keeps its own first date.
 */
  seriesRemovalDescriptionKey?: string;
};

export function pendingSaveSeriesDescriptionProps(
  pending: PendingEventSave | null | undefined,
) {
  return {
    seriesRemovalDescriptionKey: pending?.seriesRemovalDescriptionKey,
  };
}

export type PendingRsvpResponseSave = {
  revision: number;
  eventTitle?: string | undefined;
  /** The organizer the answer is emailed to, when the invite carries one. */
  organizerName?: string | undefined;
  /**
 * Seeds the note field with the reader's existing comment, so an answer started from the popover
 * or the editor re-opens with their words.
 */
  initialNote?: string | undefined;
  /** The editor draft this answer came from, when it came from the editor. */
  values?: EventEditorValues;
  /** The event and answer, when it came from the popover, grid or context menu. */
  event?: CalendarEvent;
  selfResponseStatus?: "accepted" | "declined" | "tentative";
  source?: "respond" | "edit-note";
};

/**
 * Whether an edit can notify participants. Resources do not receive email, so only non-self people
 * count.
 */
export function eventHasNotifiableParticipants(
  event: Pick<CalendarEvent, "attendees">,
): boolean {
  return Boolean(
    event.attendees?.some((attendee) => !attendee.self && !attendee.resource),
  );
}

/**
 * Whether a commit on one occurrence may offer This and following events: a timed event the reader
 * organizes, in one time zone, which is all the server split accepts.
 */
export function canSaveRecurringFollowing(event: CalendarEvent): boolean {
  return Boolean(
    event.eventType !== "birthday" &&
    event.organizerSelf &&
    isRecurringSeriesAddressable(event),
  );
}

/**
 * How an occurrence's save touches the repeat rule: not at all, the rule alone (with the
 * occurrence's times and zone, all a following split carries), or the rule with other fields.
 */
export type RecurringSaveRuleChange =
  | "none"
  | "rule"
  | "rule-with-other-fields";

export function recurringSaveRuleChange(
  event: CalendarEvent,
  values: EventEditorValues,
): RecurringSaveRuleChange {
  if (
    !event.recurringEventId ||
    values.recurrence === undefined ||
    values.recurrence.length === 0
  )
    return "none";
  const base = pendingChangeSnapshotFromEvent(event);
  const next = pendingChangeSnapshotFromEditorValues(values, {
    selfEmail:
      event.attendees?.find((attendee) => attendee.self)?.email ?? null,
    base,
  });
  return !values.attendeesChanged &&
    values.calendarId === event.calendarId &&
    values.conferenceAction === undefined &&
    values.customConferenceUrl === undefined &&
    pendingChangeIsOnlySeriesRule(base, next)
    ? "rule"
    : "rule-with-other-fields";
}

export function recurringSaveScopeChoices(
  event: CalendarEvent,
  startAt: string,
  endAt: string,
  primaryTimeZone: string,
  calendarId?: string,
  firstInstance = false,
  ruleChange: RecurringSaveRuleChange = "none",
  values?: EventEditorValues,
): RecurringScopeOptions {
  const previous = values ? pendingChangeSnapshotFromEvent(event) : undefined;
  const next =
    values && previous
      ? pendingChangeSnapshotFromEditorValues(values, {
          selfEmail:
            event.attendees?.find((attendee) => attendee.self)?.email ?? null,
          base: previous,
        })
      : undefined;
  const noEmailOnly = Boolean(
    previous &&
    next &&
    values &&
    !values.attendeesChanged &&
    values.conferenceAction === undefined &&
    values.customConferenceUrl === undefined &&
    (!previous.startTimeZone ||
      previous.startTimeZone === next.startTimeZone) &&
    pendingChangeIsNoEmailOnly(previous, next),
  );
  return recurringScopeOptions({
    firstInstance,
    dayChange: recurringMoveChangesDay(event, startAt, endAt, primaryTimeZone),
    isHold: Boolean(event.holdGroupId),
    ownedBySelf: canSaveRecurringFollowing(event),
    calendarChange: calendarId !== undefined && calendarId !== event.calendarId,
    recurrenceChange: ruleChange !== "none",
    noEmailOnly,
    birthday: event.eventType === "birthday",
  });
}

export function scopedSeriesUpdateInputs(
  event: Pick<CalendarEvent, "calendarId" | "title" | "startTimeZone"> & {
    allDay?: boolean;
  },
  update: Record<string, unknown>,
  timesChanged: boolean,
): Record<string, unknown>[] {
  const {
    operation,
    eventId,
    recurrenceScope,
    sendUpdates,
    startAt,
    endAt,
    allDay,
    ...fields
  } = update;
  const head = {
    operation,
    eventId,
    recurrenceScope,
    ...(sendUpdates !== undefined ? { sendUpdates } : {}),
  };
  if (fields.calendarId === event.calendarId) delete fields.calendarId;
  if (fields.title === event.title) delete fields.title;
  if (fields.timeZone === event.startTimeZone || (allDay ?? event.allDay))
    delete fields.timeZone;
  const { timeZone, ...textFields } = fields;
  const allDayChanged =
    allDay !== undefined && Boolean(allDay) !== Boolean(event.allDay);
  const scheduleChanged = timesChanged || allDayChanged;
  const scheduleFields = {
    ...(scheduleChanged ? { startAt, endAt } : {}),
    ...(allDayChanged ? { allDay } : {}),
  };
  const inputs: Record<string, unknown>[] = [];
  if (recurrenceScope === "following") {
    if (timeZone !== undefined || scheduleChanged) {
      inputs.push({
        ...head,
        ...(timeZone !== undefined ? { timeZone } : {}),
        ...scheduleFields,
      });
    }
    if (Object.keys(textFields).length > 0) {
      inputs.push({ ...head, ...textFields });
    }
    return inputs.length > 0 ? inputs : [{ ...head }];
  }
  if (Object.keys(textFields).length > 0)
    inputs.push({ ...head, ...textFields });
  if (timeZone !== undefined) inputs.push({ ...head, timeZone });
  if (scheduleChanged) inputs.push({ ...head, ...scheduleFields });
  return inputs.length > 0 ? inputs : [{ ...head }];
}

export type ManageEventInput =
  | (Omit<EventEditorValues, "location" | "description"> & {
      operation: "create";
      /** Client-chosen Google event id, so a retry after a lost response cannot add a duplicate. */
      eventId?: string;
      clientMutationId?: string;
      location?: string;
      description?: string;
    })
  | (Omit<Partial<EventEditorValues>, "eventType"> & {
      operation: "update";
      eventId: string;
      /** A type change on an existing event: focus time, out of office, or "default" to undo one. */
      eventType?: CalendarEventUpdateType;
      colorId?: GoogleEventColorId | null;
      selfResponseStatus?: "accepted" | "declined" | "tentative";
      selfResponseComment?: string;
      /** How far the answer reaches: "all" also writes it on the series parent. */
      responseScope?: "single" | "all";
      selfResponse?: "accepted" | "declined" | "tentative";
      recurrenceScope?: "all" | "following";
      expectedTitles?: string[];
    })
  | {
      operation: "delete";
      eventId: string;
      recurrenceScope?: "all" | "following";
    };

export function createCalendarEventSaveController({
  editTarget,
  calendars,
  selectedDate,
  displayTimeZone,
  pendingEventSave,
  pendingRsvpResponseSave,
  settleGuestSaveRef,
  setMutationError,
  setPendingEventSave,
  setPendingRsvpResponseSave,
  setSaveGuestsOpen,
  setRsvpResponseOpen,
  setEditTarget,
  mutateEvent,
  readBackEvent,
  isEditTargetCurrent = () => false,
  isCreateDraftCurrent = isEditTargetCurrent,
  isCreateDraftDiscarded = () => false,
  isPendingCreateConfirmed = () => false,
  isCreateInFloatingCard = () => false,
  updateUrl,
  t,
  onCreateSaved,
  onCreateLeftBehind,
  onEventSaved,
  announceGuestSave,
  announceRsvpSave,
  announceSaveFailure,
  watchNextEventWrite,
}: {
  editTarget: EditTarget;
  calendars: CalendarSource[];
  selectedDate: Date;
  /**
 * Zone the grid's date keys are read in. A browser-zone key for a timed
 * event can name the previous or next day and re-anchor the week there.
 */
  displayTimeZone?: string;
  pendingEventSave: PendingEventSave | null;
  /** A response-status-only save waiting for its scope choice and note. */
  pendingRsvpResponseSave?: PendingRsvpResponseSave | null;
  settleGuestSaveRef: RefObject<(revision: number) => void>;
  setMutationError: Dispatch<SetStateAction<string | null>>;
  setPendingEventSave: Dispatch<SetStateAction<PendingEventSave | null>>;
  setPendingRsvpResponseSave?: Dispatch<
    SetStateAction<PendingRsvpResponseSave | null>
  >;
  setSaveGuestsOpen: Dispatch<SetStateAction<boolean>>;
  setRsvpResponseOpen?: Dispatch<SetStateAction<boolean>>;
  setEditTarget: Dispatch<SetStateAction<EditTarget>>;
  mutateEvent: (input: ManageEventInput) => Promise<unknown>;
  /**
 * Reads a created event back by its app id after a create whose outcome is unknown; null means
 * the provider confirms it is absent, and a rejection means the readback itself failed.
 */
  readBackEvent?: (eventId: string) => Promise<CalendarEvent | null>;
  isEditTargetCurrent?: () => boolean;
  /**
 * Whether the editor still holds the draft this create started from. Unlike
 * `isEditTargetCurrent` it ignores the address: the create page's own
 * navigation can commit while the first create is in flight, and a draft left
 * unhanded creates a second event on its next autosave.
 */
  isCreateDraftCurrent?: () => boolean;
  isCreateDraftDiscarded?: () => boolean;
  isPendingCreateConfirmed?: () => boolean;
  isCreateInFloatingCard?: () => boolean;
  updateUrl: (
    patch: { date: string; eventId: string | null },
    options?: { leaveCreatePage?: boolean },
  ) => void;
  t: ReturnType<typeof useT>;
  onCreateSaved?: (event: CalendarEvent, autosave: boolean) => void;
  onCreateLeftBehind?: (event: CalendarEvent) => void;
  onEventSaved?: (event: CalendarEvent) => void;
  /** Confirmation shown once a guest update or invite is committed. */
  announceGuestSave?: (info: {
    invite: boolean;
    sendUpdates: "all" | "externalOnly";
    /**
 * The one person the save adds, removes or updates, so the confirmation can
 * name them instead of saying "all participants".
 */
    participantName?: string | undefined;
  }) => void;
  announceRsvpSave?: (info: {
    status: RsvpResponseAnswer;
    organizerName?: string;
  }) => void;
  watchNextEventWrite?: (eventId: string) => () => boolean;
  /** Error shown when a create or update write fails. */
  announceSaveFailure?: (info: {
    retry?: { eventId: string; run: () => void };
    mode: "create" | "edit";
    message: string;
    uncertain?: boolean;
  }) => void;
}) {
  const savedEvent = (values: EventEditorValues): CalendarEvent | null =>
    editTarget?.mode === "edit"
      ? { ...editTarget.event, ...values.savedSchedule }
      : null;

  const persistEvent = async (
    values: EventEditorValues,
    sendUpdates?: "all" | "externalOnly" | "none",
    responseUpdate?: {
      responseScope?: "single" | "all";
      selfResponseComment?: string;
      // The answer the reader chose in the edit-repeat form's Going? menu. Without it the
      // payload kept the event's stored status, so the menu's choice never reached the write.
      selfResponseStatus?: RsvpResponseAnswer;
    },
    recurrenceScope?: "all" | "following",
    autosave = false,
  ): Promise<boolean> => {
    setMutationError(null);
    const selectedCalendar = calendars.find(
      (calendar) => calendar.id === values.calendarId,
    );
    const isGoogleCalendar =
      editTarget?.mode === "edit"
        ? editTarget.event.id.startsWith("gcal_event_")
        : selectedCalendar?.provider === "google_calendar";
    const isBirthdayEvent =
      values.eventType === "birthday" ||
      (editTarget?.mode === "edit" &&
        editTarget.event.eventType === "birthday");
    const eventType =
      values.eventType ??
      (editTarget?.mode === "edit" ? editTarget.event.eventType : undefined);
    const conferencingRestricted =
      eventType === "focusTime" || eventType === "outOfOffice";
    const isOutOfOffice = isGoogleCalendar && eventType === "outOfOffice";
    const preserveUnspecifiedEnd =
      editTarget?.mode === "edit" &&
      editTarget.event.endTimeUnspecified === true &&
      !editTarget.event.allDay;
    const selfEmail =
      editTarget?.mode === "edit"
        ? editTarget.event.attendees?.find((attendee) => attendee.self)?.email
        : undefined;
    const responseFromValues = values.attendees?.find(
      (attendee) => attendee.email.toLowerCase() === selfEmail?.toLowerCase(),
    )?.responseStatus;
    // A chosen answer wins over the editor draft's attendee row: the Going? menu is the
    // reader's explicit decision and the draft may still carry the pre-answer status.
    const selfResponseStatus =
      responseUpdate?.selfResponseStatus ??
      (responseFromValues === "accepted" ||
      responseFromValues === "declined" ||
      responseFromValues === "tentative"
        ? responseFromValues
        : undefined);
    if (values.rsvpChanged && !values.attendeesChanged && !selfResponseStatus) {
      setMutationError(t("calendarStudio.changeFailed"));
      return false;
    }
    const openedEvent = savedEvent(values);
    const scheduleUntouched =
      openedEvent !== null &&
      Date.parse(values.startAt) === Date.parse(openedEvent.startAt) &&
      Date.parse(values.endAt) === Date.parse(openedEvent.endAt) &&
      Boolean(values.allDay) === Boolean(openedEvent.allDay);
    const zoneChanged =
      openedEvent === null || values.timeZone !== openedEvent.startTimeZone;
    const common = {
      ...(openedEvent && values.calendarId === openedEvent.calendarId
        ? {}
        : { calendarId: values.calendarId }),
      ...(editTarget?.mode === "edit" && values.titleChanged === false
        ? {}
        : { title: values.title }),
      ...(scheduleUntouched
        ? {}
        : eventScheduleUpdateFields(openedEvent ?? undefined, {
            startAt: values.startAt,
            endAt: values.endAt,
            allDay: values.allDay,
          })),
      ...(!isOutOfOffice && values.locationChanged !== false
        ? { location: isBirthdayEvent ? "" : values.location }
        : {}),
      ...(!isOutOfOffice && values.descriptionChanged !== false
        ? { description: isBirthdayEvent ? "" : values.description }
        : {}),
      ...(editTarget?.mode === "edit" &&
      values.rsvpChanged &&
      !values.attendeesChanged &&
      selfResponseStatus !== undefined
        ? {
            selfResponseStatus,
            // The note is stored on a local event too, so it travels outside the
            // provider-only fields below; `sendUpdates` stays the Google-only part.
            ...(responseUpdate?.selfResponseComment !== undefined
              ? { selfResponseComment: responseUpdate.selfResponseComment }
              : {}),
          }
        : {}),
      ...(values.attendeesChanged ? { attendees: values.attendees } : {}),
      ...(values.attachments !== undefined
        ? { attachments: values.attachments }
        : {}),
      ...(isGoogleCalendar
        ? {
            ...(!isBirthdayEvent &&
            !preserveUnspecifiedEnd &&
            (zoneChanged || !scheduleUntouched) &&
            values.timeZone !== undefined
              ? { timeZone: values.timeZone }
              : {}),
            ...(editTarget?.mode === "create" && values.eventType
              ? { eventType: values.eventType }
              : {}),
            ...(editTarget?.mode === "create" &&
            conferencingRestricted &&
            values.autoDeclineMode !== undefined
              ? { autoDeclineMode: values.autoDeclineMode }
              : {}),
            ...(values.recurrence !== undefined
              ? { recurrence: values.recurrence }
              : {}),
            ...(editTarget?.mode === "edit" &&
            values.rsvpChanged &&
            !values.attendeesChanged &&
            selfResponseStatus !== undefined &&
            responseUpdate?.responseScope === "all"
              ? { responseScope: "all" as const }
              : {}),
            ...(values.transparency !== undefined
              ? { transparency: values.transparency }
              : {}),
            ...(values.visibility !== undefined
              ? { visibility: values.visibility }
              : {}),
            ...(values.remindersUseDefault !== undefined
              ? { remindersUseDefault: values.remindersUseDefault }
              : {}),
            ...(values.reminders !== undefined
              ? { reminders: values.reminders }
              : {}),
            ...(editTarget?.mode === "edit"
              ? values.colorId !== undefined
                ? { colorId: values.colorId }
                : {}
              : values.colorId != null
                ? { colorId: values.colorId }
                : {}),
            ...(!conferencingRestricted
              ? values.customConferenceUrl !== undefined
                ? {
                    customConferenceUrl: values.customConferenceUrl,
                    ...(values.customConferenceName !== undefined
                      ? { customConferenceName: values.customConferenceName }
                      : {}),
                  }
                : values.conferenceAction
                  ? { conferenceAction: values.conferenceAction }
                  : {}
              : {}),
            ...(sendUpdates ? { sendUpdates } : {}),
          }
        : {}),
    };
    const ruleChange =
      editTarget?.mode === "edit"
        ? recurringSaveRuleChange(editTarget.event, values)
        : "none";
    const followingRuleSplit =
      ruleChange !== "none" && recurrenceScope === "following";
    const allRuleWithOtherFields =
      editTarget?.mode === "edit" &&
      ruleChange === "rule-with-other-fields" &&
      recurrenceScope === "all" &&
      values.calendarId === editTarget.event.calendarId &&
      values.recurrence !== undefined;
    const updateScope =
      isBirthdayEvent ||
      (ruleChange !== "none" && !followingRuleSplit && !allRuleWithOtherFields)
        ? undefined
        : recurrenceScope;
    const updatesMasterSchedule =
      isGoogleCalendar &&
      !isBirthdayEvent &&
      openedEvent?.recurrence?.length &&
      !openedEvent.recurringEventId &&
      (common.startAt !== undefined ||
        common.endAt !== undefined ||
        common.allDay !== undefined);
    const directScope = updatesMasterSchedule ? "all" : updateScope;
    const isLatestWrite =
      editTarget?.mode === "edit" && !recurrenceScope
        ? watchNextEventWrite?.(editTarget.event.id)
        : undefined;
    try {
      if (editTarget?.mode === "edit") {
        if (
          followingRuleSplit &&
          values.calendarId !== editTarget.event.calendarId
        ) {
          setMutationError(t("calendarStudio.changeFailed"));
          return false;
        }
        const baseline = openedEvent ?? editTarget.event;
        const occurrenceStart = Date.parse(baseline.startAt);
        const occurrenceEnd = Date.parse(baseline.endAt);
        const timesChanged =
          Date.parse(values.startAt) !== occurrenceStart ||
          Date.parse(values.endAt) !== occurrenceEnd;
        const followingRuleExtraFields =
          followingRuleSplit && ruleChange === "rule-with-other-fields"
            ? (() => {
                const {
                  calendarId: _calendarId,
                  startAt: _startAt,
                  endAt: _endAt,
                  allDay: _allDay,
                  timeZone: _timeZone,
                  recurrence: _recurrence,
                  sendUpdates: _sendUpdates,
                  eventType: _eventType,
                  autoDeclineMode: _autoDeclineMode,
                  selfResponseStatus: _selfResponseStatus,
                  responseScope: _responseScope,
                  selfResponseComment: _selfResponseComment,
                  ...rest
                } = common as Record<string, unknown>;
                if (rest.title === editTarget.event.title) delete rest.title;
                if (
                  values.locationChanged !== true &&
                  (rest.location ?? "") === (editTarget.event.location ?? "")
                )
                  delete rest.location;
                if (
                  values.descriptionChanged !== true &&
                  (rest.description ?? "") ===
                    (editTarget.event.description ?? "")
                )
                  delete rest.description;
                return rest;
              })()
            : {};
        let saved: unknown;
        if (updateScope && !followingRuleSplit) {
          let splitSuccessorId: string | null = null;
          const scopedCommon = allRuleWithOtherFields
            ? (({ recurrence: _recurrence, ...rest }) => rest)(common)
            : common;
          const scopedInputs = scopedSeriesUpdateInputs(
            baseline,
            {
              operation: "update",
              eventId: editTarget.event.id,
              ...scopedCommon,
              recurrenceScope: updateScope,
            },
            timesChanged,
          );
          if (allRuleWithOtherFields && values.recurrence) {
            scopedInputs.push({
              operation: "update",
              eventId: editTarget.event.id,
              recurrence: values.recurrence,
              recurrenceScope: "all",
              ...(sendUpdates ? { sendUpdates } : {}),
            });
          }
          for (const input of scopedInputs) {
            let nextInput = input;
            if (updateScope === "following" && splitSuccessorId) {
              const { recurrenceScope: _scope, ...rest } = input;
              nextInput = { ...rest, eventId: splitSuccessorId };
            }
            saved = await mutateEvent(nextInput as ManageEventInput);
            if (
              updateScope === "following" &&
              !splitSuccessorId &&
              saved &&
              typeof saved === "object" &&
              "id" in saved &&
              typeof saved.id === "string" &&
              saved.id !== editTarget.event.id
            ) {
              splitSuccessorId = saved.id;
            }
          }
        } else
          saved = await mutateEvent(
            followingRuleSplit && values.recurrence
              ? {
                  operation: "update",
                  eventId: editTarget.event.id,
                  ...followingRuleExtraFields,
                  recurrence: values.recurrence,
                  recurrenceScope: "following",
                  ...(timesChanged
                    ? { startAt: values.startAt, endAt: values.endAt }
                    : {}),
                  ...(!values.allDay &&
                  values.timeZone !== undefined &&
                  values.timeZone !== editTarget.event.startTimeZone
                    ? { timeZone: values.timeZone }
                    : {}),
                  ...(sendUpdates ? { sendUpdates } : {}),
                }
              : {
                  operation: "update",
                  eventId: editTarget.event.id,
                  ...common,
                  ...(directScope
                    ? { recurrenceScope: directScope }
                    : "title" in common && values.openedTitle !== undefined
                      ? { expectedTitles: [values.openedTitle] }
                      : {}),
                },
          );
        if (
          saved &&
          typeof saved === "object" &&
          "id" in saved &&
          typeof saved.id === "string" &&
          saved.id !== editTarget.event.id &&
          updateScope !== "all" &&
          isEditTargetCurrent()
        ) {
          updateUrl({ date: dateKey(selectedDate), eventId: saved.id });
          setEditTarget((current) =>
            current === editTarget
              ? { mode: "edit", event: saved as CalendarEvent }
              : current,
          );
        }
      } else {
        const clientEventId = isGoogleCalendar
          ? draftClientEventId(editTarget, newClientEventId)
          : undefined;
        const clientMutationId = draftClientMutationId(editTarget, () =>
          crypto.randomUUID(),
        );
        const appEventId =
          clientEventId !== undefined
            ? appEventIdForClientId(values.calendarId, clientEventId)
            : null;
        const createInput: Extract<ManageEventInput, { operation: "create" }> =
          {
            operation: "create",
            clientMutationId,
            ...(clientEventId !== undefined ? { eventId: clientEventId } : {}),
            ...common,
            calendarId: values.calendarId,
            title: values.title,
            startAt: values.startAt,
            endAt: values.endAt,
            allDay: values.allDay,
          };
        let created: unknown;
        try {
          created = await mutateEvent(createInput);
        } catch (error) {
          if (!appEventId || !readBackEvent || !isUncertainWriteError(error))
            throw error;
          let found: CalendarEvent | null;
          try {
            found = await readBackEvent(appEventId);
          } catch (readBackError) {
            try {
              created = await mutateEvent(createInput);
            } catch (retryError) {
              const message = t("calendarStudio.createUnconfirmed");
              throw Object.assign(new Error(message), {
                actionMessage: message,
                cause: { writeError: error, readBackError, retryError },
              });
            }
            found = null;
          }
          if (!found && created === undefined) throw error;
          if (found) created = found;
        }
        if (
          !created ||
          typeof created !== "object" ||
          !("id" in created) ||
          typeof created.id !== "string"
        ) {
          throw new Error("Event creation returned no event.");
        }
        const discarded = isCreateDraftDiscarded();
        const current = isCreateDraftCurrent();
        if (discarded || (autosave && !current)) {
          await mutateEvent({ operation: "delete", eventId: created.id }).catch(
            (error: unknown) =>
              console.error("Could not discard the created event", error),
          );
          return !discarded;
        }
        if (current) {
          const autosavedCreate = autosave && !isPendingCreateConfirmed();
          const leaveCreatePage = !autosavedCreate && !isCreateInFloatingCard();
          onCreateSaved?.(created as CalendarEvent, autosavedCreate);
          const eventDay = values.allDay
            ? dateKey(parseDateKey(values.startAt.slice(0, 10)) ?? selectedDate)
            : displayTimeZone
              ? dateKeyAtTimeZone(new Date(values.startAt), displayTimeZone)
              : dateKey(new Date(values.startAt));
          updateUrl(
            { date: eventDay, eventId: created.id },
            { leaveCreatePage },
          );
          setEditTarget((current) =>
            current === editTarget
              ? {
                  mode: "edit",
                  event: created as CalendarEvent,
                  justCreated: true,
                }
              : current,
          );
        } else {
          onCreateLeftBehind?.(created as CalendarEvent);
        }
      }
      if (!autosave && editTarget?.mode === "edit" && isEditTargetCurrent())
        onEventSaved?.(editTarget.event);
      return true;
    } catch (error) {
      if (isCreateDraftDiscarded()) return false;
      const codedErrorKeys = new Map([
        [EVENT_TITLE_CONFLICT_CODE, "calendarStudio.eventTitleConflict"],
        [
          "google_calendar_move_account_mismatch",
          "calendarStudio.moveEventSameAccount",
        ],
        [
          "google_calendar_move_unsupported",
          "calendarStudio.moveEventStandardOnly",
        ],
        [
          "google_calendar_move_requires_separate_edits",
          "calendarStudio.moveEventSeparateChanges",
        ],
        [
          "google_calendar_move_version_unverified",
          "calendarStudio.moveEventVersionUnverified",
        ],
      ]);
      const codedErrorKey = codedErrorKeys.get(actionErrorCode(error) ?? "");
      const message = codedErrorKey
        ? t(codedErrorKey)
        : isCalendarSessionError(error)
          ? t("calendarStudio.sessionEndedSignIn")
          : (actionErrorMessage(error) ?? t("calendarStudio.changeFailed"));
      if (isProviderWritePendingError(error)) return false;
      setMutationError(message);
      const retryKey =
        editTarget?.mode === "edit"
          ? editTarget.event.id
          : editTarget
            ? isGoogleCalendar
              ? draftClientEventId(editTarget, newClientEventId)
              : draftClientMutationId(editTarget, () => crypto.randomUUID())
            : null;
      const retryIsCurrent =
        editTarget?.mode === "edit"
          ? Boolean(isLatestWrite?.())
          : isCreateDraftCurrent();
      announceSaveFailure?.({
        mode: editTarget?.mode === "edit" ? "edit" : "create",
        message,
        ...(isUncertainWriteError(error) ? { uncertain: true } : {}),
        ...(retryKey && retryIsCurrent
          ? {
              retry: {
                eventId: retryKey,
                run: () =>
                  void persistEvent(
                    values,
                    sendUpdates,
                    responseUpdate,
                    recurrenceScope,
                    false,
                  ),
              },
            }
          : {}),
      });
      return false;
    }
  };

  const saveEvent = async (
    values: EventEditorValues,
    revision: number,
    invite = false,
    autosave = false,
  ): Promise<boolean> => {
    // The pending-changes dialog opens for any edit to an event that can notify
    // participants, not only when the guest list itself changed. Edits whose
    // only changes send no email stay silent, including an RSVP-only change.
    const editingEvent = savedEvent(values);
    const editBase = editingEvent
      ? pendingChangeSnapshotFromEvent(editingEvent)
      : null;
    const editNext =
      editingEvent && editBase
        ? pendingChangeSnapshotFromEditorValues(values, {
            selfEmail:
              editingEvent.attendees?.find((attendee) => attendee.self)
                ?.email ?? null,
            base: editBase,
          })
        : null;
    const participantsNeedConfirmation =
      editingEvent !== null &&
      editBase !== null &&
      editNext !== null &&
      eventHasNotifiableParticipants(editingEvent) &&
      !pendingChangeIsNoEmailOnly(editBase, editNext);
    // Warns before a save that clears recurrence: committing it deletes every event in the series
    // except the one being edited. An ordinary Google occurrence carries only `recurringEventId`;
    // its rule lives on the parent series and is loaded separately, so neither snapshot holds a
    // recurrence to compare and the event's own diff cannot see the removal. The editor emits
    // `recurrence` only when the reader changes the Repeat rule, so an empty array on a series
    // instance is a cleared rule, not an unchanged field. The send/save wording follows whether the
    // event can still notify participants.
    const removesRecurrence =
      (editBase !== null &&
        editNext !== null &&
        pendingChangeRemovesRecurrence(editBase, editNext)) ||
      (Boolean(editingEvent?.recurringEventId) &&
        values.recurrence !== undefined &&
        values.recurrence.length === 0);
    const seriesRemovalDescriptionKey =
      removesRecurrence && editingEvent !== null
        ? eventHasNotifiableParticipants(editingEvent)
          ? "calendarStudio.sendRemoveRecurrenceUpdateDescription"
          : "calendarStudio.saveRemoveRecurrenceUpdateDescription"
        : undefined;
    // A nonempty rule change from one occurrence is a change to the whole series: the rule lives on
    // the parent, so the write replaces every instance's rule. The editor emits `recurrence` only
    // when the reader changed the Repeat rule, so a nonempty array on a series instance is that
    // change and needs the same informed confirmation as the cleared rule. A single (non-series)
    // event's rule change needs none, because only that event changes.
    const changesSeriesRule =
      editingEvent !== null &&
      Boolean(editingEvent.recurringEventId) &&
      values.recurrence !== undefined &&
      values.recurrence.length > 0;
    // An edit to one occurrence is committed for This event, This and following or All events,
    // whether or not anyone is invited, so it asks at the commit point like a guest update.
    const occurrenceNeedsScope =
      Boolean(editingEvent?.recurringEventId) &&
      editBase !== null &&
      editNext !== null &&
      pendingChangeNeedsRecurringScope(editBase, editNext);
    // Clearing recurrence deletes every event in the series except the selected
    // one, so the warning must open even when the event can notify nobody (a
    // series with only the owner or resource attendees).
    if (
      (values.attendeesChanged &&
        ((editingEvent && eventHasNotifiableParticipants(editingEvent)) ||
          eventHasNotifiableParticipants(values))) ||
      participantsNeedConfirmation ||
      removesRecurrence ||
      changesSeriesRule ||
      occurrenceNeedsScope
    ) {
      // An idle autosave is not the user's commit point, so it never raises the pending-changes
      // dialog. The dialog opens when the user commits (Enter/Save) or leaves the event; typing a
      // location must not pop it mid-edit. The draft simply stays pending until that commit point.
      if (autosave) return false;
      setPendingEventSave({
        values,
        revision,
        invite,
        ...(seriesRemovalDescriptionKey ? { seriesRemovalDescriptionKey } : {}),
      });
      setSaveGuestsOpen(true);
      return false;
    }
    // An answer to a repeat-event invite is not a silent write: it asks whether the answer covers
    // this event or the series and offers the organizer a note, then sends the update by email. The
    // occurrence carries only the series id, so the event's own recurrence cannot answer the scope
    // question; the dialog does.
    const editingSelfAttendee = editingEvent?.attendees?.find(
      (attendee) => attendee.self,
    );
    const editedSelfStatus =
      editingEvent !== null
        ? values.attendees?.find(
            (attendee) =>
              attendee.email.toLowerCase() ===
              editingSelfAttendee?.email.toLowerCase(),
          )?.responseStatus
        : undefined;
    const onlyUpdatedResponse =
      values.rsvpChanged === true &&
      !values.attendeesChanged &&
      editedSelfStatus !== undefined &&
      editBase !== null &&
      editNext !== null &&
      Boolean(editingEvent?.recurringEventId) &&
      pendingChangeIsOnlyUpdatedResponse(editBase, editNext);
    if (
      onlyUpdatedResponse &&
      setPendingRsvpResponseSave &&
      setRsvpResponseOpen
    ) {
      // An idle autosave is not the commit point, so it never raises the dialog.
      if (autosave) return false;
      setPendingRsvpResponseSave({
        values,
        revision,
        eventTitle: editingEvent?.title,
        ...(editingEvent ? { event: editingEvent } : {}),
        ...(editedSelfStatus === "accepted" ||
        editedSelfStatus === "declined" ||
        editedSelfStatus === "tentative"
          ? { selfResponseStatus: editedSelfStatus }
          : {}),
        // Re-opens the note with the reader's saved comment.
        ...(editingSelfAttendee?.comment
          ? { initialNote: editingSelfAttendee.comment }
          : {}),
        ...(editingEvent && calendarRsvpOrganizerName(editingEvent)
          ? { organizerName: calendarRsvpOrganizerName(editingEvent) }
          : {}),
      });
      setRsvpResponseOpen(true);
      return false;
    }
    return persistEvent(
      values,
      values.rsvpChanged ? "none" : undefined,
      undefined,
      undefined,
      autosave,
    );
  };

  const saveRsvpResponse = async (
    scope: "single" | "all" | "following",
    note: string,
    // The edit-repeat form's Going? menu chooses the answer; without it the write
    // fell back to the event's already-stored status, so the menu was dead.
    status?: RsvpResponseAnswer | undefined,
  ) => {
    if (!pendingRsvpResponseSave) return false;
    const { values, revision, selfResponseStatus } = pendingRsvpResponseSave;
    const settleGuestSave = settleGuestSaveRef.current;
    // An answer opened from the popover, the grid or the context menu has no
    // editor draft to write; its owner commits it through respondToEvent.
    if (!values) return false;
    // The same write contract the popover path uses: the confirmed scope, the
    // note (including a cleared one) and the email notification the dialog
    // promises all come from `confirmedRsvpResponseWrite`.
    const responseWrite = confirmedRsvpResponseWrite({
      ...(status !== undefined || selfResponseStatus !== undefined
        ? { status: status ?? selfResponseStatus }
        : {}),
      scope: scope === "all" ? "all" : "single",
      note,
      savedComment:
        editTarget?.mode === "edit"
          ? editTarget.event.attendees?.find((attendee) => attendee.self)
              ?.comment
          : undefined,
      googleEvent: pendingRsvpResponseSave.event
        ? isGoogleCalendarInvite(pendingRsvpResponseSave.event)
        : editTarget?.mode === "edit"
          ? isGoogleCalendarInvite(editTarget.event)
          : false,
    });
    const saved = await persistEvent(
      values,
      responseWrite.sendUpdates,
      responseWrite,
    );
    if (saved) {
      const answeredStatus = status ?? selfResponseStatus;
      if (answeredStatus) {
        const organizerName =
          pendingRsvpResponseSave.organizerName ??
          (editTarget?.mode === "edit"
            ? calendarRsvpOrganizerName(editTarget.event)
            : undefined);
        announceRsvpSave?.({
          status: answeredStatus,
          ...(organizerName ? { organizerName } : {}),
        });
      }
      settleGuestSave(revision);
    }
    return saved;
  };

  const saveEventAndSendGuestUpdates = (
    sendUpdates: "all" | "externalOnly" | "none",
    scope?: "single" | "all" | "following",
  ) => {
    if (!pendingEventSave) return;
    const { values, revision, invite = false } = pendingEventSave;
    const settleGuestSave = settleGuestSaveRef.current;
    // Names at most one person in the confirmation, chosen from the attendee delta against the
    // event that was opened, so a save that adds or touches one guest says who it reached instead
    // of "all participants".
    const participantName = guestSaveParticipantName({
      previous: editTarget?.mode === "edit" ? editTarget.event.attendees : [],
      next: values.attendees,
    });
    setPendingEventSave(null);
    setSaveGuestsOpen(false);
    void persistEvent(
      values,
      sendUpdates,
      undefined,
      scope === "all" || scope === "following" ? scope : undefined,
    ).then((saved) => {
      if (!saved) return;
      if (sendUpdates === "none") {
        settleGuestSave(revision);
        return;
      }
      announceGuestSave?.({
        invite,
        sendUpdates,
        ...(participantName ? { participantName } : {}),
      });
      settleGuestSave(revision);
    });
  };

  return {
    saveEvent,
    saveEventAndSendGuestUpdates,
    saveRsvpResponse,
  };
}
