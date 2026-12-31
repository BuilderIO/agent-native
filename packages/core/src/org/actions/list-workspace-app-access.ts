import { z } from "zod";

import { defineAction } from "../../action.js";
import { listRegisteredAppPermissions } from "../../authorization/manifest.js";
import { getDbExec } from "../../db/client.js";
import { requireOrgMember } from "../actions.js";
import {
  listConfiguredWorkspaceApps,
  unbuiltWorkspaceAppIds,
} from "../workspace-app-access.js";

function isMissingTableError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const e = error as {
    code?: unknown;
    cause?: { code?: unknown };
    message?: unknown;
  };
  const code = e.code ?? e.cause?.code;
  if (code === "42P01") return true;
  const msg = String(e.message ?? "").toLowerCase();
  return msg.includes("org_app_entitlements") && msg.includes("does not exist");
}

export default defineAction({
  description:
    "List the workspace applications and their organization access mode.",
  http: { method: "GET" },
  schema: z.object({}),
  run: async (_args, ctx) => {
    const caller = await requireOrgMember(ctx, true);
    const db = getDbExec();
    const result = await db.execute({
      sql: `SELECT id, name, description, path, visibility, org_enabled
            FROM workspace_apps
            WHERE org_id = ?
            ORDER BY LOWER(name), id`,
      args: [caller.orgId],
    });
    const apps = new Map(
      result.rows.map((row) => {
        const id = String(row.id ?? "");
        return [
          id,
          {
            id,
            name: String(row.name ?? row.id ?? ""),
            description:
              typeof row.description === "string" ? row.description : null,
            path: String(row.path ?? ""),
            mode:
              row.org_enabled === false ||
              row.org_enabled === 0 ||
              row.org_enabled === "false" ||
              row.org_enabled === "0"
                ? "disabled"
                : row.visibility === "private"
                  ? "restricted"
                  : "all",
          },
        ];
      }),
    );

    const configuredApps = listConfiguredWorkspaceApps();
    for (const id of unbuiltWorkspaceAppIds(apps.keys(), configuredApps)) {
      apps.delete(id);
    }

    const manifests = listRegisteredAppPermissions();
    const manifestById = new Map(manifests.map((m) => [m.appId, m]));

    // Deployment-configured workspace apps are shared by every organization.
    // Manifest-registered apps default to "restricted" (admins/creator only)
    // unless their manifest explicitly opts into "all-members".
    for (const configured of configuredApps) {
      if (apps.has(configured.id)) continue;
      const manifest = manifestById.get(configured.id);
      const mode =
        manifest?.catalog.defaultOrgAccess === "admins-only"
          ? "restricted"
          : "all";
      apps.set(configured.id, {
        id: configured.id,
        name: configured.name,
        description: configured.description,
        path: configured.path,
        mode,
      });
    }

    for (const manifest of manifests) {
      if (apps.has(manifest.appId)) continue;
      apps.set(manifest.appId, {
        id: manifest.appId,
        name: manifest.catalog.label,
        description: null,
        path: `/${manifest.appId}`,
        mode:
          manifest.catalog.defaultOrgAccess === "all-members"
            ? "all"
            : "restricted",
      });
    }

    // Apply authoritative per-org entitlement rows when present.
    try {
      const entResult = await db.execute({
        sql: `SELECT app_id, status, access_mode
              FROM org_app_entitlements
              WHERE org_id = ?`,
        args: [caller.orgId],
      });
      const entRows = entResult.rows
        .map((row) => ({
          appId: typeof row.app_id === "string" ? row.app_id.trim() : "",
          status: row.status,
          access_mode: row.access_mode,
        }))
        .filter((row) => row.appId.length > 0);
      const unbuiltEntIds = new Set(
        unbuiltWorkspaceAppIds(
          entRows.map((row) => row.appId),
          configuredApps,
        ),
      );
      for (const row of entRows) {
        const mode =
          row.status === "disabled"
            ? "disabled"
            : row.access_mode === "all"
              ? "all"
              : "restricted";
        const existing = apps.get(row.appId);
        if (existing) {
          existing.mode = mode;
        } else {
          const manifest = manifestById.get(row.appId);
          if (!manifest && unbuiltEntIds.has(row.appId)) continue;
          apps.set(row.appId, {
            id: row.appId,
            name: manifest?.catalog.label ?? row.appId,
            description: null,
            path: `/${row.appId}`,
            mode,
          });
        }
      }
    } catch (error) {
      if (!isMissingTableError(error)) throw error;
    }

    return {
      apps: [...apps.values()].sort((a, b) =>
        a.name.toLowerCase() < b.name.toLowerCase()
          ? -1
          : a.name.toLowerCase() > b.name.toLowerCase()
            ? 1
            : a.id.localeCompare(b.id),
      ),
    };
  },
});
