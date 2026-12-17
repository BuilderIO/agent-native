import {
  actionErrorMessage,
  actionErrorCode,
  type KeepaliveActionCallResult,
} from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { sonnerToast } from "@/components/ui/sonner";
import { EVENT_TITLE_CONFLICT_CODE } from "@shared/event-title";
import type { CalendarEvent } from "@shared/types";
import type { Dispatch, RefObject, SetStateAction } from "react";

import { invalidatePersistedCalendarEventWindows } from "@/lib/calendar-event-persistence";
import { isCalendarSessionError } from "@/lib/calendar-event-read-retry";
import { warnCalendarOfflineSave } from "@/lib/calendar-offline-save-warning";

import {
  calendarEventDeletionToastBody,
  calendarEventDeletionToastTitle,
  type EventDeletionNotice,
} from "./calendar-event-deletion-copy";
import { calendarEventDeletionBlockedToast } from "./calendar-event-refusal-copy";

export {
  calendarEventDeletionToastBody,
  calendarEventDeletionToastTitle,
} from "./calendar-event-deletion-copy";
export type { EventDeletionNotice } from "./calendar-event-deletion-copy";
export { calendarEventDeletionBlockedToast } from "./calendar-event-refusal-copy";

export type CalendarEventScope = "single" | "all" | "following";
export type CalendarSeriesScope = Exclude<CalendarEventScope, "single">;

export function seriesScopeOf(
  scope: CalendarEventScope | undefined,
): CalendarSeriesScope | undefined {
  return scope === "all" || scope === "following" ? scope : undefined;
}

export type PendingEventDeletion = {
  token: number;
  recurrenceScope?: "all" | "following";
  events: CalendarEvent[];
  stagedEventIdsByEventId?: Map<string, string[]>;
  sendUpdates?: EventDeletionNotice | undefined;
  /** A cut removes the events after copying them; its toast says "cut". */
  verb?: "cut" | undefined;
  toastId?: string | number;
};

export type PendingEventDeletions = {
  operations: Map<number, PendingEventDeletion>;
  markers: Map<string, number>;
  detachEscape: (() => void) | null;
};

const UNDO_TOAST_DURATION_MS = 5000;
const undoToastHovered = () =>
  typeof document !== "undefined" &&
  document.querySelector("[data-sonner-toaster]:hover") !== null;
const OVERLAY_SELECTOR =
  '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], [data-radix-popper-content-wrapper]';

export const isCalendarEventTitleConflict = (error: unknown) =>
  actionErrorCode(error) === EVENT_TITLE_CONFLICT_CODE;

export function calendarEventWriteErrorMessage(
  error: unknown,
  translate: ReturnType<typeof useT>,
): string | undefined {
  if (isCalendarSessionError(error))
    return translate("calendarStudio.sessionEndedSignIn");
  if (isCalendarEventTitleConflict(error))
    return translate("calendarStudio.eventTitleConflict");
  const code = actionErrorCode(error);
  if (code === "google_calendar_series_cut_unsupported")
    return translate("calendarStudio.seriesCutUnavailable");
  if (
    code === "google_calendar_series_delete_unverified" ||
    code === "google_calendar_series_delete_scope_required" ||
    code === "calendar_series_delete_unsupported"
  )
    return translate("calendarStudio.deleteSeriesUnverified");
  return actionErrorMessage(error);
}

/** One entry per event from manage-event's batch delete; a failed entry carries its own error. */
export type BatchDeleteEntry =
  | ({ ok: true; eventId: string } & Record<string, unknown>)
  | { ok: false; eventId: string; error: { message: string; code?: string } };
export type BatchDeleteInput = {
  operation: "delete";
  eventIds: string[];
  sendUpdates?: EventDeletionNotice;
  recurrenceScope?: "all" | "following";
};
export type BatchDeleteResult = { results: BatchDeleteEntry[] };

