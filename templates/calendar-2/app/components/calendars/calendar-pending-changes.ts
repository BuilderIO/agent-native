import type { CalendarEvent, CalendarEventReminder } from "@shared/types";

import type { EventEditorValues } from "@/components/calendar-event-helpers";

import type { CalendarInlineUpdate } from "./calendar-inline-save";
import {
  meetingProviderName,
  nativeConferenceVideoUrl,
} from "./shortcut-meeting";

/**
 * A normalized view of the values a pending-change row compares. The editor
 * holds `EventEditorValues`, the calendar holds `CalendarEvent`; both are
 * reduced to this shape before diffing so the builder stays pure and testable.
 */
export type PendingChangeSnapshot = {
  title: string;
  startAt: string;
  endAt: string;
  allDay: boolean;
  location: string;
  description: string;
  startTimeZone?: string | undefined;
  recurrence?: string[] | undefined;
  transparency?: string | undefined;
  visibility?: string | undefined;
  responseStatus?: string | undefined;
  colorId?: string | null | undefined;
  conferenceProvider?: string | undefined;
  conferenceUrl?: string | undefined;
  reminders?: CalendarEventReminder[] | undefined;
  remindersUseDefault?: boolean | undefined;
  attachments?: Array<{ title: string }> | undefined;
};

export type PendingChangeRow = {
  /** Stable identity for tests and React keys. */
  key: string;
  /**
 * Resolved label from the per-field descriptors.
 */
  label: string;
  /** The value before the edit; `added` decides whether it is the placeholder. */
  previous: string | null;
  /** The value the edit would commit. */
  current: string | null;
  /** The field did not exist before, so `previous` is the "Added" placeholder. */
  added: boolean;
};

/**
 * Labels and value formatters the dialog supplies. Keeping them out of the
 * builder lets the rows be diffed without React and formatted with the user's
 * locale, 24-hour setting, time zone and color catalog.
 */
export type PendingChangesCopy = {
  added: string;
  changed: string;
  yes: string;
  no: string;
  free: string;
  busy: string;
  labels: {
    title: string;
    time: string;
    start: string;
    end: string;
    allDay: string;
    timeZone: string;
    location: string;
    description: string;
    repeat: string;
    conferencing: string;
    reminders: string;
    visibility: string;
    freeBusy: string;
    responseStatus: string;
    color: string;
    attachments: string;
  };
  formatTimeRange: (
    startAt: string,
    endAt: string,
    allDay: boolean,
    reference?: { startAt: string; endAt: string },
  ) => string;
  formatTimePoint: (
    iso: string,
    allDay: boolean,
    reference?: { iso: string; exclusiveEnd?: boolean },
  ) => string;
  formatRecurrence: (
    recurrence: string[] | undefined,
    startAt?: string,
  ) => string;
  formatReminders: (
    reminders: CalendarEventReminder[] | undefined,
    useDefault: boolean | undefined,
  ) => string;
  formatVisibility: (visibility: string | undefined) => string;
  formatResponseStatus: (status: string | undefined) => string;
  formatColor: (colorId: string | null | undefined) => string;
  formatAttachmentTitle: (title: string) => string;
  formatAttachmentCount: (count: number) => string;
};

export function pendingChangeSnapshotFromEvent(
  event: CalendarEvent,
): PendingChangeSnapshot {
  const conferenceUrl = nativeConferenceVideoUrl(event);
  const conferenceProvider =
    event.conferenceData?.conferenceSolution?.name ??
    (conferenceUrl
      ? (meetingProviderName(conferenceUrl) ?? "Custom conferencing")
      : undefined);
  return {
    // Normalize optional event fields so an absent value and an empty editor
    // value compare equal instead of registering as a change.
    // An untitled event carries a display placeholder in `title`; it is not a value to diff.
    title: event.titleMissing ? "" : (event.title ?? ""),
    startAt: event.startAt,
    endAt: event.endAt,
    allDay: event.allDay,
    location: event.location ?? "",
    description: event.description ?? "",
    startTimeZone: event.startTimeZone,
    recurrence: event.recurrence,
    transparency: event.transparency,
    visibility: event.visibility,
    responseStatus: event.attendees?.find((attendee) => attendee.self)
      ?.responseStatus,
    colorId: event.colorId,
    conferenceProvider,
    conferenceUrl,
    reminders: event.reminders,
    remindersUseDefault: event.remindersUseDefault,
    attachments: event.attachments?.map((attachment) => ({
      title: attachment.title ?? "",
    })),
  };
}

