import { useT } from "@agent-native/core/client/i18n";
import { sonnerToast } from "@/components/ui/sonner";
import {
  holdGroupMeetingTitle,
  type CalendarHoldGroup,
} from "@shared/calendar-holds";
import type { CalendarEvent } from "@shared/types";
import {
  IconArrowsMaximize,
  IconCalendarEvent,
  IconTrash,
} from "@tabler/icons-react";
import {
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactElement,
} from "react";

import { useCalendarHoldGroups } from "@/components/calendars/use-calendar-hold-groups";
import {
  DropdownMenu as ContextMenu,
  DropdownMenuContent as ContextMenuContent,
  DropdownMenuItem as ContextMenuItem,
  DropdownMenuTrigger as ContextMenuTrigger,
} from "@/components/house/ActionMenu";
import { useFormDialog } from "@/components/house/dialogs";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { cachedDateTimeFormat, resolveValidTimeZone } from "@/lib/cached-intl";
import { useActionMutation } from "@/lib/calendar-action-hooks";
import { holdDeletePlan } from "@/lib/calendar-hold-events";

import "./CalendarEventContextMenu.css";

const weekdayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const weekdayKeys = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
] as const;

function weekdayInTimeZone(iso: string, timeZone?: string): number {
  const date = new Date(iso);
  if (timeZone) {
    const safeZone = resolveValidTimeZone(timeZone, "");
    if (safeZone) {
      const short = cachedDateTimeFormat("en-US", {
        timeZone: safeZone,
        weekday: "short",
      }).format(date);
      const index = weekdayNames.indexOf(
        short as (typeof weekdayNames)[number],
      );
      if (index >= 0) return index;
    }
  }
  return date.getDay();
}

export type CalendarHoldMenuAction =
  | "convertToEvent"
  | "repeat"
  | "doNotRepeat"
  | "deleteEntire";

export interface CalendarHoldContextMenuProps {
  event: CalendarEvent;
  children: ReactElement;
}

/** A chip drawn from the hold-group store rather than from a calendar provider. */
export function isHoldChip(event: Pick<CalendarEvent, "holdGroupId">) {
  return Boolean(event.holdGroupId);
}

