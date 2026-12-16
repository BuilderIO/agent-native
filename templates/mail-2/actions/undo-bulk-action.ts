import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import {
  beginBulkActionUndo,
  completeBulkActionUndo,
} from "../server/lib/bulk-actions-store.js";
import { authorizeMailConnectorWrite } from "../server/lib/mail-connector-write.js";

export default defineAction({
  description:
    "Undo a bulk archive, such as one match-and-act made. Use operation restore with the id from its receipt: every thread it archived goes back to the inbox in one write. Begin and complete are the Bulk Actions dialog's own two steps, where the client restores the threads in between.",
  schema: z
    .object({
      id: z.string().min(1),
      operation: z.enum(["restore", "begin", "complete"]),
    })
    .strict(),
  http: { method: "POST" },
  agentTool: true,
  mcpTool: true,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: true,
  },
  authorize: authorizeMailConnectorWrite,
  needsApproval: ({ operation }) => operation === "restore",
  allowPersistentApproval: false,
  persistInBrowser: false,
  run: async ({ id, operation }) => {
    const owner = getRequestUserEmail();
    if (!owner)
      fail("Sign in to undo a bulk action.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    if (operation === "complete") {
      const action = await completeBulkActionUndo(owner, id);
      if (!action)
        fail("That bulk action is no longer in your history.", {
          errorCode: "bulk_action_not_found",
          statusCode: 404,
        });
      return { action, threadIds: [] };
    }
    const result = await beginBulkActionUndo(owner, id);
    if (!result.record)
      fail("That bulk action is no longer in your history.", {
        errorCode: "bulk_action_not_found",
        statusCode: 404,
      });
    const { record, threadIds } = result;
    if (operation === "begin" || threadIds.length === 0)
      return { action: record, threadIds };
    const { restoreArchivedMatches } =
      await import("../server/lib/mail-match-write.js");
    await restoreArchivedMatches(owner, record);
    return { action: await completeBulkActionUndo(owner, id), threadIds };
  },
});
