import { defineMachine } from "@agent-native/core/state-machine";
import { and, eq } from "drizzle-orm";

import { getDb, schema } from "./db/index.js";

export const schedulingProviderMachine = defineMachine({
  id: "calendar-scheduling-provider-booking",
  states: [
    "pending",
    "creating",
    "confirmed",
    "cancelling",
    "rescheduling",
    "cancelled",
    "blocked",
    "refused",
  ],
  initial: "pending",
  terminal: ["cancelled", "blocked", "refused"],
  transitions: {
    refuse: { from: ["pending"], to: "refused" },
    block: {
      from: ["pending", "creating", "cancelling", "rescheduling"],
      to: "blocked",
    },
    beginCreate: { from: ["pending"], to: "creating" },
    confirm: { from: ["creating", "rescheduling"], to: "confirmed" },
    cancel: { from: ["confirmed"], to: "cancelling" },
    reschedule: { from: ["confirmed"], to: "rescheduling" },
    finishCancellation: { from: ["cancelling"], to: "cancelled" },
  },
});

export type SchedulingProviderState =
  (typeof schedulingProviderMachine.states)[number];
type ProviderEvent = (typeof schedulingProviderMachine.events)[number];

/** A transition succeeds only if another request has not claimed the row. */
export async function transitionSchedulingProviderBooking(
  db: ReturnType<typeof getDb>,
  bookingId: string,
  ownerEmail: string,
  from: SchedulingProviderState,
  event: ProviderEvent,
): Promise<boolean> {
  const to = schedulingProviderMachine.transition(from, event);
  const changed = await db
    .update(schema.schedulingBookings)
    .set({ providerStatus: to })
    .where(
      and(
        eq(schema.schedulingBookings.id, bookingId),
        eq(schema.schedulingBookings.ownerEmail, ownerEmail),
        eq(schema.schedulingBookings.providerStatus, from),
      ),
    )
    .returning({ id: schema.schedulingBookings.id });
  return changed.length === 1;
}
