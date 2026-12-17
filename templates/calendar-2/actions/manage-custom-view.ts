import {
  manageCustomViewInputSchema,
  manageCustomViewResultSchema,
} from "@agent-native/toolkit/app/house/custom-views";
import { defineAction } from "@agent-native/core/action";

import { calendarCustomViews } from "../server/calendar-custom-views.js";
import { requireUserEmail } from "../server/calendar-store.js";

export default defineAction({
  description:
    "Dismiss a Calendar Custom View or undo its dismissal before it expires.",
  schema: manageCustomViewInputSchema,
  outputSchema: manageCustomViewResultSchema,
  http: { method: "POST" },
  agentTool: false,
  mcpTool: true,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  run: async ({ viewId, operation }, ctx) => {
    requireUserEmail(ctx?.userEmail);
    const result =
      operation === "undo"
        ? await calendarCustomViews.undo(viewId)
        : await calendarCustomViews.dismiss(viewId);
    return { status: result.status };
  },
});
