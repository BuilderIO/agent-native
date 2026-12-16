import { useCallback } from "react";

import type {
  AvailabilitySlot,
  BookingPage,
} from "../../../shared/booking-pages";
import { bookingPageAbsoluteUrl } from "../../lib/booking-pages-client";
import { useDeferredReadOpen } from "../../lib/inbox-first-paint";
import { useActionMutation, useActionQuery } from "../../lib/mail-action-hooks";

export interface BookingPageDraft {
  id?: string;
  name: string;
  durationMinutes: number;
  days: number[];
  startHour: number;
  endHour: number;
  location?: string;
}

export function useBookingPages(
  enabled: boolean,
  viewerQueryKeyScope: string[],
  immediate = false,
) {
  const open = useDeferredReadOpen(immediate);
  const query = useActionQuery<{ bookingPages: BookingPage[] }>(
    "list-booking-pages",
    {},
    { enabled: enabled && open, queryKeyScope: viewerQueryKeyScope },
  );
  const manageMutation = useActionMutation<{
    bookingPage?: BookingPage;
    path?: string;
    deleted?: boolean;
  }>("manage-booking-page");
  const createLinkMutation = useActionMutation<{
    availabilityLink: { id: string };
    path: string;
  }>("create-availability-link");

  const saveBookingPage = useCallback(
    async (draft: BookingPageDraft) => {
      const timezone =
        Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
      const result = await manageMutation.mutateAsync({
        operation: draft.id ? "update" : "create",
        ...(draft.id ? { id: draft.id } : {}),
        name: draft.name,
        durationMinutes: draft.durationMinutes,
        timezone,
        days: draft.days,
        startHour: draft.startHour,
        endHour: draft.endHour,
        ...(draft.location !== undefined ? { location: draft.location } : {}),
      });
      void query.refetch();
      const page = result.bookingPage;
      if (!page) throw new Error("Booking page was not returned.");
      return { page, url: bookingPageAbsoluteUrl(page.id) };
    },
    [manageMutation, query],
  );

  const deleteBookingPage = useCallback(
    async (id: string) => {
      await manageMutation.mutateAsync({ operation: "delete", id });
      void query.refetch();
    },
    [manageMutation, query],
  );

  const markBookingPageUsed = useCallback(
    async (id: string) => {
      await manageMutation.mutateAsync({ operation: "mark_used", id });
      void query.refetch();
    },
    [manageMutation, query],
  );

  const createOneTimeLink = useCallback(
    async (input: {
      title?: string;
      durationMinutes?: number;
      slots: AvailabilitySlot[];
    }) => {
      const timezone =
        Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
      const result = await createLinkMutation.mutateAsync({
        ...(input.title ? { title: input.title } : {}),
        ...(input.durationMinutes !== undefined
          ? { durationMinutes: input.durationMinutes }
          : {}),
        timezone,
        slots: input.slots,
      });
      return bookingPageAbsoluteUrl(result.availabilityLink.id);
    },
    [createLinkMutation],
  );

  return {
    bookingPages: query.data?.bookingPages ?? [],
    isLoading: query.isPending,
    saveBookingPage,
    deleteBookingPage,
    markBookingPageUsed,
    createOneTimeLink,
  };
}