/**
 * Reduces the editor's pending values to the same shape as an event snapshot so
 * the confirmation dialog can diff the edit against the event it started from.
 */
export function pendingChangeSnapshotFromEditorValues(
  values: EventEditorValues,
  options: {
    selfEmail?: string | null;
    /**
 * The event snapshot the edit started from. The editor only submits the
 * Google fields the user actually touched, so an absent field means
 * "unchanged", not "cleared"; absent fields fall back to this snapshot.
 */
    base?: PendingChangeSnapshot;
  } = {},
): PendingChangeSnapshot {
  const base = options.base;
  const selfResponseStatus = options.selfEmail
    ? values.attendees?.find(
        (attendee) =>
          attendee.email.toLowerCase() === options.selfEmail?.toLowerCase(),
      )?.responseStatus
    : undefined;
  return {
    title: values.titleChanged === false && base ? base.title : values.title,
    startAt: values.startAt,
    endAt: values.endAt,
    allDay: values.allDay,
    location:
      values.locationChanged === false && base
        ? base.location
        : values.location,
    description:
      values.descriptionChanged === false && base
        ? base.description
        : values.description,
    startTimeZone: values.timeZone ?? base?.startTimeZone,
    recurrence:
      values.recurrence !== undefined ? values.recurrence : base?.recurrence,
    transparency:
      values.transparency !== undefined
        ? values.transparency
        : base?.transparency,
    visibility:
      values.visibility !== undefined ? values.visibility : base?.visibility,
    responseStatus: selfResponseStatus ?? base?.responseStatus,
    colorId: values.colorId !== undefined ? values.colorId : base?.colorId,
    // The editor only emits `conferenceAction` when conferencing changed, so an
    // absent action means "keep the current provider" rather than "remove it".
    conferenceProvider:
      values.customConferenceUrl !== undefined
        ? (values.customConferenceName ?? "Custom conferencing")
        : values.conferenceAction === "create_google_meet"
          ? "Google Meet"
          : values.conferenceAction === "remove"
            ? undefined
            : base?.conferenceProvider,
    conferenceUrl:
      values.customConferenceUrl !== undefined
        ? values.customConferenceUrl
        : values.conferenceAction === "create_google_meet"
          ? base?.conferenceProvider === "Google Meet"
            ? base.conferenceUrl
            : undefined
          : values.conferenceAction === "remove"
            ? undefined
            : base?.conferenceUrl,
    reminders:
      values.reminders !== undefined ? values.reminders : base?.reminders,
    remindersUseDefault:
      values.remindersUseDefault !== undefined
        ? values.remindersUseDefault
        : base?.remindersUseDefault,
    attachments:
      values.attachments !== undefined ? values.attachments : base?.attachments,
  };
}

export function pendingChangeSnapshotFromInlineUpdate(
  event: CalendarEvent,
  fields: CalendarInlineUpdate,
): PendingChangeSnapshot {
  const base = pendingChangeSnapshotFromEvent(event);
  return {
    ...base,
    title: fields.title !== undefined ? fields.title : base.title,
    description:
      fields.description !== undefined ? fields.description : base.description,
    attachments:
      fields.attachments !== undefined
        ? fields.attachments.map((attachment) => ({
            title: attachment.title ?? "",
          }))
        : base.attachments,
  };
}

function milliseconds(value: string): number | null {
  const parsed = new Date(value).getTime();
  return Number.isNaN(parsed) ? null : parsed;
}

function changedText(left: string, right: string): boolean {
  return left !== right;
}

/**
 * Strips HTML for a diff row, turning line breaks into spaces.
 */
