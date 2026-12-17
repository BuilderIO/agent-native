import type { UseMutationOptions } from "@tanstack/react-query";

import {
  calendarMaintenanceStore,
  createCalendarMaintenanceWriteError,
  isCalendarMaintenanceError,
  type CalendarMaintenanceStore,
} from "@/lib/api-maintenance";
import {
  useActionMutation,
  type ActionRegistry,
} from "@/lib/calendar-action-hooks";
import { persistCalendarEventWindowsNow } from "@/lib/calendar-event-persistence";

type ActionName = keyof ActionRegistry extends never
  ? string
  : (keyof ActionRegistry & string) | (string & {});

type ActionResult<T extends string> = T extends keyof ActionRegistry
  ? ActionRegistry[T] extends { result: infer R }
    ? R
    : any
  : any;

type ActionParams<T extends string> = T extends keyof ActionRegistry
  ? ActionRegistry[T] extends { params: infer P }
    ? P
    : Record<string, any>
  : Record<string, any>;

export type CalendarActionMutationOptions<
  TData,
  TVariables,
  TName extends ActionName,
> = Omit<
  UseMutationOptions<
    TData extends undefined ? ActionResult<TName> : TData,
    Error,
    TVariables extends undefined ? ActionParams<TName> : TVariables
  >,
  "mutationFn"
> & {
  method?: "POST" | "PUT" | "DELETE";
  skipActionQueryInvalidation?: boolean;
  /** The resource types this write changes; see `useActionQuery`. */
  resources?: readonly string[];
  timeoutMs?: number;
  /** Set when the action is declared `uiOnly`, so its first request carries the UI capability. */
  uiOnly?: boolean;
  headers?:
    | Record<string, string>
    | ((
        variables: TVariables extends undefined
          ? ActionParams<TName>
          : TVariables,
      ) => Record<string, string> | undefined);
  /** Copy shown when a write is refused because the API is in maintenance. */
  maintenanceMessage?: string;
  /**
 * Refuse the write while maintenance is active. Defaults to true; set false
 * for a surface that only needs to *detect* a 503 (for example a preference
 * write that is not a calendar-data edit).
 */
  blockWhenInMaintenance?: boolean;
  maintenanceStore?: CalendarMaintenanceStore;
};

/**
 * The shared write boundary for the calendar app. It wraps
 * {@link useActionMutation} with two maintenance rules so every action passes
 * through one place:
 *
 * 1. While maintenance is active, no request leaves: the mutation is refused
 * in `onMutate` (before the mutation function runs) so deletion, clipboard
 * duplication/paste, inline title updates, RSVP, availability and move
 * writes all stop at the same boundary. The store is read live, so a
 * deletion commit staged before maintenance still sees the current mode.
 * 2. A `503` from any action is treated as the service-maintenance signal and
 * enters the mode, whether the failure came from the main read or a write.
 * 3. A one-shot permit from `allowNextWrite` lets an explicit user retry leave
 * while the mode is active; a refused retry would leave a dead Try again.
 *
 * It also saves the persisted cache when a write starts and when it settles,
 * so a reload never restores a calendar list from before the write.
 */
export function useCalendarActionMutation<
  TData = undefined,
  TVariables = undefined,
  TName extends ActionName = ActionName,
>(
  actionName: TName,
  options?: CalendarActionMutationOptions<TData, TVariables, TName>,
) {
  const {
    onMutate,
    onError,
    onSettled,
    maintenanceMessage,
    blockWhenInMaintenance = true,
    maintenanceStore = calendarMaintenanceStore,
    ...rest
  } = options ?? {};
  return useActionMutation<TData, TVariables, TName>(actionName, {
    ...rest,
    onMutate: async (variables, context) => {
      if (blockWhenInMaintenance) {
        // An explicit retry (the failed save's Try again) sets a one-shot
        // permit: the write itself is the probe, so it must leave instead of
        // being refused while the toast still offers the control.
        const permitted = maintenanceStore.consumeWritePermit();
        if (maintenanceStore.isMaintenance() && !permitted) {
          throw createCalendarMaintenanceWriteError(maintenanceMessage);
        }
      }
      const result = await onMutate?.(variables, context);
      // The caller's optimistic edit is in the cache by now: save it before the
      // request leaves, so a reload while the write is in flight paints it.
      persistCalendarEventWindowsNow();
      return result;
    },
    onError: (error, variables, onMutateResult, context) => {
      if (isCalendarMaintenanceError(error)) {
        maintenanceStore.enterMaintenance();
      }
      return onError?.(error, variables, onMutateResult, context);
    },
    onSettled: async (data, error, variables, onMutateResult, context) => {
      try {
        return await onSettled?.(
          data,
          error,
          variables,
          onMutateResult,
          context,
        );
      } finally {
        // The confirmed list, or the rolled-back one, replaces the saved copy
        // without waiting for the follow-up read to finish.
        persistCalendarEventWindowsNow();
      }
    },
  });
}
