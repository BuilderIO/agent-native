/**
 * Draft collaboration helpers.
 *
 * A draft's sharing record drives a three-way status: a draft with no active
 * record is `private`; an active record the viewer can write is `team-mine`;
 * an active record the viewer can only read is `team-shared`. A record keeps
 * `unsharedAt` when sharing is revoked, so the draft returns to `private`
 * without losing the record's history. A draft addressed only to yourself with
 * the subject "Note to self" is a note to self.
 */

export type MailDraftShareAccessRole = "reader" | "writer";

export type MailDraftShareStatus = "private" | "team-mine" | "team-shared";

export interface MailDraftSharing {
  by: string;
  accessRole: MailDraftShareAccessRole;
  name?: string | null;
  sharedAt?: string | null;
  unsharedAt?: string | null;
}

export const NOTE_TO_SELF_SUBJECT = "Note to self";

export function resolveDraftShareStatus(
  sharing: MailDraftSharing | null | undefined,
): MailDraftShareStatus {
  if (!sharing || sharing.unsharedAt) return "private";
  return sharing.accessRole === "writer" ? "team-mine" : "team-shared";
}

export function isDraftShared(
  sharing: MailDraftSharing | null | undefined,
): boolean {
  return resolveDraftShareStatus(sharing) !== "private";
}
