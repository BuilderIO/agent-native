import { and, eq } from "drizzle-orm";

import { getDb, schema } from "../db/index.js";
import { ownerEmailMatches } from "./recordings.js";

/**
 * The org that keys a recording's per-owner scratch and marker state: the org
 * persisted on its row, never whichever org the request happens to be acting
 * in. A request with no matching row keeps its own org; its handler 404s
 * before touching any recording state.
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
    )
    .limit(1);
  return row ? (row.orgId ?? undefined) : requestOrgId;
}
