import { defineAction, isOutsideAgentCall } from "@agent-native/core/action";
import { writeAppState } from "@agent-native/core/application-state";
import { assertAccess } from "@agent-native/core/sharing";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";

import { DEFAULT_EDITS, parseEdits } from "../app/lib/timestamp-mapping.js";
import { getDb, schema } from "../server/db/index.js";
import { assertRecordingNotExpired } from "../server/lib/recording-read-access.js";
import { syncViewerCopy, saveViewerCuts } from "../server/lib/viewer-cuts.js";
import { assertNativeRecordingMedia } from "./lib/native-media.js";

const MAX_CAS_ATTEMPTS = 5;

export default defineAction({
  description:
    "Reset a recording's edits (trims, blurs, thumbnail spec) back to defaults. Chapters and uploaded thumbnail URLs are kept.",
  schema: z.object({
    recordingId: z.string().describe("Recording ID"),
  }),
  needsApproval: (_args, ctx) => isOutsideAgentCall(ctx),
  mcpTool: "search",
  run: async (args) => {
    const access = assertRecordingNotExpired(
      await assertAccess("recording", args.recordingId, "editor"),
    );
    const ownerEmail = (access.resource as { ownerEmail?: string }).ownerEmail;

    const db = getDb();

    for (let attempt = 0; attempt < MAX_CAS_ATTEMPTS; attempt++) {
      const [existing] = await db
        .select()
        .from(schema.recordings)
        .where(eq(schema.recordings.id, args.recordingId));
      if (!existing) {
        throw new Error(`Recording not found: ${args.recordingId}`);
      }
      assertNativeRecordingMedia(existing);

      const previousEditsJson = existing.editsJson;
      const existingEdits = parseEdits(previousEditsJson);

      const edits = {
        ...DEFAULT_EDITS,
        ...(existingEdits.stitchedFrom
          ? { stitchedFrom: existingEdits.stitchedFrom }
          : {}),
        ...(existingEdits.mediaStorageLayout
          ? { mediaStorageLayout: existingEdits.mediaStorageLayout }
          : {}),
        ...(existingEdits.rewindPreRollId
          ? { rewindPreRollId: existingEdits.rewindPreRollId }
          : {}),
      };
      const nextEditsJson = saveViewerCuts(
        previousEditsJson,
        edits,
        ownerEmail,
      );
      const result = await db
        .update(schema.recordings)
        .set({
          editsJson: nextEditsJson,
          updatedAt: new Date().toISOString(),
        })
        .where(
          and(
            eq(schema.recordings.id, args.recordingId),
            previousEditsJson == null
              ? isNull(schema.recordings.editsJson)
              : eq(schema.recordings.editsJson, previousEditsJson),
          ),
        )
        .returning({ id: schema.recordings.id });

      if (result.length > 0) {
        await syncViewerCopy(
          args.recordingId,
          previousEditsJson,
          nextEditsJson,
          ownerEmail,
        );
        await writeAppState("refresh-signal", { ts: Date.now() });
        console.log(`Cleared edits on ${args.recordingId}`);
        return { id: args.recordingId, editsJson: edits };
      }
      // Someone else changed editsJson between our read and write — retry
      // against the now-current value.
    }

    throw new Error(
      `Could not clear edits on recording ${args.recordingId} after ${MAX_CAS_ATTEMPTS} concurrent attempts.`,
    );
  },
});
