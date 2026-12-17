import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { requireUserEmail } from "../server/calendar-store.js";
import { withCallerOrgContext } from "../server/caller-org-context.js";
import { listHoldGroups } from "../server/hold-group-store.js";

export default defineAction({
  description:
    "List the signed-in user's availability holds: the groups of time ranges they marked as bookable, with each group's duration, time zone, repeat weekdays, status and visibility.",
  schema: z.object({}),
  http: { method: "GET" },
  readOnly: true,
  mcpTool: true,
  run: async (_args, ctx) => {
    const ownerEmail = requireUserEmail(ctx?.userEmail);
    return withCallerOrgContext(
      ownerEmail,
      async () => ({ holdGroups: await listHoldGroups(ownerEmail) }),
      { preservePersonalScope: true },
    );
  },
});
