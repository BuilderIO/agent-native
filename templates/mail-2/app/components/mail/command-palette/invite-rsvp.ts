import { inviteNotice, type CalendarInvite } from "../calendar-invite";
import type { CalendarInviteState } from "../use-calendar-invites";

export type InviteRsvpAnswer = "accepted" | "tentative" | "declined";

export interface RsvpableInvite {
  messageId: string;
  uid: string;
  recurring: boolean;
  occurrenceStart: string;
}

/**
 * The invite in a conversation the signed-in user can still answer: the latest
 * request that names them as an attendee, is not a cancellation or a reply,
 * and carries the event's UID.
 */
export function rsvpableInvite(
  messages: readonly { id: string }[],
  inviteFor: (messageId: string) => CalendarInviteState | undefined,
  accountEmail: string | undefined,
): RsvpableInvite | null {
  if (!accountEmail) return null;
  const me = accountEmail.trim().toLowerCase();
  for (const message of [...messages].reverse()) {
    const state = inviteFor(message.id);
    if (state?.status !== "ready") continue;
    const invite: CalendarInvite = state.invite;
    if (!invite.uid || invite.method === "REPLY") continue;
    if (inviteNotice(invite, "", accountEmail)?.kind === "canceled")
      return null;
    if (!invite.attendees.some(({ email }) => email === me)) continue;
    return {
      messageId: message.id,
      uid: invite.uid,
      recurring: invite.recurring,
      occurrenceStart: invite.start.toISOString(),
    };
  }
  return null;
}

export const RSVP_COMMAND_ANSWERS = {
  "mail.rsvp-yes": "accepted",
  "mail.rsvp-maybe": "tentative",
  "mail.rsvp-no": "declined",
} as const satisfies Record<string, InviteRsvpAnswer>;

export function rsvpOfflineNotice(
  online: boolean,
  t: (key: string) => string,
): string | null {
  return online ? null : t("mail.thread.rsvpOffline");
}

export type RsvpCommandId = keyof typeof RSVP_COMMAND_ANSWERS;
