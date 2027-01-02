import { z } from "zod";

import { defineAction, fail } from "../../action.js";
import { orgAdminAudit } from "../../audit/org-admin.js";
import { getDbExec } from "../../db/client.js";
import { requireOrgMember } from "../actions.js";
import { invalidateMemberOrgCaches } from "../request-org-cache.js";

const modeSchema = z.enum(["all", "restricted", "disabled"]);

export default defineAction({
  requiresSignedInBrowser: true,
  description:
    "Set whether a workspace application is available to all organization members, restricted to existing shares, or disabled for the organization.",
  schema: z.object({
    appId: z.string().trim().min(1).max(200),
    mode: modeSchema,
  }),
  audit: orgAdminAudit({
    targetType: "workspace-app-access",
    targetId: (args) => args.appId,
    summary: (args) => `Set ${args.appId} workspace access to ${args.mode}`,
  }),
  // It changes who may use an app or what they may do in it: every call
  // needs the user's approval, and "always allow" is not offered.
  needsApproval: true,
  allowPersistentApproval: false,
  run: async ({ appId, mode }, ctx) => {
    const caller = await requireOrgMember(ctx, true);
    const db = getDbExec();
    const existing = await db.execute({
      sql: `SELECT id FROM workspace_apps WHERE id = ? AND org_id = ? LIMIT 1`,
      args: [appId, caller.orgId],
    });
    if (!existing.rows[0])
      fail("Workspace app not found.", {
        errorCode: "workspace_app_not_found",
        statusCode: 404,
      });
    await db.execute({
      sql: `UPDATE workspace_apps
            SET visibility = ?, org_enabled = ?, updated_at = ?
            WHERE id = ? AND org_id = ?`,
      args: [
        mode === "all" ? "org" : "private",
        mode === "disabled" ? false : true,
        Date.now(),
        appId,
        caller.orgId,
      ],
    });
    invalidateMemberOrgCaches();
    return { appId, mode };
  },
});
