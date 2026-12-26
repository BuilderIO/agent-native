import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { defineAction, isOutsideAgentCall } from "../../action.js";
import { invalidateCollabAccessCache } from "../../server/poll.js";
import { assertAccess } from "../access.js";
import { forgetDirectShares } from "../direct-shares.js";
import { normalizePrincipalId, principalIdMatches } from "../grant.js";
import { requireShareableResource } from "../registry.js";
import { ROLE_RANK, type ShareRole } from "../schema.js";
import { removeShareFromFollowers, sharedRole } from "../share-followers.js";
import { assertWidgetShareWriteGrant } from "../widget-grant.js";
import { resourceSharingChange } from "./change-result.js";
import {
  getExtensionShareChangeTargets,
  notifyExtensionShareChanged,
} from "./extension-change.js";

export default defineAction({
  description:
    "Revoke a previously granted share. Owner or admin role required. Some types carry related resources with it, such as a Content page's sub-pages: the principal also comes off each one the caller can manage, unless it gives them a stronger role, or was shared with them on its own or under a sub-page that was, and `followersChanged` says how many changed.",
  toolCallable: false,
  schema: z.object({
    resourceType: z.string(),
    resourceId: z.string(),
    principalType: z.enum(["user", "group", "org"]),
    principalId: z.string(),
  }),
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: false,
  },
  needsApproval: (_args, ctx) =>
    isOutsideAgentCall(ctx) && !ctx?.mcpDirectoryWidgetWrite,
  mcpTool: "search",
  run: async (args, ctx) => {
    assertWidgetShareWriteGrant(ctx, "unshare-resource", args);
    const reg = requireShareableResource(args.resourceType);
    const access = await assertAccess(
      args.resourceType,
      args.resourceId,
      "admin",
    );
    const beforeExtensionTargets = await getExtensionShareChangeTargets(
      args.resourceType,
      args.resourceId,
    );
    const db = reg.getDb() as any;
    const principalId = normalizePrincipalId(
      args.principalType,
      args.principalId,
    );
    const previousRole = await sharedRole({ ...args, principalId });
    const fromFollowers = {
      resourceType: args.resourceType,
      resource: access.resource,
      principalType: args.principalType,
      principalId,
      previousRole,
    };
    const followersChanged = new Set(
      await removeShareFromFollowers(fromFollowers),
    );
    const deletedRows: Array<{ id: string; role: ShareRole }> = await db
      .delete(reg.sharesTable)
      .where(
        and(
          eq(reg.sharesTable.resourceId, args.resourceId),
          eq(reg.sharesTable.principalType, args.principalType),
          principalIdMatches(reg.sharesTable, args.principalType, principalId),
        ),
      )
      .returning({ id: reg.sharesTable.id, role: reg.sharesTable.role });
    const deleted = deletedRows.length > 0;
    invalidateCollabAccessCache(args.resourceType, args.resourceId);
    if (reg.shareFollowers) {
      await forgetDirectShares(
        args.resourceType,
        deletedRows.map((row) => row.id),
      );
    }
    const removedRole = deletedRows.reduce<ShareRole | null>(
      (strongest, row) =>
        !strongest || ROLE_RANK[row.role] > ROLE_RANK[strongest]
          ? row.role
          : strongest,
      previousRole,
    );
    for (const id of await removeShareFromFollowers({
      ...fromFollowers,
      previousRole: removedRole,
    })) {
      followersChanged.add(id);
    }
    await notifyExtensionShareChanged(
      args.resourceType,
      args.resourceId,
      beforeExtensionTargets,
    );
    return {
      ok: true,
      ...(followersChanged.size
        ? { followersChanged: followersChanged.size }
        : {}),
      ...(deleted
        ? {
            change: resourceSharingChange(
              reg,
              access.resource,
              "deleted",
              `${args.principalType}:${principalId}`,
            ).change,
          }
        : {}),
    };
  },
});
