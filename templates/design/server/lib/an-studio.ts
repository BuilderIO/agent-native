import { fail } from "@agent-native/core/action";
import { evaluateFeatureFlag } from "@agent-native/core/feature-flags";
import { AN_STUDIO_FLAG } from "@agent-native/core/feature-flags/registry";
import { canAuthorizeBuilderApiRequest } from "@agent-native/core/server";
import {
  getRequestOrgId,
  getRequestUserEmail,
} from "@agent-native/core/server/request-context";
import { getUserSetting, putUserSetting } from "@agent-native/core/settings";
import { and, eq, like } from "drizzle-orm";

import { getDb, schema } from "../db/index.js";

const NEW_USER_KEY = "an-studio-new-user";
const BUILDER_RUN_SCOPE = "builder:agents:run";

// Decided once on the user's first visit and never re-checked: disconnecting
// Builder deletes the saved grant, so a live check would admit existing users.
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

export async function isAnStudioEnabled(): Promise<boolean> {
  const userEmail = getRequestUserEmail();
  const flagOn = await evaluateFeatureFlag(AN_STUDIO_FLAG.key, {
    ...(userEmail ? { userEmail } : {}),
    orgId: getRequestOrgId() ?? null,
  });
  return flagOn && (!userEmail || (await isRecordedNewUser(userEmail)));
}

export async function requireAnStudio(): Promise<void> {
  if (await isAnStudioEnabled()) return;
  fail("Design app projects are not enabled", {
    errorCode: "an_studio_disabled",
    statusCode: 412,
  });
}
