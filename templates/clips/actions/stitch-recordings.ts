import { randomUUID } from "node:crypto";

import {
  defineAction,
  fail,
  isOutsideAgentCall,
} from "@agent-native/core/action";
import { writeAppState } from "@agent-native/core/application-state";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";

import { parseEdits, serializeEdits } from "../app/lib/timestamp-mapping.js";
import { getDb, schema } from "../server/db/index.js";
import {
  isHeldForRedaction,
  readEditsRecord,
} from "../server/lib/pending-redactions.js";
import { dispatchPostFinalizeJob } from "../server/lib/post-finalize-dispatch.js";
import { recordingMadeBy } from "../server/lib/recording-made-by.js";
import {
  getCurrentOwnerEmail,
  getDefaultRecordingVisibility,
  ownerEmailMatches,
} from "../server/lib/recordings.js";
import { isS3ObjectUrlBoundToRecording } from "../server/lib/s3-upload-provider.js";
import { assertNativeRecordingMedia } from "./lib/native-media.js";

type RecordingRow = typeof schema.recordings.$inferSelect;

/**
 * Records the sources of a stitched upload that create-recording already
 * reserved and configured storage for. The row keeps its upload lifecycle;
 * only the provenance is written, and only for sources of the same
 * organization as the row.
 */
async function markStitched(
  db: ReturnType<typeof getDb>,
  uploaded: RecordingRow,
  sources: RecordingRow[],
  ids: string[],
  ownerEmail: string,
) {
  const sameOrganization = sources.every(
    (source) => source.organizationId === uploaded.organizationId,
  );
  if (!sameOrganization) {
    fail("Recordings from another organization cannot be stitched.", {
      errorCode: "stitch_organization_mismatch",
      statusCode: 403,
    });
  }
  if (!["uploading", "processing", "ready"].includes(uploaded.status)) {
    fail("This upload did not finish, so it cannot be a stitched recording.", {
      errorCode: "stitch_upload_unavailable",
      statusCode: 409,
    });
  }
  // parseEdits reads unreadable edits as empty, and saving that would wipe them.
  if (!readEditsRecord(uploaded.editsJson)) {
    fail("This recording's edits could not be read.", {
      errorCode: "stitch_edits_unreadable",
      statusCode: 409,
    });
  }
  const edits = parseEdits(uploaded.editsJson);
  if (edits.stitchedFrom && edits.stitchedFrom.join() !== ids.join()) {
    fail("This recording is already stitched from other recordings.", {
      errorCode: "stitch_sources_conflict",
      statusCode: 409,
    });
  }
  edits.stitchedFrom = ids;

  const updated = await db
    .update(schema.recordings)
    .set({
      editsJson: serializeEdits(edits),
      updatedAt: new Date().toISOString(),
    })
    .where(
      and(
        eq(schema.recordings.id, uploaded.id),
        ownerEmailMatches(schema.recordings.ownerEmail, ownerEmail),
      ),
    )
    .returning({ id: schema.recordings.id });
  if (updated.length !== 1) {
    fail("The stitched recording could not be updated.", {
      errorCode: "stitch_update_failed",
      statusCode: 503,
    });
  }
  await writeAppState("refresh-signal", { ts: Date.now() });
  return {
    id: uploaded.id,
    sourceRecordingIds: ids,
    status: uploaded.status,
  };
}

