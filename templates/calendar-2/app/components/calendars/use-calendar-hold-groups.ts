import type { CalendarHoldGroup } from "@shared/calendar-holds";
import { useCallback } from "react";

import { useActionMutation, useActionQuery } from "@/lib/calendar-action-hooks";

type HoldGroupListResult = { holdGroups: CalendarHoldGroup[] };

export type HoldGroupMutationInput =
  | { operation: "delete"; id: string }
  | {
      operation: "update";
      id: string;
      title?: string;
      durationMinutes?: number;
      weekdays?: number[];
      timeZone?: string;
      timeRanges?: Array<{ id?: string; startAt: string; endAt: string }>;
      status?: "active" | "activeBookable" | "inactive" | "unavailable";
      visible?: boolean;
    }
  | {
      operation: "create";
      title: string;
      durationMinutes: number;
      isRecurringAvailability: boolean;
      weekdays?: number[];
      timeZone: string;
      timeRanges: Array<{ id?: string; startAt: string; endAt: string }>;
      calendarId: string;
      visible?: boolean;
    };

/**
 * The signed-in user's availability holds. Holds are our own store-level entity, so the grid draws
 * them from this read and every menu acts on a group rather than on a provider event.
 */
export function useCalendarHoldGroups() {
  const query = useActionQuery<HoldGroupListResult>("list-hold-groups", {});
  const mutation = useActionMutation("manage-hold-group");

  const groups: CalendarHoldGroup[] = query.data?.holdGroups ?? [];

  const run = useCallback(
    (input: HoldGroupMutationInput) =>
      mutation.mutateAsync(input) as unknown as Promise<CalendarHoldGroup>,
    [mutation],
  );

  const create = useCallback(
    (
      input: Omit<
        Extract<HoldGroupMutationInput, { operation: "create" }>,
        "operation"
      >,
    ) => run({ operation: "create", ...input }),
    [run],
  );
  const update = useCallback(
    (
      input: Omit<
        Extract<HoldGroupMutationInput, { operation: "update" }>,
        "operation"
      >,
    ) => run({ operation: "update", ...input }),
    [run],
  );
  const remove = useCallback(
    (id: string) => run({ operation: "delete", id }),
    [run],
  );

  return { groups, loading: query.isPending, create, update, remove };
}
