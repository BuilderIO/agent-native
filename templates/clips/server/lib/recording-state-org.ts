import { and, eq } from "drizzle-orm";
import { createError } from "h3";

import { getDb, schema } from "../db/index.js";
import { ownerEmailMatches } from "./recordings.js";

/**
 * The org that keys a recording's per-owner scratch and marker state: the org
 * persisted on its row. Requests must already be scoped to that org; a recording
 * id cannot move an authenticated request into a different organization.
 */
export async function recordingStateOrgId(
  recordingId: string,
  ownerEmail: string,
  requestOrgId: string | undefined,
): Promise<string | undefined> {
  const [row] = await getDb()
    .select({ orgId: schema.recordings.orgId })
    .from(schema.recordings)
    .where(
      and(
        eq(schema.recordings.id, recordingId),
        ownerEmailMatches(schema.recordings.ownerEmail, ownerEmail),
      ),
    );
  if (!row) return requestOrgId;
  const orgId = row.orgId ?? undefined;
  if (orgId !== requestOrgId) {
    throw createError({ statusCode: 404, message: "Recording not found" });
  }
  return orgId;
}
