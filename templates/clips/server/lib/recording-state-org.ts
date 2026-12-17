import { and, eq } from "drizzle-orm";
import { createError } from "h3";

import { getDb, schema } from "../db/index.js";
import { ownerEmailMatches } from "./recordings.js";

export async function recordingStateOrgId(
  recordingId: string,
  ownerEmail: string,
  requestOrgId: string | undefined,
): Promise<string | undefined> {
  const rows = await getDb()
    .select({ orgId: schema.recordings.orgId })
    .from(schema.recordings)
    .where(
      and(
        eq(schema.recordings.id, recordingId),
        ownerEmailMatches(schema.recordings.ownerEmail, ownerEmail),
      ),
    );
  const row = rows.length > 0 ? rows[0] : undefined;
  if (!row) return requestOrgId;
  const orgId = row.orgId ?? undefined;
  if (orgId !== requestOrgId) {
    throw createError({ statusCode: 404, message: "Recording not found" });
  }
  return orgId;
}
