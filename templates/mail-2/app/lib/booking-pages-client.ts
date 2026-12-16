import { appPath } from "@agent-native/core/client/api-path";
import { useMutation, useQuery } from "@tanstack/react-query";

import {
  bookingPagePath,
  bookedSlotSchema,
  publicBookingResponseSchema,
  type BookedSlot,
  type PublicBookingResponse,
} from "../../shared/booking-pages";

export function bookingPageAbsoluteUrl(id: string): string {
  const path = appPath(bookingPagePath(id));
  if (typeof window !== "undefined" && window.location.origin) {
    return `${window.location.origin}${path}`;
  }
  return path;
}

async function fetchPublicBooking(
  token: string,
  signal: AbortSignal,
): Promise<PublicBookingResponse> {
  const response = await fetch(
    appPath(`/api/booking/${encodeURIComponent(token)}`),
    { signal, headers: { Accept: "application/json" } },
  );
  if (!response.ok && response.status !== 404) {
    throw new Error(`booking-read-${response.status}`);
  }
  const parsed = await readJsonBody(response);
  if (!parsed.ok) throw new Error(`booking-read-${response.status}`);
  return publicBookingResponseSchema.parse(parsed.body);
}

type JsonBody = { ok: true; body: unknown } | { ok: false };

async function readJsonBody(response: Response): Promise<JsonBody> {
  try {
    return { ok: true, body: await response.json() };
  } catch {
    return { ok: false };
  }
}

export async function parseBookSlotResponse(
  response: Response,
): Promise<BookedSlot> {
  const parsed = await readJsonBody(response);
  const raw = parsed.ok ? parsed.body : null;
  const body =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  if (!response.ok) {
    throw new Error(
      typeof body.error === "string" && body.error
        ? body.error
        : `booking-submit-${response.status}`,
    );
  }
  return bookedSlotSchema.parse(body.bookedSlot);
}

export function usePublicBooking(token: string) {
  return useQuery({
    queryKey: ["public-booking", token],
    queryFn: ({ signal }) => fetchPublicBooking(token, signal),
    retry: false,
    refetchOnWindowFocus: false,
  });
}

export function useBookPublicSlot(token: string) {
  return useMutation({
    mutationFn: async (input: {
      startAt: string;
      endAt: string;
      guestName: string;
      guestEmail: string;
    }): Promise<BookedSlot> => {
      const response = await fetch(
        appPath(`/api/booking/${encodeURIComponent(token)}`),
        {
          method: "POST",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
          },
          body: JSON.stringify(input),
        },
      );
      return parseBookSlotResponse(response);
    },
  });
}
