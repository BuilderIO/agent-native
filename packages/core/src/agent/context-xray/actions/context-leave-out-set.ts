import { z } from "zod";

import { defineAction } from "../../../action.js";
import {
  getRequestOrgId,
  getRequestUserEmail,
} from "../../../server/request-context.js";
import { callerOwnsOrMayStartThread } from "../../run-ownership.js";
import { setContextLeaveOut } from "../directives-store.js";
import { CONTEXT_LEAVE_OUT_ITEM_PATTERN } from "../leave-out.js";
import {
  contextXrayAuthError,
  contextXrayThreadNotFoundError,
} from "./errors.js";

export default defineAction({
  description:
    "Leave one item out of a chat's context for the rest of that chat, or put it back. Only the user decides this; it doesn't change Settings or other chats.",
  schema: z.object({
    threadId: z.string().min(1),
    item: z.string().regex(CONTEXT_LEAVE_OUT_ITEM_PATTERN),
    leftOut: z.boolean(),
  }),
  outputSchema: z.object({ items: z.array(z.string()) }),
  agentTool: false,
  toolCallable: false,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  run: async (args) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) throw contextXrayAuthError();
    if (!(await callerOwnsOrMayStartThread(ownerEmail, args.threadId))) {
      throw contextXrayThreadNotFoundError();
    }
    const items = await setContextLeaveOut({
      threadId: args.threadId,
      item: args.item,
      leftOut: args.leftOut,
      ownerEmail,
      orgId: getRequestOrgId() ?? null,
    });
    return { items: [...items].sort() };
  },
});
