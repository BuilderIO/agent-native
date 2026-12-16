import type { MailIdentityAlias } from "../../../shared/mail-identity";
import { parseAddressList } from "./message-participants";

export type SyntheticReadStatusReader = {
  name: string;
  time: string;
  device: string;
};

export type SyntheticReadStatusMessageOrigin = "local-mail" | "external";

export type SyntheticReadStatusDisplayState = {
  accountEnabled: boolean;
  messageOrigin: SyntheticReadStatusMessageOrigin;
  trackingPixelsBlocked: boolean;
  readers: readonly SyntheticReadStatusReader[];
};

export function getVisibleSyntheticReadStatusReaders(
  state: SyntheticReadStatusDisplayState,
): readonly SyntheticReadStatusReader[] {
  if (
    !state.accountEnabled ||
    state.messageOrigin !== "local-mail" ||
    state.trackingPixelsBlocked
  ) {
    return [];
  }

  return state.readers;
}

export interface NoteToSelfMessageLike {
  fromEmail: string;
  to: string;
  cc?: string;
  bcc?: string;
}

// A note to self was sent by the account to itself and nobody else: exactly one
// To address that is an own identity, with no CC or BCC. Any other shape is a
// real conversation, so it must not claim the note-to-self read indicator.
export function isNoteToSelfMessage(
  message: NoteToSelfMessageLike,
  accountEmail: string | undefined,
  ownAliases: readonly MailIdentityAlias[] | undefined,
): boolean {
  if (!accountEmail) return false;
  const isOwn = (email: string) => {
    const normalized = email.trim().toLowerCase();
    return (
      normalized === accountEmail.trim().toLowerCase() ||
      Boolean(
        ownAliases?.some(
          (alias) =>
            alias.active &&
            alias.treatAsAlias &&
            !alias.isPrimary &&
            alias.verificationStatus === "accepted" &&
            alias.email.trim().toLowerCase() === normalized,
        ),
      )
    );
  };
  if (!isOwn(message.fromEmail)) {
    return false;
  }
  if (message.cc?.trim() || message.bcc?.trim()) return false;
  const to = parseAddressList(message.to);
  if (to.length !== 1) return false;
  const [recipient] = to;
  if (!recipient) return false;
  return isOwn(recipient.email);
}
