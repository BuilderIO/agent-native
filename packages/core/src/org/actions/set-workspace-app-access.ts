import { z } from "zod";

import { defineAction, fail } from "../../action.js";
import { orgAdminAudit } from "../../audit/org-admin.js";
import { getRegisteredAppPermissions } from "../../authorization/manifest.js";
import { syncOrgAppEntitlement } from "../../authorization/sync.js";
import { getDbExec } from "../../db/client.js";
import { requireOrgMember } from "../actions.js";
import { invalidateMemberOrgCaches } from "../request-org-cache.js";
import { listConfiguredWorkspaceApps } from "../workspace-app-access.js";

const modeSchema = z.enum(["all", "restricted", "disabled"]);

export default defineAction({
  requiresSignedInBrowser: true,
  description:
    "Set whether a workspace application is available to all organization members, restricted to explicitly granted roles and admins, or disabled for the organization.",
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
      sql: `SELECT id, owner_email FROM workspace_apps WHERE id = ? AND org_id = ? LIMIT 1`,
      args: [appId, caller.orgId],
    });
    const workspaceRow = existing.rows[0] as
      | { id?: unknown; owner_email?: unknown }
      | undefined;

    let entitlementOwner: string | undefined;
    try {
      const ent = await db.execute({
        sql: `SELECT owner_email FROM org_app_entitlements WHERE org_id = ? AND app_id = ? LIMIT 1`,
        args: [caller.orgId, appId],
      });
      const entRow = ent.rows[0] as { owner_email?: unknown } | undefined;
      if (
        typeof entRow?.owner_email === "string" &&
        entRow.owner_email.trim()
      ) {
        entitlementOwner = entRow.owner_email.trim();
      }
    } catch (error) {
      const code =
        error && typeof error === "object"
          ? ((error as { code?: unknown; cause?: { code?: unknown } }).code ??
            (error as { cause?: { code?: unknown } }).cause?.code)
          : undefined;
      if (code !== "42P01") throw error;
    }

    const isConfigured = listConfiguredWorkspaceApps().some(
      (app) => app.id === appId,
    );
    const hasManifest = Boolean(getRegisteredAppPermissions(appId));

    if (!workspaceRow && !entitlementOwner && !isConfigured && !hasManifest) {
      fail("Workspace app not found.", {
        errorCode: "workspace_app_not_found",
        statusCode: 404,
      });
    }

    const ownerEmail =
      (typeof workspaceRow?.owner_email === "string" &&
        workspaceRow.owner_email.trim()) ||
      entitlementOwner ||
      caller.email;

    await syncOrgAppEntitlement(caller.orgId, appId, {
      ownerEmail,
      status: mode === "disabled" ? "disabled" : "active",
      accessMode: mode === "all" ? "all" : "restricted",
      updatedBy: caller.email,
    });

    if (workspaceRow) {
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
    }
    invalidateMemberOrgCaches();
    return { appId, mode };
  },
});
