import { fail } from "@agent-native/core/action";
import {
  isAnStudioFlagEnabled,
  type AnStudioOwner,
} from "@agent-native/core/server";
import {
  getRequestOrgId,
  getRequestUserEmail,
} from "@agent-native/core/server/request-context";
import { getUserSetting, putUserSetting } from "@agent-native/core/settings";
import { eq } from "drizzle-orm";

import { readFusionApp } from "../../shared/full-app.js";
import { getDb, schema } from "../db/index.js";

const NEW_USER_KEY = "an-studio-new-user";

async function isOwnerRecordedNew(email: string): Promise<boolean> {
  const stored = await getUserSetting(email, NEW_USER_KEY);
  return stored?.isNew === true;
}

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
  // Apps made before Studio keep their Builder connection.
  const app = readFusionApp(row.data);
  const studio =
    !app || app.studio === true || (await isOwnerRecordedNew(owner.email));
  return studio ? owner : null;
}

export async function markAnStudioOwnerNew(email: string): Promise<void> {
  await putUserSetting(email, NEW_USER_KEY, { isNew: true });
}

export async function requireAnStudio(designId?: string): Promise<void> {
  if (await isAnStudioEnabled(designId)) return;
  fail("Design app projects are not enabled", {
    errorCode: "an_studio_disabled",
    statusCode: 412,
  });
}
