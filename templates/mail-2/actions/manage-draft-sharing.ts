import {
  defineAction,
  fail,
  type WriteReceipt,
} from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import {
  DraftSharingAccessError,
  DraftSharingConflictError,
  updateDraftSharing,
} from "../server/lib/draft-sharing-state.js";

const schema = z
  .object({
    draftId: z.string().min(1).max(512),
    operation: z
      .enum(["share", "unshare", "reset"])
      .describe(
        "Share the draft with the team, unshare it, or reset its record.",
      ),
  })
  .strict();

export default defineAction({
  description:
    "Share or unshare a draft's local collaboration record. No provider account or message is changed.",
  schema,
  agentTool: true,
  mcpTool: "search",
  persistInBrowser: false,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    idempotentHint: true,
    openWorldHint: false,
  },
  run: async ({ draftId, operation }) => {
    const by = getRequestUserEmail();
    if (!by) {
      fail("Sign in to update draft sharing.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }

    try {
      const result = await updateDraftSharing(draftId, operation, by);
      const summary =
        operation === "share"
          ? "Shared the draft with the team."
          : operation === "unshare"
            ? "Stopped sharing the draft."
            : "Cleared the draft sharing record.";
      const _receipt: WriteReceipt = {
        changed: result.changed,
        verified: true,
        summary,
        subject: draftId,
      };
      return { ...result, _receipt };
    } catch (error) {
      if (error instanceof DraftSharingConflictError) {
        fail(error.message, {
          errorCode: "draft_sharing_conflict",
          statusCode: 409,
        });
      }
      if (error instanceof DraftSharingAccessError) {
        fail(error.message, { errorCode: "forbidden", statusCode: 403 });
      }
      throw error;
    }
  },
});
