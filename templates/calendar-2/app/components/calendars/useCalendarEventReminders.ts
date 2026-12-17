import { useT } from "@agent-native/core/client/i18n";
import type { CalendarEvent } from "@shared/types";
import { useCallback, useEffect, useRef } from "react";

import { calendarViewEventIdentity } from "@/components/views/calendar-view-events";
import {
  CALENDAR_REMINDER_LEAD_MINUTES,
  selectDueCalendarReminderTriggers,
  type CalendarReminderDefaults,
  type CalendarReminderEvent,
} from "@/lib/calendar-event-reminders";
import { formatCalendarReminderDetail } from "@/lib/calendar-reminder-detail";

import { calendarDayEventAttention } from "./calendar-day-event-attention";

export interface CalendarNotificationInput {
  eventId: string;
  title: string;
  body: string;
  tag: string;
}

/**
 * Deliver one browser notification. Returns whether it was actually shown so
 * the caller only marks an event delivered when the user can see it.
 */
export type CalendarNotificationFactory = (
  input: CalendarNotificationInput,
) => boolean;

function createBrowserNotificationInstance(
  input: CalendarNotificationInput,
  onClick?: () => void,
): Notification | null {
  if (typeof Notification === "undefined") return null;
  if (Notification.permission !== "granted") return null;
  try {
    const notification = new Notification(input.title, {
      body: input.body,
      tag: input.tag,
    });
    notification.onclick = () => {
      if (typeof window !== "undefined") window.focus?.();
      onClick?.();
      notification.close?.();
    };
    return notification;
  } catch {
    return null;
  }
}

export function useCalendarEventReminders(input: {
  events: readonly CalendarReminderEvent[];
  now: Date;
  leadMinutes?: number;
  calendarDefaultReminders?: CalendarReminderDefaults | undefined;
  /** The zone the event's when is shown in. Defaults to the browser's zone. */
  timeZone?: string | undefined;
  format24HourTime?: boolean | undefined;
  notify?: CalendarNotificationFactory | undefined;
  onSelectEvent?: ((eventId: string) => void) | undefined;
  /**
 * Play the configured notification sound. Called once per run in which at
 * least one reminder was actually shown, matching the production behaviour of
 * one sound per notification-window appearance. A refusal is silent.
 */
  playSound?: (() => void) | undefined;
}) {
  const t = useT();
  const delivered = useRef(new Set<string>());
  const reminderClock = useRef<{ now: Date; previousCheck?: Date }>({
    now: input.now,
  });
  const activeNotifications = useRef(
    new Map<string, { notification: Notification; endAtMs: number }>(),
  );
  const notifyRef = useRef<CalendarNotificationFactory | undefined>(
    input.notify,
  );
  notifyRef.current = input.notify;
  const onSelectEventRef = useRef<((eventId: string) => void) | undefined>(
    input.onSelectEvent,
  );
  onSelectEventRef.current = input.onSelectEvent;
  const playSoundRef = useRef<(() => void) | undefined>(input.playSound);
  playSoundRef.current = input.playSound;
  const leadMinutes = input.leadMinutes ?? CALENDAR_REMINDER_LEAD_MINUTES;

  const run = useCallback(() => {
    const nowMs = input.now.getTime();
    if (reminderClock.current.now.getTime() !== nowMs) {
      reminderClock.current = {
        now: input.now,
        previousCheck: reminderClock.current.now,
      };
    }
    for (const [eventId, entry] of activeNotifications.current.entries()) {
      if (Number.isFinite(entry.endAtMs) && nowMs >= entry.endAtMs) {
        entry.notification.close?.();
        activeNotifications.current.delete(eventId);
      }
    }

    const reminders = selectDueCalendarReminderTriggers({
      events: input.events,
      now: input.now,
      previousCheck: reminderClock.current.previousCheck,
      delivered: delivered.current,
      leadMinutes,
      calendarDefaultReminders: input.calendarDefaultReminders,
    });

    let deliveredAny = false;
    for (const reminder of reminders) {
      const reminderEvent = input.events.find(
        (event) => event.id === reminder.eventId,
      );
      const attention =
        reminderEvent && calendarDayEventAttention(reminderEvent)
          ? "⚠\u2009"
          : "";
      const notificationInput: CalendarNotificationInput = {
        eventId: reminder.eventId,
        title: `${attention}${reminder.title.trim() || t("calendarStudio.untitledEvent")}`,
        body: reminderEvent
          ? formatCalendarReminderDetail(
              reminderEvent,
              input.now,
              input.timeZone ??
                Intl.DateTimeFormat().resolvedOptions().timeZone,
              input.format24HourTime ?? false,
            )
          : "",
        tag: `calendar-reminder-${reminder.eventId}`,
      };

      let deliveredNow = false;
      if (notifyRef.current) {
        deliveredNow = notifyRef.current(notificationInput);
      } else {
        const instance = createBrowserNotificationInstance(
          notificationInput,
          () => onSelectEventRef.current?.(reminder.eventId),
        );
        if (instance) {
          deliveredNow = true;
          const endAtMs = reminderEvent
            ? Date.parse(reminderEvent.endAt)
            : Number.NaN;
          activeNotifications.current.set(reminder.eventId, {
            notification: instance,
            endAtMs,
          });
        }
      }

      if (deliveredNow) {
        for (const key of reminder.deliveryKeys) delivered.current.add(key);
        deliveredAny = true;
      }
    }
    if (deliveredAny) playSoundRef.current?.();
  }, [
    input.events,
    input.now,
    input.timeZone,
    input.format24HourTime,
    leadMinutes,
    input.calendarDefaultReminders,
    t,
  ]);

  useEffect(() => {
    run();
  }, [run]);
}

