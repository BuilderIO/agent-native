import { fail } from "@agent-native/core/action";
import {
  isAnStudioFlagEnabled,
  type AnStudioOwner,
} from "@agent-native/core/server";
import {
  getRequestOrgId,
  getRequestUserEmail,
} from "@agent-native/core/server/request-context";
import { eq } from "drizzle-orm";

import { readFusionApp } from "../../shared/full-app.js";
import { getDb, schema } from "../db/index.js";

export async function isAnStudioEnabled(designId?: string): Promise<boolean> {
  if (!designId) {
    return isAnStudioFlagEnabled({
      userEmail: getRequestUserEmail(),
      orgId: getRequestOrgId(),
    });
  }
  return (await getAnStudioOwner(designId)) !== null;
}

export async function getAnStudioOwner(
  designId: string,
): Promise<AnStudioOwner | null> {
  const rows = await getDb()
    .select({
      email: schema.designs.ownerEmail,
      orgId: schema.designs.orgId,
      data: schema.designs.data,
    })
    .from(schema.designs)
    .where(eq(schema.designs.id, designId))
    .limit(1);
  const row = rows.pop();
  if (!row) return null;
  const owner = { email: row.email, orgId: row.orgId };
  if (
    !(await isAnStudioFlagEnabled({
      userEmail: owner.email,
      orgId: owner.orgId,
    }))
  ) {
    return null;
  }
  const app = readFusionApp(row.data);
  return !app || app.studio === true ? owner : null;
}

export async function requireAnStudio(designId?: string): Promise<void> {
  if (await isAnStudioEnabled(designId)) return;
  fail("Design app projects are not enabled", {
    errorCode: "an_studio_disabled",
    statusCode: 412,
  });
}
