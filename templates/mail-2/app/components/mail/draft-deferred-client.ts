import { callAction } from "../../lib/mail-action-hooks";

export type DraftDeferred = {
  reminder: {
    scheduledAt: string;
    condition: "if-no-reply" | "regardless";
  } | null;
  sendLaterAt: string | null;
};

export function readDraftDeferred(
  accountEmail: string,
  draftId: string,
): Promise<DraftDeferred> {
  return callAction<DraftDeferred>(
    "get-mail-draft-deferred",
    { accountEmail, draftId },
    { method: "GET" },
  );
}
