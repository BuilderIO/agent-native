import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import {
  previewRestoreDesignVersion,
  restoreDesignVersion,
} from "../server/lib/design-versions.js";

export default defineAction({
  description:
    "Restore a Design to a saved history checkpoint. The current live design " +
    "is saved first, and restore fails if another collaborator is active. " +
    "Pass dryRun to list the changed, added and removed frames without restoring.",
  schema: z.object({
    designId: z.string().describe("Design project ID"),
    versionId: z.string().describe("Design history checkpoint ID"),
    dryRun: z.boolean().optional().describe("List what would change only"),
  }),
  mcpTool: "search",
  run: async ({ designId, versionId, dryRun }, context) =>
    dryRun
      ? previewRestoreDesignVersion({ designId, versionId })
      : restoreDesignVersion({ designId, versionId, context }),
});
