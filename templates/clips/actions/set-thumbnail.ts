import { defineAction } from "@agent-native/core/action";
import { writeAppState } from "@agent-native/core/application-state";
import { assertAccess } from "@agent-native/core/sharing";
import { isImageRecording } from "@shared/recording-kind";
import { and, eq, isNull, ne, or } from "drizzle-orm";
import { z } from "zod";

import { parseEdits, serializeEdits } from "../app/lib/timestamp-mapping.js";
import { getDb, schema } from "../server/db/index.js";
import { deleteSupersededHostedMedia } from "../server/lib/recording-media-cleanup.js";
import { assertRecordingNotExpired } from "../server/lib/recording-read-access.js";
import { getCurrentOwnerEmail } from "../server/lib/recordings.js";
import { uploadRecordingMedia } from "../server/lib/upload-recording-media.js";
import { requiresConfiguredVideoStorage } from "../server/lib/video-storage.js";
import { assertReadableTimeline } from "../server/lib/viewer-cuts.js";
import { decodeDataUrl } from "./lib/data-url.js";
import { assertNativeRecordingMedia } from "./lib/native-media.js";

const MAX_CAS_ATTEMPTS = 5;
const TAKEN_DOWN_FAILURE_CODE = "taken_down";
const TAKEN_DOWN_REASON =
  "This recording was removed from hosted Clips storage.";
const THUMBNAIL_STORAGE_REQUIRED_REASON =
  "No object storage is connected. Use Builder.io (free) or configure your own S3-compatible storage keys in Settings → File uploads.";

function notTakenDown() {
  return or(
    isNull(schema.recordings.failureCode),
    ne(schema.recordings.failureCode, TAKEN_DOWN_FAILURE_CODE),
  );
}

