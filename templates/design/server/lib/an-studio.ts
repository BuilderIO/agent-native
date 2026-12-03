import { fail } from "@agent-native/core/action";
import { isAnStudioFlagEnabled } from "@agent-native/core/server";
import {
  getRequestOrgId,
  getRequestUserEmail,
} from "@agent-native/core/server/request-context";
import { eq } from "drizzle-orm";

import { getDb, schema } from "../db/index.js";

export async function isAnStudioEnabled(designId?: string): Promise<boolean> {
  if (!designId) {
    return isAnStudioFlagEnabled({
      userEmail: getRequestUserEmail(),
      orgId: getRequestOrgId(),
    });
  }
  const rows = await getDb()
    .select({
      userEmail: schema.designs.ownerEmail,
      orgId: schema.designs.orgId,
    })
    .from(schema.designs)
    .where(eq(schema.designs.id, designId))
    .limit(1);
  const owner = rows.pop();
  return owner ? isAnStudioFlagEnabled(owner) : false;
}

export async function requireAnStudio(designId?: string): Promise<void> {
  if (await isAnStudioEnabled(designId)) return;
  fail("Design app projects are not enabled", {
    errorCode: "an_studio_disabled",
    statusCode: 412,
  });
}
