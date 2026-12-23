import { and, eq } from "drizzle-orm";
import { createError } from "h3";

import { getDb, schema } from "../db/index.js";
import { ownerEmailMatches } from "./recordings.js";

export async function recordingStateOrgId(
  recordingId: string,
  ownerEmail: string,
  requestOrgId: string | null | undefined,
): Promise<string | null> {
  if (
    requestOrgId !== null &&
    (!requestOrgId ||
      requestOrgId.trim() !== requestOrgId ||
      requestOrgId === "__legacy__" ||
      requestOrgId === "__personal__")
  ) {
    throw createError({
      statusCode: 503,
      message: "Recording scope is unavailable.",
    });
  }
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
  if (!row && requestOrgId !== null) return requestOrgId;
  if (!row)
    throw createError({ statusCode: 404, message: "Recording not found" });
  const orgId = row.orgId;
  if (orgId !== requestOrgId) {
    throw createError({ statusCode: 404, message: "Recording not found" });
  }
  return orgId;
}
