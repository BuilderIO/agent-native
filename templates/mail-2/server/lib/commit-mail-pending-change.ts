import { fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";

import { sendSavedGmailDraft } from "../../actions/send-gmail-draft.js";
import { filterDemoModeVisibleThreadIds } from "./demo-mode-filter.js";
import { turnOnApprovedRule } from "./mail-auto-archive-turn-on.js";
import { readMailCustomViewItems } from "./mail-custom-views.js";
import { archiveMatches } from "./mail-match-write.js";
import {
  claimMailChange,
  recordArchiveReviewOutcome,
} from "./mail-pending-change.js";

export async function decideMailChange(input: {
  id: string;
  decision: "approve" | "dismiss";
  threadId?: string;
}) {
  const ownerEmail = getRequestUserEmail();
  if (!ownerEmail) {
    fail("Sign in to review Mail changes.", {
      errorCode: "unauthenticated",
      statusCode: 401,
    });
  }

  const change = await claimMailChange(
    input.id,
    input.decision,
    input.threadId,
  );
  if (!change)
    return { message: "This change is no longer awaiting approval." };
  if (input.decision === "dismiss")
    return { message: "I discarded the pending change." };

  switch (change.kind) {
    case "archive": {
      const { accountEmail, threadIds } = change;
      let written;
      try {
        const items = await readMailCustomViewItems(
          ownerEmail,
          accountEmail,
          threadIds,
        );
        const visible = await filterDemoModeVisibleThreadIds({
          ownerEmail,
          accountEmail,
          threads: threadIds.map(
            (threadId) => items.get(threadId) ?? { threadId },
          ),
        });
        if (visible.size !== threadIds.length) {
          fail(
            "The conversations changed before approval. Ask me to prepare the archive again.",
            {
              errorCode: "mail_archive_preview_changed",
              statusCode: 409,
            },
          );
        }
        written = await archiveMatches({
          ownerEmail,
          accountEmail,
          criteria: "",
          threadIds,
        });
      } catch (error) {
        await recordArchiveReviewOutcome(input.id, "failed");
        throw error;
      }
      await recordArchiveReviewOutcome(
        input.id,
        written.write === "pending" ? "queued" : "archived",
      );
      return {
        message:
          written.write === "pending"
            ? "The archive is waiting on Gmail."
            : `Archived ${threadIds.length} conversations.`,
        receipt: written.receipt,
      };
    }
    case "rule":
      return turnOnApprovedRule(ownerEmail, change, {}, change.threadIds);
    case "send": {
      const sent = await sendSavedGmailDraft(change, true, true, input.id);
      return {
        message:
          sent.status === "completed"
            ? "I sent the draft."
            : "The draft is still sending.",
      };
    }
  }
}
