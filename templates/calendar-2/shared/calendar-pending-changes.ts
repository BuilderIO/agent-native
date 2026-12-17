import { z } from "zod";

export const PENDING_CHANGES_MAX = 10;
const MAX_TEXT_CHARS = 500;

/**
 * A drag or resize the user has made on the grid that is not saved yet: it waits on a scope
 * choice or a guest-update confirmation. Times are the pending ones; the saved ones are
 * `originalStartAt` / `originalEndAt`. All-day events carry YYYY-MM-DD dates with an exclusive end.
 */
export const pendingChangeStateSchema = z.object({
  eventId: z.string(),
  title: z.string().max(MAX_TEXT_CHARS),
  originalStartAt: z.string(),
  originalEndAt: z.string(),
  originalAllDay: z.boolean(),
  startAt: z.string(),
  endAt: z.string(),
  allDay: z.boolean(),
  recurring: z.boolean(),
  scope: z.enum(["all", "following"]).nullable(),
});

export type PendingChangeState = z.infer<typeof pendingChangeStateSchema>;

export function buildPendingChangeStates(
  moves: {
    event: {
      id: string;
      title: string;
      startAt: string;
      endAt: string;
      allDay: boolean;
      recurringEventId?: string | null;
    };
    startAt: string;
    endAt: string;
    allDay?: boolean;
    recurrenceScope?: "all" | "following";
  }[],
): PendingChangeState[] {
  return moves.slice(0, PENDING_CHANGES_MAX).map(({ event, ...move }) => ({
    eventId: event.id,
    title: event.title.slice(0, MAX_TEXT_CHARS),
    originalStartAt: event.startAt,
    originalEndAt: event.endAt,
    originalAllDay: event.allDay,
    startAt: move.startAt,
    endAt: move.endAt,
    allDay: move.allDay ?? event.allDay,
    recurring: Boolean(event.recurringEventId),
    scope: move.recurrenceScope ?? null,
  }));
}
