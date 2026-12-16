import { z } from "zod";

export {
  groupByPriority as groupMailByPriority,
  type PriorityTier as MailPriority,
} from "@agent-native/toolkit/app/house/mods-priority";
export const mailPriorityStatusSchema = z.enum([
  "ok",
  "pending",
  "not_configured",
  "failed",
]);
export type MailPriorityStatus = z.infer<typeof mailPriorityStatusSchema>;

export function priorityStatus(
  reason: string | null | undefined,
): MailPriorityStatus {
  switch (reason) {
    case "decision_score":
    case "provider_draft":
      return "ok";
    case "not_configured":
    case "failed":
      return reason;
    case null:
    case undefined:
    default:
      return "pending";
  }
}

export function summarizePriority(
  statuses: readonly MailPriorityStatus[],
): MailPriorityStatus {
  return (
    statuses.find(
      (status) => status === "failed" || status === "not_configured",
    ) ?? (statuses.includes("pending") ? "pending" : "ok")
  );
}
