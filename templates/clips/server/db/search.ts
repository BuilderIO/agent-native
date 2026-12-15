import { registerSearchableResource } from "@agent-native/core/search";
import { eq, inArray } from "drizzle-orm";

import { getDb, schema } from "./index.js";

/**
 * Chunks of a transcript embedded for search by meaning: about three hours of
 * talk, where the default of 12 covers about the first 15 minutes.
 */
export const TRANSCRIPT_SEMANTIC_CHUNK_LIMIT = 160;

/**
 * Recordings in the core search index, by title and description. Every row
 * is indexed by words, trashed ones included, since owners search their
 * Trash; `search-recordings` applies access and lifecycle rules live. Trashed
 * recordings aren't embedded.
 */
export const recordingSearchIndex = registerSearchableResource({
  app: "clips",
  type: "recording",
  table: schema.recordings,
  idColumn: schema.recordings.id,
  version: 1,
  semantic: true,
  load: async (ids) => {
    // guard:allow-unscoped — the indexer projects changed recordings by id with no caller; search applies access live when reading the index.
    const rows = await getDb()
      .select({
        id: schema.recordings.id,
        title: schema.recordings.title,
        description: schema.recordings.description,
        updatedAt: schema.recordings.updatedAt,
        ownerEmail: schema.recordings.ownerEmail,
        orgId: schema.recordings.orgId,
        trashedAt: schema.recordings.trashedAt,
      })
      .from(schema.recordings)
      .where(inArray(schema.recordings.id, ids));
    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      summary: row.description,
      modifiedAt: row.updatedAt,
      audience: { orgId: row.orgId, ownerEmail: row.ownerEmail },
      semantic: !row.trashedAt,
    }));
  },
});

/**
 * Transcripts in the core search index, filed under their recording's id
 * (the transcript table's key), with no title: renaming a recording never
 * sends its transcript to be embedded again. Only finished transcripts are
 * embedded, and whole, up to `TRANSCRIPT_SEMANTIC_CHUNK_LIMIT` chunks.
 */
export const transcriptSearchIndex = registerSearchableResource({
  app: "clips",
  type: "transcript",
  table: schema.recordingTranscripts,
  idColumn: schema.recordingTranscripts.recordingId,
  version: 1,
  semantic: true,
  semanticChunkLimit: TRANSCRIPT_SEMANTIC_CHUNK_LIMIT,
  load: async (ids) => {
    // guard:allow-unscoped — the indexer projects changed transcripts by recording id with no caller; search applies access live when reading the index.
    const rows = await getDb()
      .select({
        id: schema.recordingTranscripts.recordingId,
        fullText: schema.recordingTranscripts.fullText,
        status: schema.recordingTranscripts.status,
        updatedAt: schema.recordingTranscripts.updatedAt,
        ownerEmail: schema.recordings.ownerEmail,
        orgId: schema.recordings.orgId,
      })
      .from(schema.recordingTranscripts)
      .innerJoin(
        schema.recordings,
        eq(schema.recordings.id, schema.recordingTranscripts.recordingId),
      )
      .where(inArray(schema.recordingTranscripts.recordingId, ids));
    return rows.map((row) => ({
      id: row.id,
      title: "",
      body: row.fullText,
      modifiedAt: row.updatedAt,
      audience: { orgId: row.orgId, ownerEmail: row.ownerEmail },
      semantic: row.status === "ready",
    }));
  },
});

/**
 * Meetings in the core search index: title, AI summary, and the owner's
 * notes. `search-meetings` applies access live. Trashed meetings aren't
 * embedded.
 */
export const meetingSearchIndex = registerSearchableResource({
  app: "clips",
  type: "meeting",
  table: schema.meetings,
  idColumn: schema.meetings.id,
  version: 1,
  semantic: true,
  load: async (ids) => {
    // guard:allow-unscoped — the indexer projects changed meetings by id with no caller; search-meetings applies access live when reading the index.
    const rows = await getDb()
      .select({
        id: schema.meetings.id,
        title: schema.meetings.title,
        summaryMd: schema.meetings.summaryMd,
        userNotesMd: schema.meetings.userNotesMd,
        updatedAt: schema.meetings.updatedAt,
        ownerEmail: schema.meetings.ownerEmail,
        orgId: schema.meetings.orgId,
        trashedAt: schema.meetings.trashedAt,
      })
      .from(schema.meetings)
      .where(inArray(schema.meetings.id, ids));
    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      summary: row.summaryMd,
      body: row.userNotesMd,
      modifiedAt: row.updatedAt,
      audience: { orgId: row.orgId, ownerEmail: row.ownerEmail },
      semantic: !row.trashedAt,
    }));
  },
});
