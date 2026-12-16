import type { GmailOutboxOperation } from "../../../shared/gmail-outbox";

export function shouldReconcileRejectedOperation(
  operation: GmailOutboxOperation,
): operation is Extract<
  GmailOutboxOperation,
  { type: "archive" | "set-label" | "set-unread" | "move-label" }
> {
  return (
    operation.type === "archive" ||
    (operation.type === "set-label" &&
      (operation.labelId === "INBOX" ||
        (operation.moveInbox === true && operation.change === "add"))) ||
    (operation.type === "move-label" &&
      operation.removeLabelIds.includes("INBOX") &&
      !operation.addLabelIds.includes("INBOX")) ||
    (operation.type === "set-unread" && !operation.unread)
  );
}