type CalendarEventInviteSnapshot = {
  responseStatus: CalendarEvent["responseStatus"];
  revision: string;
};

function calendarEventInviteResponseStatus(event: CalendarEvent) {
  return (
    event.attendees?.find((attendee) => attendee.self)?.responseStatus ??
    event.responseStatus
  );
}

function calendarEventInviteRevision(event: CalendarEvent) {
  const attendees = event.attendees
    ?.map((attendee) => [
      attendee.email.toLowerCase(),
      attendee.displayName,
      attendee.optional,
      attendee.organizer,
      attendee.resource,
    ])
    .sort((left, right) => String(left[0]).localeCompare(String(right[0])));
  return JSON.stringify({
    title: event.title,
    startAt: event.startAt,
    endAt: event.endAt,
    allDay: event.allDay,
    location: event.location,
    description: event.description,
    status: event.status,
    organizerEmail: event.organizerEmail,
    organizerDisplayName: event.organizerDisplayName,
    hangoutLink: event.hangoutLink,
    conferenceData: event.conferenceData,
    attendees,
  });
}

function calendarEventInviteSnapshot(
  event: CalendarEvent,
): CalendarEventInviteSnapshot {
  return {
    responseStatus: calendarEventInviteResponseStatus(event),
    revision: calendarEventInviteRevision(event),
  };
}

function hasAnsweredCalendarEventInvite(
  responseStatus: CalendarEvent["responseStatus"],
) {
  return (
    responseStatus === "accepted" ||
    responseStatus === "declined" ||
    responseStatus === "tentative"
  );
}

export function useCalendarEventInviteNotifications(input: {
  events: readonly CalendarEvent[];
  enabled: boolean;
  ready: boolean;
  rangeKey: string;
  now: Date;
  timeZone?: string | undefined;
  format24HourTime?: boolean | undefined;
  onSelectEvent?: ((eventId: string) => void) | undefined;
}) {
  const t = useT();
  const previous = useRef<{
    rangeKey: string;
    events: Map<string, CalendarEventInviteSnapshot>;
  } | null>(null);
  const onSelectEventRef = useRef<((eventId: string) => void) | undefined>(
    input.onSelectEvent,
  );
  onSelectEventRef.current = input.onSelectEvent;

  useEffect(() => {
    if (!input.enabled) {
      previous.current = null;
      return;
    }
    if (!input.ready) return;

    const current = new Map<
      string,
      { event: CalendarEvent; snapshot: CalendarEventInviteSnapshot }
    >();
    for (const event of input.events) {
      const identity = calendarViewEventIdentity(event);
      const currentEvent = current.get(identity)?.event;
      if (
        !currentEvent ||
        (currentEvent.organizerSelf === true && event.organizerSelf !== true)
      ) {
        current.set(identity, {
          event,
          snapshot: calendarEventInviteSnapshot(event),
        });
      }
    }
    const prior = previous.current;
    previous.current = {
      rangeKey: input.rangeKey,
      events: new Map(
        [...current].map(([identity, entry]) => [identity, entry.snapshot]),
      ),
    };
    if (!prior || prior.rangeKey !== input.rangeKey) return;

    for (const [identity, { event, snapshot: nextEvent }] of current) {
      if (event.organizerSelf === true) continue;
      const responseStatus = calendarEventInviteResponseStatus(event);
      if (!responseStatus) continue;
      const priorEvent = prior.events.get(identity);

      const isNewInvite =
        responseStatus === "needsAction" &&
        priorEvent?.responseStatus !== "needsAction";
      const isAnsweredInviteUpdate =
        priorEvent !== undefined &&
        hasAnsweredCalendarEventInvite(priorEvent.responseStatus) &&
        nextEvent.revision !== priorEvent.revision;
      if (!isNewInvite && !isAnsweredInviteUpdate) continue;

      const notificationInput: CalendarNotificationInput = {
        eventId: event.id,
        title: event.title.trim() || t("calendarStudio.untitledEvent"),
        body: formatCalendarReminderDetail(
          event,
          input.now,
          input.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
          input.format24HourTime ?? false,
        ),
        tag: `calendar-event-invite-${event.id}`,
      };
      createBrowserNotificationInstance(notificationInput, () => {
        onSelectEventRef.current?.(event.id);
      });
    }
  }, [
    input.enabled,
    input.ready,
    input.rangeKey,
    input.events,
    input.now,
    input.timeZone,
    input.format24HourTime,
    t,
  ]);
}
