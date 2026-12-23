import { defineAction } from "@agent-native/core/action";
import { writeAppState } from "@agent-native/core/application-state";
import { assertAccess } from "@agent-native/core/sharing";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { readEarlierAudioRemovedAt } from "../server/lib/earlier-audio-removal.js";
import { assertRecordingNotExpired } from "../server/lib/recording-read-access.js";
import { withFullVideoAiInstructions } from "../shared/clips-ai-prefs.js";
import cleanupTranscript from "./cleanup-transcript.js";
import {
  queueAiRequest,
  withAiRequestStatusInstructions,
} from "./lib/ai-request-status.js";
import { readIncludeFullVideoInAi } from "./lib/clips-ai-prefs.js";
import {
  transcriptContentRevision,
  transcriptUnchanged,
} from "./lib/transcript-text.js";

export default defineAction({
  description:
    "Ask the agent to regenerate this recording's description/summary based on its transcript (and the full video when Include full video is enabled).",
  schema: z.object({
    recordingId: z.string().describe("Recording ID"),
    onlyIfEmpty: z.boolean().optional(),
    openInChat: z
      .boolean()
      .optional()
      .describe(
        "When true, focus the queued generation request in the agent chat instead of keeping it hidden.",
      ),
  }),
  mcpTool: "search",
  run: async (args) => {
    assertRecordingNotExpired(
      await assertAccess("recording", args.recordingId, "editor"),
    );

    const db = getDb();
    // Read before anything the model sees: a removal after this read fails the
    // check below, and one before it has already reset what is read next.
    const earlierAudioRemovedAt = await readEarlierAudioRemovedAt(
      db,
      args.recordingId,
    );
    const [rec] = await db
      .select({
        id: schema.recordings.id,
        title: schema.recordings.title,
        description: schema.recordings.description,
      })
      .from(schema.recordings)
      .where(eq(schema.recordings.id, args.recordingId))
      .limit(1);
    if (!rec) throw new Error(`Recording not found: ${args.recordingId}`);

    if (args.onlyIfEmpty && rec.description?.trim()) {
      return {
        updated: false,
        skipped: true,
        reason: "description_changed",
        recordingId: args.recordingId,
      };
    }
    const [transcript] = await db
      .select()
      .from(schema.recordingTranscripts)
      .where(eq(schema.recordingTranscripts.recordingId, args.recordingId))
      .limit(1);

    const revision = transcriptContentRevision(transcript);
    const includeFullVideoInAi = await readIncludeFullVideoInAi();

    if (
      !includeFullVideoInAi &&
      (transcript?.status !== "ready" || !transcript.fullText?.trim())
    ) {
      return {
        updated: false,
        skipped: true,
        reason: "transcript_not_ready",
        recordingId: args.recordingId,
        transcriptStatus: transcript?.status ?? "missing",
      };
    }

    if (!includeFullVideoInAi) {
      const result = await cleanupTranscript.run({
        transcript: transcript?.fullText ?? "",
        task: "summary",
        context: `Clip title: ${rec.title}`,
      });
      const description = result.summaryMd?.trim();
      if (!description) {
        return {
          updated: false,
          skipped: true,
          reason: "summary_empty",
          recordingId: args.recordingId,
          provider: result.provider,
        };
      }

      assertRecordingNotExpired(
        await assertAccess("recording", args.recordingId, "editor"),
      );

      const written = await db.transaction(async (tx) => {
        // The removal locks this row first, so the stamp read next is either
        // final or this write lands first and gets cleared by it.
        await tx
          .select({ id: schema.recordings.id })
          .from(schema.recordings)
          .where(eq(schema.recordings.id, args.recordingId))
          .for("update");
        if (
          (await readEarlierAudioRemovedAt(tx, args.recordingId)) !==
          earlierAudioRemovedAt
        ) {
          return false;
        }
        const rows = await tx
          .update(schema.recordings)
          .set({ description, updatedAt: new Date().toISOString() })
          .where(
            and(
              eq(schema.recordings.id, args.recordingId),
              eq(schema.recordings.description, rec.description),
              transcriptUnchanged(args.recordingId, revision),
            ),
          )
          .returning({ id: schema.recordings.id });
        return rows.length > 0;
      });
      if (!written) {
        return {
          updated: false,
          skipped: true,
          reason: "transcript_changed",
          recordingId: args.recordingId,
          provider: result.provider,
        };
      }
      await writeAppState("refresh-signal", { ts: Date.now() });

      return {
        updated: true,
        recordingId: args.recordingId,
        description,
        provider: result.provider,
      };
    }

    const baseMessage =
      `Regenerate the description for recording ${args.recordingId}. ` +
      `Read the transcript in this request's context and call ` +
      `\`update-recording --id=${args.recordingId} --description="..." --expectedTranscriptRevision=${revision ?? "absent"}${args.onlyIfEmpty ? " --automaticMetadata=true" : ""}\` with a 2–4 ` +
      `sentence summary of what the recording covers. Write in the transcript language unless the user requested another language. Title: "${rec.title}". ` +
      `Write the description the way the person who made this recording would ` +
      `describe it themselves: lead with the subject matter, and never use ` +
      `outside-narrator framing like "the speaker", "the presenter", "the video", ` +
      `"this recording", or "this clip".`;

    const requestedAt = new Date().toISOString();
    const request = {
      kind: "regenerate-summary" as const,
      recordingId: args.recordingId,
      requestedAt,
      currentTitle: rec.title,
      currentDescription: rec.description,
      transcriptStatus: transcript?.status ?? "pending",
      transcriptText: transcript?.fullText ?? "",
      includeFullVideoInAi,
      openInChat: args.openInChat === true,
      message: withAiRequestStatusInstructions({
        message: withFullVideoAiInstructions(
          baseMessage,
          args.recordingId,
          includeFullVideoInAi,
        ),
        recordingId: args.recordingId,
        kind: "regenerate-summary",
        requestedAt,
      }),
    };

    if (
      (await readEarlierAudioRemovedAt(db, args.recordingId)) !==
      earlierAudioRemovedAt
    ) {
      return {
        updated: false,
        skipped: true,
        reason: "transcript_changed",
        recordingId: args.recordingId,
      };
    }

    await queueAiRequest({
      recordingId: args.recordingId,
      kind: "regenerate-summary",
      requestedAt,
      request,
    });

    console.log(
      `Delegation queued: regenerate-summary for ${args.recordingId}`,
    );
    return {
      queued: true,
      kind: "regenerate-summary",
      requestedAt,
      recordingId: args.recordingId,
      includeFullVideoInAi,
    };
  },
});
