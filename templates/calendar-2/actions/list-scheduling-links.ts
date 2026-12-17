import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { requireUserEmail } from "../server/calendar-store.js";
import { withCallerOrgContext } from "../server/caller-org-context.js";
import { listSchedulingLinks } from "../server/scheduling-link-store.js";

export default defineAction({
  description:
    "List the signed-in user's saved one-off and recurring availability links.",
  schema: z.object({}),
  http: { method: "GET" },
  readOnly: true,
  mcpTool: true,
  run: async (_args, ctx) => {
    const ownerEmail = requireUserEmail(ctx?.userEmail);
    return withCallerOrgContext(
      ownerEmail,
      () => listSchedulingLinks(ownerEmail),
      { preservePersonalScope: true },
    );
  },
});
