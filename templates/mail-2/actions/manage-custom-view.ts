import { defineAction } from "@agent-native/core/action";
import {
  manageCustomViewInputSchema,
  manageCustomViewResultSchema,
} from "@agent-native/toolkit/app/house/custom-views";

import {
  mailCustomViews,
  requireCustomViewOwner,
} from "../server/lib/mail-custom-views.js";

export default defineAction({
  description:
    "Dismiss a Mail Custom View or undo its dismissal before it expires.",
  schema: manageCustomViewInputSchema,
  outputSchema: manageCustomViewResultSchema,
  http: { method: "POST" },
  agentTool: false,
  mcpTool: "search",
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  run: async ({ viewId, operation }) => {
    requireCustomViewOwner();
    const result =
      operation === "undo"
        ? await mailCustomViews.undo(viewId)
        : await mailCustomViews.dismiss(viewId);
    return { status: result.status };
  },
});
