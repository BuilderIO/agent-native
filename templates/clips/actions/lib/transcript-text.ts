import { createHash } from "node:crypto";

import { sql, type SQL } from "drizzle-orm";

import { schema } from "../../server/db/index.js";

/**
 * True when a transcript row carries any spoken text, in either the flat text
 * or at least one non-empty segment. NULL for a missing (left-joined) row.
 */
export function transcriptHasTextSql(
  transcripts: typeof schema.recordingTranscripts = schema.recordingTranscripts,
): SQL<boolean | null> {
  return sql<boolean | null>`(
    TRIM(${transcripts.fullText}) <> ''
    OR ${transcripts.segmentsJson} ~ '"text":"[^"]'
  )`;
}

export function transcriptContentRevision(
  transcript:
    | { fullText?: string | null; segmentsJson?: string | null }
    | undefined,
) {
  if (!transcript) return null;
  return createHash("md5")
    .update(
      `${transcript.fullText ?? ""}\x1f${transcript.segmentsJson ?? "[]"}`,
    )
    .digest("hex");
}

export function transcriptUnchanged(
  recordingId: string,
  revision: string | null,
) {
  const t = schema.recordingTranscripts;
  return sql<boolean>`(
    SELECT md5(${t.fullText} || chr(31) || ${t.segmentsJson})
    FROM ${t} WHERE ${t.recordingId} = ${recordingId}
  ) IS NOT DISTINCT FROM ${revision}`;
}