export function pendingChangePlainText(value: string): string {
  return value
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Whether the only edited fields are ones that commit without emailing anyone: reminders, color,
 * free/busy, visibility, and response-status-only updates. Those changes must not raise the "send
 * an update?" confirmation, so the save controller uses this to keep them silent.
 * `calendarId`/`extendedProperties` are not modelled by the snapshot.
 */
export function pendingChangeIsNoEmailOnly(
  previous: PendingChangeSnapshot,
  next: PendingChangeSnapshot,
): boolean {
  const emailWorthy =
    changedText(previous.title, next.title) ||
    milliseconds(previous.startAt) !== milliseconds(next.startAt) ||
    milliseconds(previous.endAt) !== milliseconds(next.endAt) ||
    previous.allDay !== next.allDay ||
    changedText(previous.location, next.location) ||
    changedText(
      pendingChangePlainText(previous.description),
      pendingChangePlainText(next.description),
    ) ||
    changedText(
      (previous.recurrence ?? []).join("\n"),
      (next.recurrence ?? []).join("\n"),
    ) ||
    changedText(
      previous.conferenceProvider ?? "",
      next.conferenceProvider ?? "",
    ) ||
    changedText(previous.conferenceUrl ?? "", next.conferenceUrl ?? "") ||
    changedText(
      (previous.attachments ?? []).map((item) => item.title).join("\n"),
      (next.attachments ?? []).map((item) => item.title).join("\n"),
    ) ||
    (previous.attachments?.length ?? 0) !== (next.attachments?.length ?? 0);
  return !emailWorthy;
}

export function pendingChangeNeedsRecurringScope(
  previous: PendingChangeSnapshot,
  next: PendingChangeSnapshot,
): boolean {
  return (
    !pendingChangeIsNoEmailOnly(previous, next) ||
    // The editor always submits its zone; an event without its own zone has nothing to compare.
    (previous.startTimeZone !== undefined &&
      changedText(previous.startTimeZone, next.startTimeZone ?? "")) ||
    changedText(previous.transparency ?? "", next.transparency ?? "") ||
    changedText(previous.visibility ?? "", next.visibility ?? "") ||
    changedText(previous.colorId ?? "", next.colorId ?? "") ||
    previous.remindersUseDefault !== next.remindersUseDefault ||
    JSON.stringify(previous.reminders ?? []) !==
      JSON.stringify(next.reminders ?? [])
  );
}

/**
 * Whether the only thing the edit changes is the reader's own response status. Used to ask where
 * the answer applies and to offer the organizer a note before committing.
 */
export function pendingChangeIsOnlyUpdatedResponse(
  previous: PendingChangeSnapshot,
  next: PendingChangeSnapshot,
): boolean {
  return (
    changedText(previous.responseStatus ?? "", next.responseStatus ?? "") &&
    pendingChangeIsNoEmailOnly(previous, next)
  );
}

/**
 * Whether the edit clears a recurrence the event previously had. Used to warn that committing the
 * save deletes every event in the series except the one being edited.
 */
export function pendingChangeRemovesRecurrence(
  previous: PendingChangeSnapshot,
  next: PendingChangeSnapshot,
): boolean {
  return (
    (previous.recurrence?.length ?? 0) > 0 &&
    (next.recurrence?.length ?? 0) === 0
  );
}

function attachmentsValue(
  attachments: Array<{ title: string }> | undefined,
  copy: PendingChangesCopy,
): { value: string | null; added: boolean } {
  const list = attachments ?? [];
  if (list.length === 0) return { value: null, added: true };
  if (list.length === 1) {
    return {
      value: copy.formatAttachmentTitle(list[0]?.title ?? ""),
      added: false,
    };
  }
  return { value: copy.formatAttachmentCount(list.length), added: false };
}

/**
 * Builds the "Pending changes" rows the confirmation dialog shows, in the
 * source's order: title first, then the time rows, all-day, time zone, and the
 * remaining fields. Only fields that actually changed produce a row.
 */
export function buildPendingChangeRows(
  previous: PendingChangeSnapshot,
  next: PendingChangeSnapshot,
  copy: PendingChangesCopy,
): PendingChangeRow[] {
  const rows: PendingChangeRow[] = [];
  const added = (value: string | undefined) =>
    value && value.length > 0 ? value : null;

  if (changedText(previous.title, next.title)) {
    rows.push({
      key: "title",
      label: copy.labels.title,
      previous: added(previous.title) ?? copy.added,
      current: next.title,
      added: !added(previous.title),
    });
  }

  const startChanged =
    milliseconds(previous.startAt) !== milliseconds(next.startAt);
  const endChanged = milliseconds(previous.endAt) !== milliseconds(next.endAt);
  if (startChanged && endChanged) {
    rows.push({
      key: "time",
      label: copy.labels.time,
      previous: copy.formatTimeRange(
        previous.startAt,
        previous.endAt,
        previous.allDay,
        { startAt: next.startAt, endAt: next.endAt },
      ),
      current: copy.formatTimeRange(next.startAt, next.endAt, next.allDay, {
        startAt: previous.startAt,
        endAt: previous.endAt,
      }),
      added: false,
    });
  } else if (startChanged) {
    rows.push({
      key: "start",
      label: copy.labels.start,
      previous: copy.formatTimePoint(previous.startAt, previous.allDay, {
        iso: next.startAt,
      }),
      current: copy.formatTimePoint(next.startAt, next.allDay, {
        iso: next.startAt,
      }),
      added: false,
    });
  } else if (endChanged) {
    rows.push({
      key: "end",
      label: copy.labels.end,
      previous: copy.formatTimePoint(previous.endAt, previous.allDay, {
        iso: next.endAt,
        exclusiveEnd: true,
      }),
      current: copy.formatTimePoint(next.endAt, next.allDay, {
        iso: next.endAt,
        exclusiveEnd: true,
      }),
      added: false,
    });
  }

  if (previous.allDay !== next.allDay) {
    rows.push({
      key: "allDay",
      label: copy.labels.allDay,
      previous: previous.allDay ? copy.yes : copy.no,
      current: next.allDay ? copy.yes : copy.no,
      added: false,
    });
  }

  if (
    (startChanged || endChanged) &&
    changedText(previous.startTimeZone ?? "", next.startTimeZone ?? "")
  ) {
    const hadZone = Boolean(previous.startTimeZone);
    rows.push({
      key: "timeZone",
      label: copy.labels.timeZone,
      previous: hadZone ? (previous.startTimeZone ?? null) : copy.added,
      current: next.startTimeZone ?? null,
      added: !hadZone,
    });
  }

  if (changedText(previous.location, next.location)) {
    const hadLocation = previous.location.length > 0;
    rows.push({
      key: "location",
      label: copy.labels.location,
      previous: hadLocation ? previous.location : copy.added,
      current: next.location,
      added: !hadLocation,
    });
  }

  const previousDescription = pendingChangePlainText(previous.description);
  const nextDescription = pendingChangePlainText(next.description);
  if (changedText(previousDescription, nextDescription)) {
    const hadDescription = previousDescription.length > 0;
    rows.push({
      key: "description",
      label: copy.labels.description,
      previous: hadDescription ? previousDescription : copy.added,
      current: nextDescription,
      added: !hadDescription,
    });
  }

  const previousRecurrence = (previous.recurrence ?? []).join("\n");
  const nextRecurrence = (next.recurrence ?? []).join("\n");
  if (changedText(previousRecurrence, nextRecurrence)) {
    const hadRecurrence = previousRecurrence.length > 0;
    rows.push({
      key: "repeat",
      label: copy.labels.repeat,
      previous: hadRecurrence
        ? copy.formatRecurrence(previous.recurrence, previous.startAt)
        : copy.added,
      current: copy.formatRecurrence(next.recurrence, next.startAt),
      added: !hadRecurrence,
    });
  }

  const conferenceProviderChanged = changedText(
    previous.conferenceProvider ?? "",
    next.conferenceProvider ?? "",
  );
  const conferenceUrlChanged = changedText(
    previous.conferenceUrl ?? "",
    next.conferenceUrl ?? "",
  );
  if (conferenceProviderChanged || conferenceUrlChanged) {
    const hadConference = Boolean(
      previous.conferenceProvider || previous.conferenceUrl,
    );
    rows.push({
      key: "conferencing",
      label: copy.labels.conferencing,
      previous: hadConference
        ? conferenceProviderChanged
          ? (previous.conferenceProvider ?? previous.conferenceUrl ?? null)
          : (previous.conferenceUrl ?? previous.conferenceProvider ?? null)
        : copy.added,
      current: conferenceProviderChanged
        ? (next.conferenceProvider ?? next.conferenceUrl ?? null)
        : (next.conferenceUrl ?? next.conferenceProvider ?? null),
      added: !hadConference,
    });
  }

  const previousReminders = copy.formatReminders(
    previous.reminders,
    previous.remindersUseDefault,
  );
  const nextReminders = copy.formatReminders(
    next.reminders,
    next.remindersUseDefault,
  );
  if (changedText(previousReminders, nextReminders)) {
    const hadReminders = previousReminders.length > 0;
    rows.push({
      key: "reminders",
      label: copy.labels.reminders,
      previous: hadReminders ? previousReminders : copy.added,
      current: nextReminders,
      added: !hadReminders,
    });
  }

  if (changedText(previous.visibility ?? "", next.visibility ?? "")) {
    const hadVisibility = Boolean(previous.visibility);
    rows.push({
      key: "visibility",
      label: copy.labels.visibility,
      previous: hadVisibility
        ? copy.formatVisibility(previous.visibility)
        : copy.added,
      current: copy.formatVisibility(next.visibility),
      added: !hadVisibility,
    });
  }

  if (changedText(previous.transparency ?? "", next.transparency ?? "")) {
    const previousFree = previous.transparency === "transparent";
    const nextFree = next.transparency === "transparent";
    rows.push({
      key: "freeBusy",
      label: copy.labels.freeBusy,
      previous: previousFree ? copy.free : copy.busy,
      current: nextFree ? copy.free : copy.busy,
      added: false,
    });
  }

  if (changedText(previous.responseStatus ?? "", next.responseStatus ?? "")) {
    const hadStatus = Boolean(previous.responseStatus);
    rows.push({
      key: "responseStatus",
      label: copy.labels.responseStatus,
      previous: hadStatus
        ? copy.formatResponseStatus(previous.responseStatus)
        : copy.added,
      current: copy.formatResponseStatus(next.responseStatus),
      added: !hadStatus,
    });
  }

  if (changedText(previous.colorId ?? "", next.colorId ?? "")) {
    const hadColor = Boolean(previous.colorId);
    rows.push({
      key: "color",
      label: copy.labels.color,
      previous: hadColor ? copy.formatColor(previous.colorId) : copy.added,
      current: copy.formatColor(next.colorId),
      added: !hadColor,
    });
  }

  const previousAttachments = attachmentsValue(previous.attachments, copy);
  const nextAttachments = attachmentsValue(next.attachments, copy);
  if (
    changedText(
      previous.attachments?.map((item) => item.title).join("\n") ?? "",
      next.attachments?.map((item) => item.title).join("\n") ?? "",
    ) ||
    (previous.attachments?.length ?? 0) !== (next.attachments?.length ?? 0)
  ) {
    rows.push({
      key: "attachments",
      label: copy.labels.attachments,
      previous: previousAttachments.value,
      current: nextAttachments.value,
      added: previousAttachments.added && !nextAttachments.added,
    });
  }

  return rows;
}

/**
 * Whether the edit changes nothing besides the repeat rule, the occurrence's times and its zone:
 * all a This and following split can carry. Anything else would be lost by the split, so the
 * following choice is withheld rather than dropping it.
 */
export function pendingChangeIsOnlySeriesRule(
  previous: PendingChangeSnapshot,
  next: PendingChangeSnapshot,
): boolean {
  return (
    previous.allDay === next.allDay &&
    changedText(previous.responseStatus ?? "", next.responseStatus ?? "") ===
      false &&
    !pendingChangeNeedsRecurringScope(previous, {
      ...next,
      recurrence: previous.recurrence,
      startAt: previous.startAt,
      endAt: previous.endAt,
      startTimeZone: previous.startTimeZone,
    })
  );
}