export function createCalendarEventDeletionController({
  pending,
  sequence,
  canWrite,
  deleteEvent,
  deleteEvents,
  deleteEventOnLeave,
  resolveStagedEventIds,
  setPendingDeleteEventIds,
  setMutationError,
  translate,
  onDeleted,
  onLeaveSuccess,
  onLeaveFailure,
  onStaged,
  onUndone,
}: {
  pending: RefObject<PendingEventDeletions>;
  sequence: RefObject<number>;
  canWrite: (event: CalendarEvent) => boolean;
  deleteEvent: (
    eventId: string,
    sendUpdates?: EventDeletionNotice,
    recurrenceScope?: "all" | "following",
  ) => Promise<unknown>;
  /** Deletes several events in one write; resolves with one entry per event. */
  deleteEvents?: (
    eventIds: string[],
    sendUpdates?: EventDeletionNotice,
    recurrenceScope?: "all" | "following",
  ) => Promise<BatchDeleteResult>;
  /**
 * Sends the same deletion as the page goes away. The request must survive
 * unload, or a staged deletion is lost with the document.
 */
  deleteEventOnLeave?: (
    eventId: string,
    sendUpdates?: EventDeletionNotice,
    recurrenceScope?: "all" | "following",
  ) => KeepaliveActionCallResult<unknown>;
  resolveStagedEventIds?: (
    events: CalendarEvent[],
    recurrenceScope?: "all" | "following",
  ) => string[];
  setPendingDeleteEventIds: Dispatch<SetStateAction<Set<string>>>;
  setMutationError: Dispatch<SetStateAction<string | null>>;
  translate: ReturnType<typeof useT>;
  onDeleted: (event: CalendarEvent, result?: unknown) => void;
  onLeaveSuccess?: (
    event: CalendarEvent,
    result: unknown,
    sendUpdates?: EventDeletionNotice,
    recurrenceScope?: CalendarSeriesScope,
  ) => void;
  onLeaveFailure?: (
    event: CalendarEvent,
    error: unknown,
    stagedEventIds: string[],
  ) => void;
  /** Runs when a deletion is staged; the caller deselects to the zero state. */
  onStaged?: (events: CalendarEvent[], stagedEventIds?: string[]) => void;
  /** Runs when Undo reverts a staged deletion; the caller navigates back to the event. */
  onUndone?: (events: CalendarEvent[]) => void;
}) {
  const releaseEscape = () => {
    if (pending.current.operations.size) return;
    pending.current.detachEscape?.();
    pending.current.detachEscape = null;
  };
  const latest = () => {
    let current: PendingEventDeletion | undefined;
    for (const operation of pending.current.operations.values())
      current = operation;
    return current;
  };
  const clearPendingEvent = (
    event: CalendarEvent,
    current?: PendingEventDeletion,
  ) => {
    const stagedIds = current?.stagedEventIdsByEventId?.get(event.id) ?? [
      event.id,
    ];
    const removed: string[] = [];
    for (const id of stagedIds) {
      const count = pending.current.markers.get(id) ?? 0;
      if (count > 1) {
        pending.current.markers.set(id, count - 1);
        continue;
      }
      pending.current.markers.delete(id);
      removed.push(id);
    }
    if (!removed.length) return;
    setPendingDeleteEventIds((ids) => {
      const next = new Set(ids);
      for (const id of removed) next.delete(id);
      return next;
    });
  };
  const commit = (token: number) => {
    const current = pending.current.operations.get(token);
    if (!current) return;
    pending.current.operations.delete(token);
    releaseEscape();
    const failureToastIds = new Map<string, string | number>();
    const failureToastId = (target: CalendarEvent) => {
      const existing = failureToastIds.get(target.id);
      if (existing !== undefined) return existing;
      const id = `calendar-delete-failed-${current.token}-${target.id}`;
      failureToastIds.set(target.id, id);
      return id;
    };
    const retry = (event: CalendarEvent) => {
      try {
        const attempt = current.recurrenceScope
          ? deleteEvent(event.id, current.sendUpdates, current.recurrenceScope)
          : deleteEvent(event.id, current.sendUpdates);
        void attempt
          .then((result) => {
            sonnerToast.dismiss(failureToastId(event));
            settle(event, result);
          })
          .catch((error: unknown) => reportFailure(event, error));
      } catch (error) {
        reportFailure(event, error);
      }
    };
    const reportFailure = (event: CalendarEvent, error: unknown) => {
      const message =
        calendarEventWriteErrorMessage(error, translate) ??
        translate("calendarStudio.unableToDeleteEvent");
      clearPendingEvent(event, current);
      setMutationError(message);
      sonnerToast.error(translate("calendarStudio.deletingEventFailed"), {
        id: failureToastId(event),
        description: message,
        duration: Number.POSITIVE_INFINITY,
        closeButton: true,
        action: {
          label: translate("calendarStudio.retry"),
          onClick: () => retry(event),
        },
      });
    };
    const settle = (event: CalendarEvent, result: unknown) => {
      try {
        if (current.recurrenceScope) onDeleted(event, result);
        else onDeleted(event);
      } catch (error) {
        console.error("calendar delete settle callback failed", error);
      } finally {
        clearPendingEvent(event, current);
      }
    };
    const writable: CalendarEvent[] = [];
    for (const event of current.events) {
      if (!canWrite(event)) {
        clearPendingEvent(event, current);
        setMutationError(translate("calendarStudio.changeFailed"));
        continue;
      }
      writable.push(event);
    }
    if (deleteEvents && writable.length > 1) {
      void deleteEvents(
        writable.map((event) => event.id),
        current.sendUpdates,
        current.recurrenceScope,
      )
        .then(({ results }) => {
          for (const event of writable) {
            const entry = results.find((item) => item.eventId === event.id);
            if (entry?.ok) settle(event, entry);
            else
              reportFailure(
                event,
                entry
                  ? Object.assign(new Error(entry.error.message), {
                      actionMessage: entry.error.message,
                      errorCode: entry.error.code,
                    })
                  : new Error(translate("calendarStudio.unableToDeleteEvent")),
              );
          }
        })
        .catch((error: unknown) => {
          for (const event of writable) reportFailure(event, error);
        });
      return;
    }
    for (const event of writable) {
      void (
        current.recurrenceScope
          ? deleteEvent(event.id, current.sendUpdates, current.recurrenceScope)
          : deleteEvent(event.id, current.sendUpdates)
      )
        .then((result) => settle(event, result))
        .catch((error: unknown) => reportFailure(event, error));
    }
  };
  const undo = (token: number) => {
    const current = pending.current.operations.get(token);
    if (!current) return;
    pending.current.operations.delete(token);
    releaseEscape();
    for (const event of current.events) clearPendingEvent(event, current);
    if (current.toastId !== undefined) sonnerToast.dismiss(current.toastId);
    onUndone?.(current.events);
  };
  const undoLastPending = (): boolean => {
    const current = latest();
    if (!current) return false;
    undo(current.token);
    setMutationError(null);
    return true;
  };
  // Escape dismisses the newest undo toast, which commits the delete.
  // An open dialog or menu owns its own Escape, so it wins over the toast.
  const attachEscape = () => {
    if (pending.current.detachEscape) return;
    if (typeof document === "undefined") return;
    const target = document;
    const listener = (keyEvent: KeyboardEvent) => {
      if (keyEvent.key !== "Escape" || keyEvent.defaultPrevented) return;
      if (keyEvent.isComposing || target.querySelector(OVERLAY_SELECTOR))
        return;
      const focused = target.activeElement;
      if (
        focused instanceof HTMLElement &&
        (focused.isContentEditable ||
          focused.matches("input, select, textarea"))
      )
        return;
      const current = latest();
      if (!current) return;
      keyEvent.preventDefault();
      keyEvent.stopPropagation();
      commit(current.token);
      if (current.toastId !== undefined) sonnerToast.dismiss(current.toastId);
    };
    const onBeforeUnload = () => {
      commitPendingOnLeave();
    };
    target.addEventListener("keydown", listener, true);
    if (typeof window !== "undefined") {
      window.addEventListener("beforeunload", onBeforeUnload);
    }
    pending.current.detachEscape = () => {
      target.removeEventListener("keydown", listener, true);
      if (typeof window !== "undefined") {
        window.removeEventListener("beforeunload", onBeforeUnload);
      }
    };
  };
  const stageDeleteBatch = (
    events: CalendarEvent[],
    sendUpdates?: EventDeletionNotice,
    chosenScope?: CalendarEventScope,
    verb?: "cut",
  ) => {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      const message = translate("calendarStudio.offlineNoEditsMessage");
      setMutationError(message);
      warnCalendarOfflineSave(
        translate("calendarStudio.noInternetTitle"),
        message,
      );
      return;
    }
    const recurrenceScope = seriesScopeOf(chosenScope);
    const writable = events.filter(
      (event, index) =>
        canWrite(event) &&
        events.findIndex((item) => item.id === event.id) === index,
    );
    if (!writable.length) {
      if (events.length) {
        const blocked = calendarEventDeletionBlockedToast(
          translate,
          events.length,
        );
        sonnerToast.warning(blocked.title, {
          id: blocked.id,
          description: blocked.message,
        });
      }
      return;
    }
    setMutationError(null);
    const token = ++sequence.current;
    const stagedEventIdsByEventId = new Map<string, string[]>();
    const allStagedIds: string[] = [];
    for (const event of writable) {
      const resolved = resolveStagedEventIds
        ? resolveStagedEventIds([event], recurrenceScope)
        : [event.id];
      const unique = [...new Set([event.id, ...resolved.filter(Boolean)])];
      stagedEventIdsByEventId.set(event.id, unique);
      for (const id of unique) {
        pending.current.markers.set(
          id,
          (pending.current.markers.get(id) ?? 0) + 1,
        );
        allStagedIds.push(id);
      }
    }
    const current: PendingEventDeletion = {
      token,
      events: writable,
      stagedEventIdsByEventId,
      sendUpdates,
      ...(recurrenceScope ? { recurrenceScope } : {}),
      ...(verb ? { verb } : {}),
    };
    pending.current.operations.set(token, current);
    setPendingDeleteEventIds((ids) => new Set([...ids, ...allStagedIds]));
    const toastBody = calendarEventDeletionToastBody(translate, current);
    const undoDurationMs = UNDO_TOAST_DURATION_MS;
    current.toastId = sonnerToast(
      calendarEventDeletionToastTitle(translate, current),
      {
        ...(toastBody === undefined ? {} : { description: toastBody }),
        duration: undoDurationMs,
        closeButton: true,
        position: "bottom-right",
        action: {
          label: translate("calendarStudio.undo"),
          onClick: () => undo(token),
        },
        onDismiss: () => commit(token),
        onAutoClose: () => commit(token),
      },
    );
    const backstop = () => {
      if (!pending.current.operations.has(token)) return;
      if (undoToastHovered()) {
        setTimeout(backstop, undoDurationMs);
        return;
      }
      commit(token);
      if (current.toastId !== undefined) sonnerToast.dismiss(current.toastId);
    };
    setTimeout(backstop, undoDurationMs);
    attachEscape();
    const uniqueStagedIds = [...new Set(allStagedIds)];
    if (uniqueStagedIds.length > writable.length)
      onStaged?.(writable, uniqueStagedIds);
    else onStaged?.(writable);
  };
  const stageDelete = (
    event: CalendarEvent,
    sendUpdates?: EventDeletionNotice,
    recurrenceScope?: CalendarEventScope,
  ) => stageDeleteBatch([event], sendUpdates, recurrenceScope);
  // Leaving the page ends the undo window: the staged deletion has to reach the
  // action before the document goes, and it cannot wait on the toast.
  const commitPendingOnLeave = () => {
    const offline = typeof navigator !== "undefined" && !navigator.onLine;
    const operations = Array.from(pending.current.operations.values());
    pending.current.operations.clear();
    releaseEscape();
    let committed = false;
    for (const current of operations) {
      if (current.toastId !== undefined) sonnerToast.dismiss(current.toastId);
      for (const event of current.events) {
        if (!canWrite(event)) {
          clearPendingEvent(event, current);
          continue;
        }
        if (offline) {
          clearPendingEvent(event, current);
          const message = translate("calendarStudio.offlineNoEditsMessage");
          setMutationError(message);
          warnCalendarOfflineSave(
            translate("calendarStudio.noInternetTitle"),
            message,
          );
          continue;
        }
        committed = true;
        const reportFailure = (error: unknown) => {
          const message =
            calendarEventWriteErrorMessage(error, translate) ??
            translate("calendarStudio.unableToDeleteEvent");
          try {
            onLeaveFailure?.(
              event,
              error,
              current.stagedEventIdsByEventId?.get(event.id) ?? [event.id],
            );
          } catch (callbackError) {
            console.error(
              "calendar delete leave failure callback failed",
              callbackError,
            );
          }
          clearPendingEvent(event, current);
          setMutationError(message);
          sonnerToast.error(translate("calendarStudio.deletingEventFailed"), {
            description: message,
          });
        };
        try {
          const attempt = current.recurrenceScope
            ? deleteEventOnLeave?.(
                event.id,
                current.sendUpdates,
                current.recurrenceScope,
              )
            : deleteEventOnLeave?.(event.id, current.sendUpdates);
          if (attempt?.accepted) {
            if (!(attempt.completion instanceof Promise)) {
              reportFailure(
                new Error(translate("calendarStudio.unableToDeleteEvent")),
              );
              continue;
            }
            void attempt.completion
              .then((result) => {
                try {
                  onLeaveSuccess?.(
                    event,
                    result,
                    current.sendUpdates,
                    current.recurrenceScope,
                  );
                } catch (error) {
                  console.error(
                    "calendar delete leave success callback failed",
                    error,
                  );
                } finally {
                  clearPendingEvent(event, current);
                }
              })
              .catch(reportFailure);
            continue;
          }
        } catch (error) {
          reportFailure(error);
        }
        try {
          void (
            current.recurrenceScope
              ? deleteEvent(
                  event.id,
                  current.sendUpdates,
                  current.recurrenceScope,
                )
              : deleteEvent(event.id, current.sendUpdates)
          )
            .then(() => clearPendingEvent(event, current))
            .catch(reportFailure);
        } catch (error) {
          reportFailure(error);
        }
      }
    }
    if (committed && typeof window !== "undefined") {
      invalidatePersistedCalendarEventWindows();
    }
  };

  return {
    stageDelete,
    stageDeleteBatch,
    commitPendingOnLeave,
    undoLastPending,
  };
}
