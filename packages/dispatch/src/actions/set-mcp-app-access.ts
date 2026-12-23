import { defineAction, isActionContractError } from "@agent-native/core/action";
import { discoverAgents } from "@agent-native/core/server/agent-discovery";
import { z } from "zod";

import { recordAudit } from "../server/lib/dispatch-store.js";
import { setDispatchMcpAppAccessSettings } from "../server/lib/mcp-access-store.js";
import listMcpAppAccess from "./list-mcp-app-access.js";

const modeSchema = z.enum(["all-apps", "selected-apps"]);

export default defineAction({
  requiresSignedInBrowser: true,
  description:
    "Set which apps are available through Dispatch's unified MCP gateway.",
  schema: z.object({
    mode: modeSchema.describe(
      "Use all-apps to expose every discovered app, or selected-apps to allow only selectedAppIds.",
    ),
    selectedAppIds: z
      .array(z.string())
      .default([])
      .describe("App IDs to expose when mode is selected-apps."),
  }),
  // It changes who may use an app or what they may do in it: every call
  // needs the user's approval, and "always allow" is not offered.
  needsApproval: true,
  allowPersistentApproval: false,
  run: async (args) => {
    const agents = await discoverAgents("dispatch");
    const knownIds = new Set(["dispatch", ...agents.map((agent) => agent.id)]);
    const selectedAppIds = Array.from(
      new Set(
        args.selectedAppIds
          .map((id) => id.trim().toLowerCase())
          .filter(Boolean),
      ),
    );
    const unknown = selectedAppIds.filter((id) => !knownIds.has(id));
    if (unknown.length > 0) {
      throw new Error(
        `Unknown app(s): ${unknown.join(", ")}. Use list-mcp-app-access to see available app IDs.`,
      );
    }
    const saved = await setDispatchMcpAppAccessSettings({
      mode: args.mode,
      selectedAppIds,
    });
    await recordAudit({
      action: "mcp-access.updated",
      targetType: "dispatch-mcp-access",
      targetId: "unified-mcp",
      summary:
        args.mode === "all-apps"
          ? "Allowed Dispatch MCP access to all apps"
          : `Allowed Dispatch MCP access to ${selectedAppIds.length} selected app(s)`,
      metadata: { mode: args.mode, selectedAppIds },
    }).catch(() => {});

    try {
      return await listMcpAppAccess.run({});
    } catch (error) {
      // Settings are committed. Only the read of the updated app list failed.
      if (
        isActionContractError(error) &&
        ((error.statusCode === 503 &&
          error.errorCode === "workspace_app_access_unavailable") ||
          (error.statusCode === 500 &&
            error.errorCode === "workspace_app_access_record_failed"))
      ) {
        return { ...saved, listingError: error.errorCode };
      }
      throw error;
    }
  },
});