export function CalendarHoldContextMenu({
  event,
  children,
}: CalendarHoldContextMenuProps) {
  const { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } =
    useFormDialog();
  const t = useT();
  const [anchor, setAnchor] = useState<{ x: number; y: number } | null>(null);
  const [repeatOpen, setRepeatOpen] = useState(false);
  const [repeatWeekdays, setRepeatWeekdays] = useState<number[]>([]);
  const [repeatSaving, setRepeatSaving] = useState(false);
  const convertingRef = useRef(false);
  const createdKeyRef = useRef<string | null>(null);
  const mutatingRef = useRef(false);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);
  const { groups, update, remove } = useCalendarHoldGroups();
  const createEvent = useActionMutation("manage-event");
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const hold = groups.find((group) => group.id === event.holdGroupId);
  const recurring = Boolean(
    hold?.isRecurringAvailability || hold?.weekdays?.length,
  );

  const convertToEvent = async (group: CalendarHoldGroup) => {
    if (convertingRef.current) return;
    convertingRef.current = true;
    const title = holdGroupMeetingTitle({
      isRecurringAvailability: group.isRecurringAvailability,
    });
    const key = `${group.id}|${event.startAt}|${event.endAt}`;
    try {
      if (createdKeyRef.current !== key) {
        await createEvent.mutateAsync({
          operation: "create",
          calendarId: group.calendarId,
          title,
          startAt: event.startAt,
          endAt: event.endAt,
          timeZone: group.timeZone,
        });
        createdKeyRef.current = key;
      }
    } catch {
      convertingRef.current = false;
      if (mountedRef.current)
        sonnerToast.error(t("calendarStudio.creatingEventFailed"));
      return;
    }
    const clearCreated = () => {
      createdKeyRef.current = null;
    };
    try {
      const plan =
        Array.isArray(group.timeRanges) && group.timeRanges.length > 0
          ? holdDeletePlan([event], [group])
          : null;
      const weekdays = group.weekdays ?? [];
      const occurrenceWeekday = weekdayInTimeZone(
        event.startAt,
        group.timeZone,
      );
      const partialUpdate =
        weekdays.length > 1
          ? {
              id: group.id,
              weekdays: weekdays.filter((day) => day !== occurrenceWeekday),
            }
          : plan?.updates[0];
      if (partialUpdate) {
        await update(partialUpdate).then(clearCreated, () => {
          if (!mountedRef.current) return;
          sonnerToast.error(t("calendarStudio.availabilityUpdateFailed"), {
            description: t("calendarStudio.holdUpdateFailedDescription"),
          });
        });
      } else {
        await remove(group.id).then(clearCreated, () => {
          if (!mountedRef.current) return;
          sonnerToast.error(t("calendarStudio.availabilityDeletionFailed"), {
            description: t("calendarStudio.holdDeletionFailedDescription"),
          });
        });
      }
    } finally {
      convertingRef.current = false;
    }
  };

  const repeat = async (group: CalendarHoldGroup) => {
    await update({
      id: group.id,
      weekdays: repeatWeekdays,
    });
    if (mountedRef.current) setRepeatOpen(false);
  };

  const doNotRepeat = async (group: CalendarHoldGroup) => {
    await update({
      id: group.id,
      weekdays: [],
    });
  };

  const deleteEntire = async (group: CalendarHoldGroup) => {
    await remove(group.id);
  };

  const openFrom = (
    target: EventTarget | null,
    position: (trigger: HTMLElement) => { x: number; y: number },
  ) => {
    if (!(target instanceof HTMLElement)) return;
    const trigger =
      target.closest<HTMLElement>("button, [role='button']") ?? target;
    returnFocusRef.current = trigger;
    setAnchor(position(trigger));
  };

  const reportFailure = (action: CalendarHoldMenuAction) => {
    if (!mountedRef.current) return;
    if (action === "convertToEvent") {
      sonnerToast.error(t("calendarStudio.creatingEventFailed"));
      return;
    }
    const deleting = action === "deleteEntire";
    sonnerToast.error(
      t(
        deleting
          ? "calendarStudio.availabilityDeletionFailed"
          : "calendarStudio.availabilityUpdateFailed",
      ),
      {
        description: t(
          deleting
            ? "calendarStudio.holdDeletionFailedDescription"
            : "calendarStudio.holdUpdateFailedDescription",
        ),
      },
    );
  };

  const openRepeat = (group: CalendarHoldGroup) => {
    setRepeatWeekdays([weekdayInTimeZone(event.startAt, group.timeZone)]);
    setRepeatOpen(true);
  };

  const saveRepeat = async () => {
    if (!hold) {
      reportFailure("repeat");
      return;
    }
    if (mutatingRef.current) return;
    mutatingRef.current = true;
    setRepeatSaving(true);
    try {
      await repeat(hold);
    } catch {
      reportFailure("repeat");
    } finally {
      mutatingRef.current = false;
      if (mountedRef.current) setRepeatSaving(false);
    }
  };

  const run = (action: Exclude<CalendarHoldMenuAction, "repeat">) => () => {
    if (!hold) {
      reportFailure(action);
      return;
    }
    if (action === "convertToEvent") {
      void convertToEvent(hold);
      return;
    }
    if (mutatingRef.current) return;
    mutatingRef.current = true;
    const operation =
      action === "doNotRepeat" ? doNotRepeat(hold) : deleteEntire(hold);
    void operation
      .catch(() => reportFailure(action))
      .finally(() => {
        mutatingRef.current = false;
      });
  };

  return (
    <ContextMenu
      open={anchor !== null}
      onOpenChange={(open) => {
        if (!open) setAnchor(null);
      }}
    >
      {/* A trigger wrapped around the chip would open the menu on a plain click and swallow
 selection, so the menu anchors to a hidden point at the cursor and opens only on
 right click, like the event menu. */}
      <ContextMenuTrigger
        aria-hidden="true"
        tabIndex={-1}
        style={{
          position: "fixed",
          left: anchor?.x ?? 0,
          top: anchor?.y ?? 0,
          width: 0,
          height: 0,
          padding: 0,
          border: 0,
          opacity: 0,
          pointerEvents: "none",
        }}
      />
      <div
        style={{ display: "contents" }}
        onContextMenu={(click: MouseEvent) => {
          click.preventDefault();
          click.stopPropagation();
          openFrom(click.target, () => ({
            x: click.clientX,
            y: click.clientY,
          }));
        }}
        onKeyDown={(press) => {
          if (
            press.defaultPrevented ||
            (press.key !== "ContextMenu" &&
              !(press.key === "F10" && press.shiftKey))
          ) {
            return;
          }
          press.preventDefault();
          openFrom(press.target, (trigger) => {
            const bounds = trigger.getBoundingClientRect();
            return { x: bounds.left, y: bounds.bottom };
          });
        }}
      >
        {children}
      </div>
      <ContextMenuContent
        className="calendar-event-context-menu calendar-hold-context-menu"
        side="bottom"
        align="start"
        sideOffset={1}
        collisionPadding={8}
        onPointerDown={(click) => click.stopPropagation()}
        onPointerUp={(click) => click.stopPropagation()}
        onClick={(click) => click.stopPropagation()}
        aria-label={hold?.title ?? event.holdGroupTitle ?? event.title}
        onCloseAutoFocus={(close) => {
          close.preventDefault();
          if (returnFocusRef.current?.isConnected) {
            returnFocusRef.current.focus({ preventScroll: true });
          }
        }}
      >
        <ContextMenuItem
          className="calendar-event-context-menu-item"
          title={t(
            recurring
              ? "holdContextMenu.convertToEventRecurringTooltip"
              : "holdContextMenu.convertToEventTooltip",
          )}
          onSelect={run("convertToEvent")}
        >
          <IconCalendarEvent size={16} stroke={1.6} aria-hidden="true" />
          <span>{t("holdContextMenu.convertToEvent")}</span>
        </ContextMenuItem>
        {recurring ? (
          <ContextMenuItem
            className="calendar-event-context-menu-item"
            onSelect={run("doNotRepeat")}
          >
            <span>{t("holdContextMenu.doNotRepeat")}</span>
          </ContextMenuItem>
        ) : (
          <ContextMenuItem
            className="calendar-event-context-menu-item"
            title={t("holdContextMenu.repeatTooltip")}
            onSelect={() => {
              if (hold) openRepeat(hold);
              else reportFailure("repeat");
            }}
          >
            <IconArrowsMaximize size={16} stroke={1.6} aria-hidden="true" />
            <span>{t("holdContextMenu.repeat")}</span>
          </ContextMenuItem>
        )}
        <ContextMenuItem
          className="calendar-event-context-menu-item calendar-event-context-menu-danger"
          onSelect={run("deleteEntire")}
        >
          <IconTrash size={16} stroke={1.6} aria-hidden="true" />
          <span>{t("holdContextMenu.deleteEntire")}</span>
        </ContextMenuItem>
      </ContextMenuContent>
      <Dialog open={repeatOpen} onOpenChange={setRepeatOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("holdContextMenu.repeat")}</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            {weekdayKeys.map((weekday, day) => {
              const key = `calendarStudio.scheduling.weekdays.${weekday}`;
              const checked = repeatWeekdays.includes(day);
              return (
                <label key={weekday} className="flex items-center gap-2">
                  <Checkbox
                    aria-label={t(key)}
                    checked={checked}
                    onCheckedChange={(value) =>
                      setRepeatWeekdays((current) =>
                        value
                          ? [...current, day].sort(
                              (left, right) => left - right,
                            )
                          : current.filter(
                              (selectedDay) => selectedDay !== day,
                            ),
                      )
                    }
                  />
                  <span>{t(key)}</span>
                </label>
              );
            })}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setRepeatOpen(false)}
            >
              {t("calendarStudio.cancel")}
            </Button>
            <Button
              type="button"
              disabled={repeatSaving || repeatWeekdays.length === 0}
              onClick={() => void saveRepeat()}
            >
              {t("calendarStudio.saveChanges")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </ContextMenu>
  );
}
