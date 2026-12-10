import { z } from "zod";

import { defineAction } from "../../../action.js";
import { getRequestUserEmail } from "../../../server/request-context.js";
import { callerOwnsOrMayStartThread } from "../../run-ownership.js";
import { loadContextLeaveOut } from "../directives-store.js";
import {
  contextXrayAuthError,
  contextXrayThreadNotFoundError,
} from "./errors.js";

export default defineAction({
  description:
    "List what the signed-in user left out of one chat's context, such as their memory or their instructions.",
  schema: z.object({
    threadId: z.string().min(1),
  }),
  http: { method: "GET" },
  readOnly: true,
  outputSchema: z.object({ items: z.array(z.string()) }),
  agentTool: false,
  toolCallable: false,
  run: async (args) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) throw contextXrayAuthError();
    if (!(await callerOwnsOrMayStartThread(ownerEmail, args.threadId))) {
      throw contextXrayThreadNotFoundError();
    }
    const items = await loadContextLeaveOut(args.threadId, ownerEmail);
    return { items: [...items].sort() };
  },
});
