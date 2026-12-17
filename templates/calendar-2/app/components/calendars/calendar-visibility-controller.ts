import {
  actionErrorMessage,
  invalidateForegroundActionQueries,
} from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { sonnerToast } from "@/components/ui/sonner";
import type { CalendarVisibilityUpdate } from "@shared/calendar-visibility";
import type {
  CalendarEvent,
  CalendarPayload,
  CalendarSource,
} from "@shared/types";
import type { QueryClient } from "@tanstack/react-query";
import type { Dispatch, RefObject, SetStateAction } from "react";

import {
  CALENDAR_VISIBILITY_ERROR_TOAST_ID,
  sameCalendarVisibilityGroup,
} from "@/components/calendars/calendar-visibility-group";
import { markFailureReported } from "@/lib/reported-failure";
import { awaitVisibilityRead, endVisibilityRead } from "@/lib/visibility-cache";
import {
  VisibilityQueue,
  finishVisibilityWrite,
  isVisibilityOwnerCurrent,
  refreshVisibilityWhenIdle,
  scheduleVisibilityWrite,
} from "@/lib/visibility-queue";

const latestVisibility = new WeakMap<RefObject<number>, Map<string, boolean>>();

export function createCalendarVisibilityController({
  sessionEmail,
  calendars,
  queryClient,
  calendarStudioActiveRef,
  visibilityOwnerRef,
  visibilityGenerationRef,
  visibilityQueueRef,
  writeVisibility,
  setMutationError,
  t,
}: {
  sessionEmail: string | null;
  calendars: CalendarSource[];
  queryClient: QueryClient;
  calendarStudioActiveRef: RefObject<boolean>;
  visibilityOwnerRef: RefObject<string | null>;
  visibilityGenerationRef: RefObject<number>;
  visibilityQueueRef: RefObject<{
    owner: string;
    queue: VisibilityQueue;
    tail: Promise<void>;
  } | null>;
  writeVisibility: (updates: CalendarVisibilityUpdate[]) => Promise<unknown>;
  setMutationError: Dispatch<SetStateAction<string | null>>;
  t: ReturnType<typeof useT>;
}) {
  const writeCalendarVisibility = (
    updates: CalendarVisibilityUpdate[],
    baseline = calendars,
  ) => {
    const owner = sessionEmail;
    if (!owner)
      return Promise.reject(
        new Error("Calendar requires an authenticated user."),
      );
    let state = visibilityQueueRef.current;
    if (!state || state.owner !== owner) {
      state = {
        owner,
        queue: new VisibilityQueue(
          baseline.map((calendar) => ({
            calendarId: calendar.id,
            visible: calendar.visible,
          })),
        ),
        tail: Promise.resolve(),
      };
      visibilityQueueRef.current = state;
    }
    const active = state;
    const generation = visibilityGenerationRef.current;
    const isCurrent = () =>
      calendarStudioActiveRef.current &&
      visibilityGenerationRef.current === generation &&
      isVisibilityOwnerCurrent(
        owner,
        visibilityOwnerRef.current,
        active,
        visibilityQueueRef.current,
      );
    const beforeWrite = active.queue.current();
    const revealsHiddenCalendar = updates.some(
      ({ calendarId, visible }) =>
        visible && beforeWrite.get(calendarId) === false,
    );
    const latest =
      latestVisibility.get(visibilityGenerationRef) ??
      new Map<string, boolean>();
    for (const { calendarId, visible } of updates)
      latest.set(calendarId, visible);
    latestVisibility.set(visibilityGenerationRef, latest);
    const id = active.queue.enqueue(updates);
    const cancelled = revealsHiddenCalendar
      ? queryClient.cancelQueries({
          queryKey: ["action", "list-events"],
          predicate: (query) => query.queryKey.includes(owner),
        })
      : Promise.resolve();
    const apply = () => {
      if (!isCurrent()) return;
      const visible = active.queue.current();
      const queries = queryClient.getQueriesData<CalendarPayload>({
        queryKey: ["action", "list-events"],
        predicate: (query) => query.queryKey.includes(owner),
      });
      for (const [key, data] of queries) {
        if (!data) continue;
        const reveals = data.calendars.some(
          (calendar) => !calendar.visible && visible.get(calendar.id) === true,
        );
        const next = {
          ...data,
          calendars: data.calendars.map((calendar) => ({
            ...calendar,
            visible: visible.get(calendar.id) ?? calendar.visible,
          })),
          events: data.events.map((event) => ({
            ...event,
            calendarVisible:
              visible.get(event.calendarId) ?? event.calendarVisible,
          })),
        };
        queryClient.setQueryData(
          key,
          reveals ? awaitVisibilityRead(next) : next,
        );
      }
    };
    apply();
    const result = scheduleVisibilityWrite(
      active,
      id,
      isCurrent,
      async () => {
        await cancelled;
        if (!isCurrent())
          throw new Error(
            "Calendar owner changed before the visibility write.",
          );
        await writeVisibility(updates);
      },
      apply,
    );
    const refreshWindow = () =>
      refreshVisibilityWhenIdle(
        active,
        isCurrent,
        // The person's own toggle: a background refresh is refused while the provider is
        // paused for background reads, and the shown calendar's events would never return.
        // A window first opened after the click has no data yet, and invalidating a read
        // without data joins it instead of restarting it, so the answer sent before the
        // write landed would stand. Cancel those reads first.
        async () => {
          await queryClient.cancelQueries({
            queryKey: ["action", "list-events"],
            predicate: (query) => query.queryKey.includes(owner),
          });
          await invalidateForegroundActionQueries(
            queryClient,
            {
              queryKey: ["action", "list-events"],
              predicate: (query) => query.queryKey.includes(owner),
            },
            true,
            { throwOnError: true },
          ).catch((error: unknown) => {
            endVisibilityRead(queryClient, owner);
            throw error;
          });
        },
        apply,
        () => {
          visibilityQueueRef.current = null;
        },
      );
    const refreshWhenIdle = revealsHiddenCalendar
      ? refreshWindow
      : () => Promise.resolve();
    return finishVisibilityWrite(result, refreshWhenIdle);
  };

  const toggleCalendar = async (
    calendar: CalendarSource,
    {
      exclusive = false,
      showAll = false,
    }: { exclusive?: boolean; showAll?: boolean } = {},
  ) => {
    const state = visibilityQueueRef.current;
    const current =
      state?.owner === sessionEmail
        ? state.queue.current()
        : new Map(calendars.map((item) => [item.id, item.visible]));
    const updates = exclusive
      ? calendars
          .filter(
            (item) =>
              sameCalendarVisibilityGroup(item, calendar) &&
              (current.get(item.id) ?? item.visible) !==
                (item.id === calendar.id),
          )
          .map((item) => ({
            calendarId: item.id,
            visible: item.id === calendar.id,
          }))
      : [
          {
            calendarId: calendar.id,
            visible: !(current.get(calendar.id) ?? calendar.visible),
          },
        ];
    if (!updates.length) return;
    if (updates.length > 500) {
      const error = new Error(t("calendarStudio.changeFailed"));
      setMutationError(error.message);
      throw error;
    }
    if (exclusive || showAll) {
      const latest = latestVisibility.get(visibilityGenerationRef);
      if (latest)
        for (const item of calendars)
          if (sameCalendarVisibilityGroup(item, calendar))
            latest.set(item.id, showAll || item.id === calendar.id);
    }
    setMutationError(null);
    const generation = visibilityGenerationRef.current;
    const isCurrent = () =>
      calendarStudioActiveRef.current &&
      visibilityGenerationRef.current === generation &&
      visibilityOwnerRef.current === sessionEmail;
    const reportFailure = (error: unknown, retry: () => Promise<void>) => {
      const description = actionErrorMessage(error);
      sonnerToast.error(t("calendarStudio.changeFailed"), {
        id: CALENDAR_VISIBILITY_ERROR_TOAST_ID,
        duration: Number.POSITIVE_INFINITY,
        closeButton: true,
        ...(description ? { description } : {}),
        action: {
          label: t("calendarStudio.retry"),
          onClick: () => {
            void retry();
          },
        },
      });
      markFailureReported(error);
    };
    const retryVisibilityWrite: () => Promise<void> = async () => {
      const latest = latestVisibility.get(visibilityGenerationRef);
      if (
        !isCurrent() ||
        !latest ||
        updates.some(
          ({ calendarId, visible }) => latest.get(calendarId) !== visible,
        )
      )
        return;
      setMutationError(null);
      try {
        const [latestWindow] = queryClient
          .getQueryCache()
          .findAll({
            queryKey: ["action", "list-events"],
            predicate: (query) =>
              query.queryKey.includes(sessionEmail) &&
              query.state.data !== undefined,
          })
          .sort((a, b) => b.state.dataUpdatedAt - a.state.dataUpdatedAt);
        const baseline =
          latestWindow &&
          queryClient.getQueryData<CalendarPayload>(latestWindow.queryKey);
        await writeCalendarVisibility(updates, baseline?.calendars);
        if (isCurrent())
          sonnerToast.dismiss(CALENDAR_VISIBILITY_ERROR_TOAST_ID);
      } catch (error) {
        if (isCurrent()) reportFailure(error, retryVisibilityWrite);
      }
    };
    try {
      await writeCalendarVisibility(updates);
    } catch (error) {
      if (isCurrent()) reportFailure(error, retryVisibilityWrite);
      throw error;
    }
  };

  const ensureSearchEventCalendarVisible = async (event: CalendarEvent) => {
    const calendar = calendars.find(
      (candidate) => candidate.id === event.calendarId,
    );
    if (!calendar || calendar.visible) return true;
    const generation = visibilityGenerationRef.current;
    try {
      await writeCalendarVisibility([
        { calendarId: calendar.id, visible: true },
      ]);
      return true;
    } catch (error) {
      if (
        calendarStudioActiveRef.current &&
        visibilityGenerationRef.current === generation &&
        visibilityOwnerRef.current === sessionEmail
      )
        setMutationError(
          actionErrorMessage(error) ?? t("calendarStudio.changeFailed"),
        );
      return false;
    }
  };

  return {
    writeCalendarVisibility,
    toggleCalendar,
    ensureSearchEventCalendarVisible,
  };
}
