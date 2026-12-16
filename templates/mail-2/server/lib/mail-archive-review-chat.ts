import { archiveReviewSchema } from "../../shared/mail-pending-change.js";

function reviewResult(result: unknown) {
  if (!result || typeof result !== "object" || !("archiveReview" in result))
    return undefined;
  return archiveReviewSchema.safeParse(result.archiveReview).data;
}

export const archiveReviewChatUI = {
  renderer: "mail-2.archive-review",
  when: (_args: unknown, result: unknown) => reviewResult(result) !== undefined,
  projectResult: (_args: unknown, result: unknown) => reviewResult(result),
};
