import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { requireUserEmail } from "../server/calendar-store.js";
import { setCalendarVisibility } from "../server/calendar-visibility-store.js";
import { withCallerOrgContext } from "../server/caller-org-context.js";
import { calendarVisibilityBatchSchema } from "../shared/calendar-visibility.js";

export default defineAction({
  description:
    "Set the current user's calendar visibility preferences without changing provider calendar settings.",
  schema: z.object({ updates: calendarVisibilityBatchSchema }).strict(),
  retrySafe: true,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  mcpTool: false, // changes an in-app sidebar visibility setting
  run: async ({ updates }, ctx) => {
    const ownerEmail = requireUserEmail(ctx?.userEmail);
    await withCallerOrgContext(ownerEmail, () =>
      setCalendarVisibility(ownerEmail, updates),
    );
    return { updated: updates.length };
  },
});
