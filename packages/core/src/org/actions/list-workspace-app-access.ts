import { z } from "zod";

import { defineAction, fail } from "../../action.js";
import { getDbExec } from "../../db/client.js";
import { requireOrgMember } from "../actions.js";
import {
  currentWorkspaceAppInventoryForAccessList,
  listConfiguredWorkspaceApps,
  unbuiltWorkspaceAppIds,
} from "../workspace-app-access.js";

export default defineAction({
  description:
    "List the workspace applications and their organization access mode.",
  http: { method: "GET" },
  schema: z.object({}),
  run: async (_args, ctx) => {
    const caller = await requireOrgMember(ctx, true);
    const inventory = await currentWorkspaceAppInventoryForAccessList(caller);
    const unavailable = inventory?.status === "unavailable" ? inventory : null;
    const status = unavailable?.upstreamStatus;
    if (status === 401 || status === 403) {
      fail("Workspace app inventory access denied.", {
        statusCode: status,
        errorCode: "workspace_inventory_denied",
      });
    }
    const mounted = inventory?.status === "available" ? inventory.apps : null;
    const configured = mounted ? [] : listConfiguredWorkspaceApps();
    if (unavailable && !configured.length) {
      fail(`Workspace app inventory unavailable: ${unavailable.reason}`, {
        statusCode: 503,
        errorCode: "workspace_inventory_unavailable",
      });
    }
    const result = await getDbExec().execute({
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
            canManage: true,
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
    // An empty live inventory is authoritative. Only a standalone app
    // without a workspace catalog may show all its organization rows.
    const active = mounted ?? configured;
    if (mounted && !mounted.length) apps.clear();
    for (const id of unbuiltWorkspaceAppIds(apps.keys(), active))
      apps.delete(id);
    for (const app of active) {
      if (!apps.has(app.id)) apps.set(app.id, { ...app, canManage: false });
    }
    return {
      ...(unavailable ? { inventoryFallback: unavailable.reason } : {}),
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
