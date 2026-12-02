import {
  getAnStudioServiceAccountEmail,
  hasBuilderApiCredentialCustody,
  hasStoredBuilderApiOAuthGrant,
} from "@agent-native/core/server";
import {
  getRequestContext,
  getRequestUserEmail,
} from "@agent-native/core/server/request-context";
import { getUserSetting, putUserSetting } from "@agent-native/core/settings";
import { and, eq, like } from "drizzle-orm";

import { getDb, schema } from "../db/index.js";

const ACCOUNT_KEY = "an-studio-account";

interface AnStudioAccountRecord {
  netNew: boolean;
  userId?: string;
}

async function readRecord(
  email: string,
): Promise<AnStudioAccountRecord | null> {
  const stored = await getUserSetting(email, ACCOUNT_KEY);
  return stored && typeof stored.netNew === "boolean"
    ? {
        netNew: stored.netNew,
        ...(typeof stored.userId === "string" ? { userId: stored.userId } : {}),
      }
    : null;
}

async function ownsFusionApp(email: string): Promise<boolean> {
  const rows = await getDb()
    .select({ id: schema.designs.id })
    .from(schema.designs)
    .where(
      and(
        eq(schema.designs.ownerEmail, email),
        like(schema.designs.data, '%"fusionApp"%'),
      ),
    )
    .limit(1);
  return rows.length > 0;
}

/**
 * Decides once, on the person's first Design visit, whether they use the
 * service account. It is never re-checked: disconnecting deletes the saved
 * Builder grant, so a live check would let an existing user in.
 */
export async function recordAnStudioAccount(): Promise<void> {
  const email = getRequestUserEmail();
  const userId = getRequestContext()?.authUserId;
  if (!email || !userId || !getAnStudioServiceAccountEmail()) return;
  if (await readRecord(email)) return;
  const holdsBuilder =
    (await hasBuilderApiCredentialCustody()) ||
    (await hasStoredBuilderApiOAuthGrant());
  const netNew = !holdsBuilder && !(await ownsFusionApp(email));
  await putUserSetting(email, ACCOUNT_KEY, {
    netNew,
    ...(netNew ? { userId } : {}),
  });
}

/** The AN user id to send for this owner, or null when they keep their own Builder credential. */
export async function serviceAccountUserId(
  ownerEmail: string,
): Promise<string | null> {
  if (!getAnStudioServiceAccountEmail()) return null;
  const record = await readRecord(ownerEmail);
  return record?.netNew ? (record.userId ?? null) : null;
}
