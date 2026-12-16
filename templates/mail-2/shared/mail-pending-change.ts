import { z } from "zod";

export const archiveReviewSchema = z.object({
  id: z.string().uuid(),
  total: z.number().int().positive(),
});

export const archiveReviewOutcomeSchema = z.enum([
  "archived",
  "queued",
  "declined",
  "failed",
]);

export const archiveReviewStatusSchema = z.union([
  archiveReviewOutcomeSchema,
  z.enum(["pending", "processing", "expired"]),
]);

export type ArchiveReviewStatus = z.infer<typeof archiveReviewStatusSchema>;
export type ArchiveReviewOutcome = z.infer<typeof archiveReviewOutcomeSchema>;

export type MailPendingChange =
  | { kind: "archive"; accountEmail: string; threadIds: string[] }
  | {
      kind: "rule";
      accountEmail: string;
      id: string;
      version: string;
      threadIds: string[];
    }
  | { kind: "send"; accountEmail: string; draftId: string; messageId: string };

export function mailPendingDecision(
  message: string,
): "approve" | "dismiss" | null {
  const reply = message
    .trim()
    .toLowerCase()
    .replace(/[.!]+$/, "");
  if (
    /^(?:yes|yes,? please|go ahead|please go ahead|confirm|do it)$/.test(reply)
  )
    return "approve";
  if (/^(?:no|no thanks|no, thanks|cancel|never mind|nevermind)$/.test(reply))
    return "dismiss";
  return null;
}