export default defineAction({
  description:
    "Set a recording's thumbnail. kind='upload' uploads a data URL; kind='frame' stores a time reference; kind='gif' uploads an animated GIF as the animated thumbnail.",
  schema: z.object({
    recordingId: z.string().describe("Recording ID"),
    kind: z
      .enum(["upload", "frame", "gif"])
      .describe(
        "Thumbnail mode: upload (image), frame (time reference), gif (animated)",
      ),
    dataUrl: z
      .string()
      .optional()
      .describe("base64 data URL — required for kind=upload and kind=gif"),
    timeMs: z.coerce
      .number()
      .int()
      .min(0)
      .optional()
      .describe("Time in ms to freeze-frame — required for kind=frame"),
    startMs: z.coerce
      .number()
      .int()
      .min(0)
      .optional()
      .describe(
        "Animated thumb start — optional for kind=gif (for round-tripping)",
      ),
    durationMs: z.coerce
      .number()
      .int()
      .min(0)
      .optional()
      .describe(
        "Animated thumb duration — optional for kind=gif (for round-tripping)",
      ),
    filename: z.string().optional(),
  }),
  mcpTool: "search",
  run: async (args) => {
    assertRecordingNotExpired(
      await assertAccess("recording", args.recordingId, "editor"),
    );

    const db = getDb();
    const ownerEmail = getCurrentOwnerEmail();

    const [existing] = await db
      .select()
      .from(schema.recordings)
      .where(eq(schema.recordings.id, args.recordingId));
    if (!existing) {
      throw new Error(`Recording not found: ${args.recordingId}`);
    }
    if (existing.failureCode === TAKEN_DOWN_FAILURE_CODE) {
      throw new Error(TAKEN_DOWN_REASON);
    }
    // A screenshot's thumbnail is the picture itself: the viewer and share
    // page serve `thumbnailUrl`, so a custom one would replace the screenshot.
    if (isImageRecording(existing)) {
      throw new Error(
        "A screenshot uses its own picture as its thumbnail. Edit the screenshot instead.",
      );
    }
    if (args.kind !== "upload") {
      assertNativeRecordingMedia(existing);
    }

    const basePatch: Record<string, unknown> = {};
    let thumbnailPatch: { kind: "url"; value: string } | undefined;
    let gifPatch: { kind: "gif"; value: string; url: string } | undefined;
    let framePatch: { kind: "frame"; value: string } | undefined;
    // The object this call uploaded, so a write that cannot land can remove it.
    let uploadedUrl: string | null = null;
    const discardUpload = () =>
      uploadedUrl && existing.storageMode === "hosted"
        ? deleteSupersededHostedMedia(uploadedUrl, {
            recordingId: args.recordingId,
          })
        : Promise.resolve();

    if (args.kind === "upload") {
      if (!args.dataUrl) throw new Error("dataUrl is required for kind=upload");
      const { bytes, mime } = decodeDataUrl(args.dataUrl);
      const uploaded = await uploadRecordingMedia({
        recordingId: args.recordingId,
        data: bytes,
        mimeType: mime,
        filename:
          args.filename ??
          `thumb-${args.recordingId}.${mime.split("/")[1] ?? "png"}`,
        ownerEmail,
        recordAsset: false,
      });
      if (!uploaded?.url && requiresConfiguredVideoStorage()) {
        throw new Error(THUMBNAIL_STORAGE_REQUIRED_REASON);
      }
      const url = uploaded?.url ?? args.dataUrl;
      if (uploaded?.url) uploadedUrl = uploaded.url;
      basePatch.thumbnailUrl = url;
      thumbnailPatch = { kind: "url", value: url };
    } else if (args.kind === "frame") {
      if (typeof args.timeMs !== "number") {
        throw new Error("timeMs is required for kind=frame");
      }
      framePatch = { kind: "frame", value: String(args.timeMs) };
      // thumbnailUrl stays whatever the last captured-frame upload was.
    } else if (args.kind === "gif") {
      if (!args.dataUrl) throw new Error("dataUrl is required for kind=gif");
      const { bytes, mime } = decodeDataUrl(args.dataUrl);
      const uploaded = await uploadRecordingMedia({
        recordingId: args.recordingId,
        data: bytes,
        mimeType: mime || "image/gif",
        filename: args.filename ?? `thumb-${args.recordingId}.gif`,
        ownerEmail,
        recordAsset: false,
      });
      if (!uploaded?.url && requiresConfiguredVideoStorage()) {
        throw new Error(THUMBNAIL_STORAGE_REQUIRED_REASON);
      }
      const url = uploaded?.url ?? args.dataUrl;
      if (uploaded?.url) uploadedUrl = uploaded.url;
      basePatch.animatedThumbnailUrl = url;
      basePatch.animatedThumbnailEnabled = true;
      gifPatch = {
        kind: "gif",
        url,
        value: JSON.stringify({
          url,
          startMs: args.startMs ?? 0,
          durationMs: args.durationMs ?? 3000,
        }),
      };
    }

    for (let attempt = 0; attempt < MAX_CAS_ATTEMPTS; attempt++) {
      const [current] =
        attempt === 0
          ? [existing]
          : await db
              .select()
              .from(schema.recordings)
              .where(eq(schema.recordings.id, args.recordingId));
      if (!current) {
        await discardUpload();
        throw new Error(`Recording not found: ${args.recordingId}`);
      }
      if (current.failureCode === TAKEN_DOWN_FAILURE_CODE) {
        await discardUpload();
        throw new Error(TAKEN_DOWN_REASON);
      }

      const previousEditsJson = current.editsJson;
      try {
        assertReadableTimeline(previousEditsJson);
      } catch (error) {
        await discardUpload();
        throw error;
      }
      const edits = parseEdits(previousEditsJson);

      if (thumbnailPatch) edits.thumbnail = thumbnailPatch;
      else if (framePatch) edits.thumbnail = framePatch;
      else if (gifPatch)
        edits.thumbnail = { kind: gifPatch.kind, value: gifPatch.value };

      const patch: Record<string, unknown> = {
        ...basePatch,
        editsJson: serializeEdits(edits),
        updatedAt: new Date().toISOString(),
      };

      try {
        assertRecordingNotExpired(
          await assertAccess("recording", args.recordingId, "editor"),
        );
      } catch (error) {
        await discardUpload();
        throw error;
      }
      const result = await db
        .update(schema.recordings)
        .set(patch)
        .where(
          and(
            eq(schema.recordings.id, args.recordingId),
            notTakenDown(),
            previousEditsJson == null
              ? isNull(schema.recordings.editsJson)
              : eq(schema.recordings.editsJson, previousEditsJson),
          ),
        )
        .returning({ id: schema.recordings.id });

      if (result.length > 0) {
        if (current.storageMode === "hosted" && uploadedUrl) {
          await deleteSupersededHostedMedia(
            basePatch.thumbnailUrl
              ? current.thumbnailUrl
              : current.animatedThumbnailUrl,
            { recordingId: args.recordingId, replacementUrl: uploadedUrl },
          );
        }
        await writeAppState("refresh-signal", { ts: Date.now() });
        console.log(`Set ${args.kind} thumbnail for ${args.recordingId}`);
        return {
          id: args.recordingId,
          kind: args.kind,
          thumbnailUrl: patch.thumbnailUrl ?? current.thumbnailUrl,
          animatedThumbnailUrl:
            patch.animatedThumbnailUrl ?? current.animatedThumbnailUrl,
          editsJson: edits,
        };
      }
      // Someone else changed editsJson between our read and write — retry
      // against the now-current value. The already-uploaded file stays
      // valid; only the editsJson merge is recomputed.
    }

    await discardUpload();
    throw new Error(
      `Could not set thumbnail on recording ${args.recordingId} after ${MAX_CAS_ATTEMPTS} concurrent attempts.`,
    );
  },
});
