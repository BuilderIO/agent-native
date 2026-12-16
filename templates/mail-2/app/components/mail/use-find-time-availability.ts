import { useCallback, useMemo } from "react";

import type {
  CalendarAvailabilitySlot,
  FindMeetWithTimesResult,
  FindMeetWithTimesStatus,
} from "../../../shared/calendar-find-time";
import type { CalendarMeetWithAttendee } from "../../../shared/calendar-meet-with";
import { useActionQuery } from "../../lib/mail-action-hooks";

export type FindTimeAvailabilityStatus =
  | FindMeetWithTimesStatus
  | "idle"
  | "loading"
  | "error";

export interface FindTimeAvailability {
  status: FindTimeAvailabilityStatus;
  slots: CalendarAvailabilitySlot[];
  /** Attendees the provider would not return busy data for. */
  unavailableAttendees: string[];
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
}

export interface FindTimeAvailabilityInput {
  attendees: readonly CalendarMeetWithAttendee[];
  meetingDuration: number | null;
  timeMin: string;
  timeMax: string;
  enabled: boolean;
  queryKeyScope?: readonly unknown[];
}

/**
 * Reads candidate meeting slots for Meet With attendees from the shared `find-meet-with-times`
 * action. That action reduces busy events before availability is shown on the week grid.
 */
export function useFindTimeAvailability({
  attendees,
  meetingDuration,
  timeMin,
  timeMax,
  enabled,
  queryKeyScope,
}: FindTimeAvailabilityInput): FindTimeAvailability {
  const emails = useMemo(
    () => [...new Set(attendees.map((attendee) => attendee.email))],
    [attendees],
  );
  const params = useMemo(
    () => ({
      attendees: emails.map((email) => ({ email })),
      meetingDuration: meetingDuration ?? 30,
      timeMin,
      timeMax,
    }),
    [emails, meetingDuration, timeMin, timeMax],
  );
  const hasQuery = enabled && emails.length > 0;
  const query = useActionQuery<FindMeetWithTimesResult>(
    "find-meet-with-times",
    params,
    {
      // The action takes the attendee list as a body, not a query string.
      method: "POST",
      enabled: hasQuery,
      ...(queryKeyScope ? { queryKeyScope } : {}),
    },
  );
  const refetch = useCallback(() => {
    void query.refetch();
  }, [query]);
  const data = query.data;
  const isLoading = hasQuery && query.isPending;
  const status: FindTimeAvailabilityStatus = isLoading
    ? "loading"
    : query.isError
      ? "error"
      : (data?.status ?? "idle");
  return {
    status,
    slots: data?.slots ?? [],
    unavailableAttendees: data?.unavailableAttendees ?? [],
    isLoading,
    isError: query.isError,
    refetch,
  };
}
