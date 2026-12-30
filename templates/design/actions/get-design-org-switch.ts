import { defineAction } from "@agent-native/core/action";
import { isOrgMember } from "@agent-native/core/org";
import { getRequestOrgId } from "@agent-native/core/server/request-context";
import {
  currentAccess,
  resolveAccess,
  roleSatisfies,
} from "@agent-native/core/sharing";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";

export default defineAction({
  description:
    "Find the organization to switch to so the caller can edit a design shared with everyone in that organization. Returns null when no switch would grant edit access.",
  schema: z.object({ designId: z.string().describe("Design id") }),
  outputSchema: z.object({ orgId: z.string() }).nullable(),
  readOnly: true,
  agentTool: false,
  http: { method: "GET" },
  run: async ({ designId }, ctx) => {
    const userEmail = ctx?.userEmail;
    if (!userEmail || currentAccess().authCapability) return null;

    const designs: { orgId: string | null }[] = await getDb()
      .select({ orgId: schema.designs.orgId })
      .from(schema.designs)
      .where(eq(schema.designs.id, designId))
      .limit(1);
    const orgId = designs[0]?.orgId;
    if (!orgId || orgId === getRequestOrgId()) return null;

    const current = await resolveAccess("design", designId, undefined, {
      skipResourceBody: true,
    });
    if (current && roleSatisfies(current.role, "editor")) return null;
    if (!(await isOrgMember(orgId, userEmail))) return null;

    const inOrg = await resolveAccess(
      "design",
      designId,
      { userEmail, orgId },
      { skipResourceBody: true },
    );
    return inOrg && roleSatisfies(inOrg.role, "editor") ? { orgId } : null;
  },
});
