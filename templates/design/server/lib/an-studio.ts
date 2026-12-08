import { fail } from "@agent-native/core/action";
import {
  canAuthorizeBuilderApiRequest,
  isAnStudioFlagEnabled,
  type AnStudioOwner,
} from "@agent-native/core/server";
import {
  getRequestOrgId,
  getRequestUserEmail,
} from "@agent-native/core/server/request-context";
import { getUserSetting, putUserSetting } from "@agent-native/core/settings";
import { and, eq, like } from "drizzle-orm";

import { getDb, schema } from "../db/index.js";

const NEW_USER_KEY = "an-studio-new-user";
const BUILDER_RUN_SCOPE = "builder:agents:run";

async function isRecordedNewUser(email: string): Promise<boolean> {
  const stored = await getUserSetting(email, NEW_USER_KEY);
  if (stored) return stored.isNew === true;
  const ownsApp = await getDb()
    .select({ id: schema.designs.id })
    .from(schema.designs)
    .where(
      and(
        eq(schema.designs.ownerEmail, email),
        like(schema.designs.data, '%"fusionApp"%'), // guard:allow-blob-predicate — runs once per user, on their first visit
      ),
    )
    .limit(1);
  const isNew =
    ownsApp.length === 0 &&
    !(await canAuthorizeBuilderApiRequest(BUILDER_RUN_SCOPE));
  await putUserSetting(email, NEW_USER_KEY, { isNew });
  return isNew;
}

async function isOwnerRecordedNew(email: string): Promise<boolean> {
  const stored = await getUserSetting(email, NEW_USER_KEY);
  return stored?.isNew === true;
}

export async function isAnStudioEnabled(designId?: string): Promise<boolean> {
  if (!designId) {
    const userEmail = getRequestUserEmail();
    const flagOn = await isAnStudioFlagEnabled({
      userEmail,
      orgId: getRequestOrgId(),
    });
    return flagOn && (!userEmail || (await isRecordedNewUser(userEmail)));
  }
  return (await getAnStudioOwner(designId)) !== null;
}

/** The design's owner when AN Studio is on for that design, else null. */
export async function getAnStudioOwner(
  designId: string,
): Promise<AnStudioOwner | null> {
  const rows = await getDb()
    .select({
      email: schema.designs.ownerEmail,
      orgId: schema.designs.orgId,
    })
    .from(schema.designs)
    .where(eq(schema.designs.id, designId))
    .limit(1);
  const owner = rows.pop();
  if (!owner) return null;
  const enabled =
    (await isAnStudioFlagEnabled({
      userEmail: owner.email,
      orgId: owner.orgId,
    })) && (await isOwnerRecordedNew(owner.email));
  return enabled ? owner : null;
}

/** An owner who already had a Builder account keeps today's Design. */
export async function markAnStudioOwnerExisting(email: string): Promise<void> {
  await putUserSetting(email, NEW_USER_KEY, { isNew: false });
}

/** A successor who received a Studio key takes over the departed owner's apps. */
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