export default defineAction({
  description:
    "Stitch multiple recordings into a new recording. The client-side editor concats the video files via ffmpeg.wasm and uploads the result with create-recording plus the chunk upload; pass that recording's id as recordingId (and no videoUrl) to record the sources it was stitched from. Sources with pending redactions are refused. Returns the new recording id.",
  schema: z.object({
    recordingId: z
      .string()
      .regex(/^[a-zA-Z0-9_-]{8,128}$/)
      .optional()
      .describe(
        "Destination ID. Without videoUrl and with an existing recording of yours created by create-recording, that recording is marked as stitched from the sources. Otherwise a pre-reserved ID used to bind S3-backed media; optional for backward compatibility with other upload providers.",
      ),
    sourceRecordingIds: z
      .union([z.string(), z.array(z.string())])
      .describe("Ordered list of source recording IDs (or JSON-encoded array)"),
    title: z.string().optional().describe("Title for the stitched recording"),
    visibility: z
      .enum(["private", "org", "public"])
      .optional()
      .describe(
        "Visibility for the new recording. When omitted, uses the organization default and falls back to public.",
      ),
    videoUrl: z
      .string()
      .optional()
      .describe("URL of the pre-stitched video (from ffmpeg.wasm + upload)"),
    durationMs: z.coerce
      .number()
      .int()
      .min(0)
      .optional()
      .describe("Duration in ms of the stitched video"),
    width: z.coerce.number().int().optional(),
    height: z.coerce.number().int().optional(),
    folderId: z.string().nullish(),
  }),
  needsApproval: (args, ctx) =>
    isOutsideAgentCall(ctx) && args.visibility !== "private",
  mcpTool: "search",
  run: async (args, actionContext) => {
    const db = getDb();
    const ownerEmail = getCurrentOwnerEmail();
    const videoUrl = args.videoUrl?.trim() || null;
    if (videoUrl?.startsWith("data:")) {
      throw new Error(
        "Stitched videos must be uploaded to Builder.io or S3-compatible storage before creating a recording.",
      );
    }

    let ids: string[];
    if (typeof args.sourceRecordingIds === "string") {
      try {
        ids = JSON.parse(args.sourceRecordingIds);
      } catch {
        ids = args.sourceRecordingIds.split(",").map((s) => s.trim());
      }
    } else {
      ids = args.sourceRecordingIds;
    }
    ids = ids.filter((s) => typeof s === "string" && s.length > 0);
    if (ids.length < 2) {
      throw new Error("stitch-recordings needs at least 2 sourceRecordingIds");
    }

    const sources = await db
      .select()
      .from(schema.recordings)
      .where(
        and(
          inArray(schema.recordings.id, ids),
          ownerEmailMatches(schema.recordings.ownerEmail, ownerEmail),
        ),
      );
    if (sources.length !== ids.length) {
      throw new Error(
        `Not all source recordings were found: asked for ${ids.length}, got ${sources.length}`,
      );
    }

    const byId = new Map(sources.map((s) => [s.id, s]));
    const ordered = ids.map((id) => byId.get(id)!);
    for (const source of ordered) {
      assertNativeRecordingMedia(source);
      // The stored media is what gets copied; a pending redaction box is not
      // burned into it yet, so the stitched copy would show what it hides.
      if (isHeldForRedaction(source.editsJson, null)) {
        fail(
          "A source recording has pending redactions or edits that cannot be read. Apply or discard its redactions before stitching.",
          { errorCode: "redactions_pending", statusCode: 409 },
        );
      }
    }
    const organizationId = ordered[0].organizationId;

    if (args.recordingId && !videoUrl) {
      const uploaded = (
        await db
          .select()
          .from(schema.recordings)
          .where(
            and(
              eq(schema.recordings.id, args.recordingId),
              ownerEmailMatches(schema.recordings.ownerEmail, ownerEmail),
            ),
          )
      ).find((row) => row.id === args.recordingId);
      if (uploaded) {
        return await markStitched(db, uploaded, ordered, ids, ownerEmail);
      }
    }
    const visibility = await getDefaultRecordingVisibility(
      organizationId,
      actionContext?.userEmail ?? ownerEmail,
      args.visibility,
    );

    const totalDuration =
      args.durationMs ??
      ordered.reduce((sum, r) => sum + (r.durationMs || 0), 0);

    const width =
      args.width ?? Math.max(...ordered.map((r) => r.width || 0), 0);
    const height =
      args.height ?? Math.max(...ordered.map((r) => r.height || 0), 0);

    const id = args.recordingId ?? randomUUID();
    if (videoUrl) {
      const isBound = await isS3ObjectUrlBoundToRecording(videoUrl, id);
      if (isBound === false) {
        throw new Error(
          "The stitched upload is not bound to its destination recording.",
        );
      }
    }
    const now = new Date().toISOString();

    const edits = parseEdits("{}");
    edits.stitchedFrom = ids;
    edits.mediaStorageLayout = "external";

    await db.insert(schema.recordings).values({
      id,
      organizationId,
      orgId: organizationId,
      folderId: args.folderId ?? null,
      title: args.title?.trim() || "Stitched recording",
      ...recordingMadeBy(actionContext),
      status: videoUrl ? "ready" : "processing",
      uploadProgress: videoUrl ? 100 : 0,
      videoUrl,
      videoFormat: "mp4",
      durationMs: totalDuration,
      width,
      height,
      hasAudio: ordered.some((r) => Boolean(r.hasAudio)),
      hasCamera: ordered.some((r) => Boolean(r.hasCamera)),
      editsJson: serializeEdits(edits),
      ownerEmail,
      visibility,
      createdAt: now,
      updatedAt: now,
      thumbnailUrl: ordered[0].thumbnailUrl ?? null,
    } as any);

    if (videoUrl && !ordered[0].thumbnailUrl) {
      await dispatchPostFinalizeJob({
        recordingId: id,
        kind: "thumbnail",
        requireAccepted: true,
      });
    }

    await writeAppState("refresh-signal", { ts: Date.now() });
    if (!videoUrl) {
      await writeAppState(`recording-upload-${id}`, {
        recordingId: id,
        status: "pending-stitch-upload",
        sourceRecordingIds: ids,
        startedAt: now,
      });
    }

    console.log(
      `Created stitched recording ${id} from ${ids.length} sources (${totalDuration}ms)`,
    );

    return {
      id,
      sourceRecordingIds: ids,
      status: videoUrl ? ("ready" as const) : ("processing" as const),
      durationMs: totalDuration,
      uploadChunkUrlTemplate: videoUrl
        ? null
        : `/api/uploads/${id}/chunk?index={index}&total={total}&isFinal={isFinal}`,
    };
  },
});
