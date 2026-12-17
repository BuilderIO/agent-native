import { getUserSetting } from "@agent-native/core/settings";

import { canonicalEventId, getCalendarEvent } from "./calendar-store";
import { withCallerOrgContext } from "./caller-org-context";
import { resolveShortEventRef } from "./event-short-ref.js";
import { getGoogleCalendarEventOrNull } from "./google-calendar";
import { decodeGoogleEventId } from "./google-calendar-contract";

type NotifyFields = {
  attendees?: readonly unknown[] | undefined;
  sendUpdates?: "all" | "externalOnly" | "none" | undefined;
  autoDeclineMode?:
    | "declineNone"
    | "declineAllConflictingInvitations"
    | "declineOnlyNewConflictingInvitations"
    | undefined;
};
type ManageFields = NotifyFields & {
  eventId?: string | undefined;
  operation: "create" | "update" | "delete" | "restore";
  selfResponseStatus?: string | undefined;
  selfResponse?: string | undefined;
  responseScope?: string | undefined;
  recurrenceScope?: string | undefined;
  recurrence?: readonly string[] | undefined;
};
type Participant = {
  email?: string | undefined;
  self?: boolean | undefined;
  resource?: boolean | undefined;
};

function notifiesSomeone(args: NotifyFields): boolean {
  return (
    (args.attendees !== undefined && args.attendees.length > 0) ||
    (args.sendUpdates ?? "none") !== "none"
  );
}
export function createEventNeedsReview(args: NotifyFields): boolean {
  return (
    notifiesSomeone(args) ||
    (args.autoDeclineMode !== undefined &&
      args.autoDeclineMode !== "declineNone")
  );
}
export function manageEventNeedsReview(args: ManageFields): boolean {
  return (
    args.operation !== "create" ||
    notifiesSomeone(args) ||
    (args.autoDeclineMode !== undefined &&
      args.autoDeclineMode !== "declineNone")
  );
}

function hasOtherParticipant(
  participants: readonly Participant[],
  callerEmail: string,
): boolean {
  return participants.some((p) => {
    const email = p.email?.trim().toLowerCase();
    return !p.self && !p.resource && Boolean(email) && email !== callerEmail;
  });
}

async function reachesNobody(
  eventId: string,
  callerEmail: string,
): Promise<boolean> {
  try {
    const canonical = await canonicalEventId(
      callerEmail,
      await resolveShortEventRef(callerEmail, eventId),
    );
    const isGoogleEvent = canonical.startsWith("gcal_event_");
    const stored = isGoogleEvent
      ? await withCallerOrgContext(callerEmail, () =>
          getGoogleCalendarEventOrNull({ eventId: canonical }),
        )
      : await getCalendarEvent({ ownerEmail: callerEmail, eventId: canonical });
    if (!stored) return false;
    const caller = callerEmail.toLowerCase();
    const organizer = stored.organizerEmail?.toLowerCase();
    const connectedAccount = isGoogleEvent
      ? decodeGoogleEventId(canonical)?.accountId.toLowerCase()
      : undefined;
    return (
      !stored.attendeesOmitted &&
      stored.organizerSelf !== false &&
      (!organizer || organizer === caller || organizer === connectedAccount) &&
      !hasOtherParticipant(stored.attendees ?? [], caller)
    );
  } catch {
    // coercion-ok: an unreadable event keeps review in place.
    return false;
  }
}

export async function manageEventReviewGate(
  args: ManageFields,
  ctx?: { userEmail?: string },
): Promise<boolean> {
  if (args.operation === "create") return createEventNeedsReview(args);
  if (args.operation === "delete") return true;
  if (args.autoDeclineMode && args.autoDeclineMode !== "declineNone")
    return true;
  if (args.recurrenceScope !== undefined || args.recurrence !== undefined)
    return true;
  if (
    args.selfResponseStatus !== undefined ||
    args.selfResponse !== undefined ||
    args.responseScope !== undefined
  )
    return true;
  if (!args.eventId || !ctx?.userEmail) return true;
  if (args.attendees !== undefined) return true;
  return !(await reachesNobody(args.eventId, ctx.userEmail));
}

export async function createEventReviewGate(
  args: NotifyFields,
): Promise<boolean> {
  return createEventNeedsReview(args);
}

async function noApprovalsMode(email: string | undefined): Promise<boolean> {
  if (!email) return false;
  try {
    const stored = await getUserSetting(email, "no-approvals");
    if (stored && typeof stored.enabled === "boolean") return stored.enabled;
    return true;
  } catch {
    // coercion-ok: an unreadable setting leaves review in place.
    return false;
  }
}

export async function manageEventBlockReviewGate(ctx?: {
  userEmail?: string;
}): Promise<boolean> {
  if (await noApprovalsMode(ctx?.userEmail)) return false;
  return true;
}
