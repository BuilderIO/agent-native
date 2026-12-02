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
import { eq } from "drizzle-orm";

import { readFusionApp } from "../../shared/full-app.js";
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

const OWNED_DESIGN_SCAN_LIMIT = 200;

async function ownsFusionApp(email: string): Promise<boolean> {
  const db = getDb();
  const runs = await db
    .select({ id: schema.designAppRuns.id })
    .from(schema.designAppRuns)
    .innerJoin(
      schema.designs,
      eq(schema.designs.id, schema.designAppRuns.designId),
    )
    .where(eq(schema.designs.ownerEmail, email))
    .limit(1);
  if (runs.length > 0) return true;
  const designs = await db
    .select({ data: schema.designs.data })
    .from(schema.designs)
    .where(eq(schema.designs.ownerEmail, email))
    .limit(OWNED_DESIGN_SCAN_LIMIT);
  return designs.some((design) => readFusionApp(design.data) !== null);
}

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

export async function serviceAccountUserId(
  ownerEmail: string,
): Promise<string | null> {
  if (!getAnStudioServiceAccountEmail()) return null;
  const record = await readRecord(ownerEmail);
  return record?.netNew ? (record.userId ?? null) : null;
}
