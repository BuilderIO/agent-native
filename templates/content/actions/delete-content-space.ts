import { defineAction, isOutsideAgentCall } from "@agent-native/core/action";
import { writeAppState } from "@agent-native/core/application-state";
import { z } from "zod";

import { getDb } from "../server/db/index.js";
import { deleteUserContentSpace } from "./_delete-content-space.js";

export default defineAction({
  description:
    "Permanently delete a user-created or disconnected local-folder Content workspace and all content inside it. Disconnect a local-folder source before deleting its workspace. Deletion removes its Content copy and stored source metadata; files in the folder are never touched. Personal and organization workspaces cannot be deleted.",
  schema: z.object({
    spaceId: z.string().trim().min(1),
  }),
  needsApproval: (_args, ctx) => isOutsideAgentCall(ctx),
  mcpTool: "search",
  run: async ({ spaceId }) => {
    const result = await deleteUserContentSpace(getDb(), spaceId);
    await writeAppState("refresh-signal", { ts: Date.now() });
    return { success: true, ...result };
  },
});
