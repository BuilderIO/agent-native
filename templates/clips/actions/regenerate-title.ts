import { defineAction } from "@agent-native/core/action";
import {
  compareAndSetManyAppState,
  readAppState,
  writeAppState,
} from "@agent-native/core/application-state";
import { resolveChatModelAvailability } from "@agent-native/core/server";
import { getRequestUserEmail } from "@agent-native/core/server/request-context";
import { assertAccess, ForbiddenError } from "@agent-native/core/sharing";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { readEarlierAudioRemovedAt } from "../server/lib/earlier-audio-removal.js";
import { assertRecordingNotExpired } from "../server/lib/recording-read-access.js";
import { isBuilderCreditsExhaustedMessage } from "../shared/builder-credits.js";
import { withFullVideoAiInstructions } from "../shared/clips-ai-prefs.js";
import {
  isAutoTitleReplaceable,
  isDefaultTitle,
} from "../shared/title-source.js";
import cleanupTranscript from "./cleanup-transcript.js";
import { loadAgentsMdContext } from "./lib/agents-md-context.js";
import {
  assertAiModelAvailable,
  hasUnsuccessfulTitleRequest,
  isUnsuccessfulTitleStatus,
  queueAiRequest,
  titleTerminalKey,
  withAiRequestStatusInstructions,
} from "./lib/ai-request-status.js";
import { clearBuilderCreditsExhausted } from "./lib/builder-credits-state.js";
import { readIncludeFullVideoInAi } from "./lib/clips-ai-prefs.js";
import {
  cleanGeneratedTitle,
  fallbackTitleFromTranscript,
} from "./lib/title-fallback.js";
import {
  transcriptContentRevision,
  transcriptUnchanged,
} from "./lib/transcript-text.js";
import regenerateSummary from "./regenerate-summary.js";

function transcriptTextFromSegments(raw: string | null | undefined): string {
  if (!raw) return "";
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return "";
    return parsed
      .map((segment) =>
        typeof segment?.text === "string" ? segment.text.trim() : "",
      )
      .filter(Boolean)
      .join("\n");
  } catch {
    return "";
  }
}

function buildTitleContext({
  currentTitle,
  agentsContext,
}: {
  currentTitle?: string | null;
  agentsContext?: string;
}): string | undefined {
  const parts: string[] = [];
  if (currentTitle && !isDefaultTitle(currentTitle)) {
    parts.push(
      `Current title: ${currentTitle}\nWhen regenerating, do not return this title verbatim; choose a more specific alternative when the transcript supports one.`,
    );
  }
  if (agentsContext) parts.push(agentsContext);
  return parts.length > 0 ? parts.join("\n\n") : undefined;
}

export async function queueTitleRegenerationRequest({
  recordingId,
  currentTitle,
  currentDescription,
  transcriptText,
  transcriptStatus = "ready",
  segmentsJson = "[]",
  ownerEmail,
  includeFullVideoInAi,
  includeSummary = false,
  automatic = false,
  transcriptRevision,
}: {
  recordingId: string;
  currentTitle: string | null | undefined;
  currentDescription?: string | null;
  transcriptText: string;
  transcriptStatus?: string;
  segmentsJson?: string | null;
  ownerEmail?: string | null | undefined;
  includeFullVideoInAi?: boolean;
  includeSummary?: boolean;
  automatic?: boolean;
  transcriptRevision?: string | null;
}) {
  const agentsContext = await loadAgentsMdContext({
    ownerEmail,
    purpose: "title",
  });
  const useVideo =
    includeFullVideoInAi ?? (await readIncludeFullVideoInAi(ownerEmail));
  const guard = `--expectedTranscriptRevision=${transcriptRevision ?? "absent"}${automatic ? " --automaticMetadata=true" : ""}`;
  const summaryInstruction = includeSummary
    ? ` Also include \`--description="..."\` with a useful 2-4 sentence summary of what the Clip covers.`
    : "";
  const baseMessage =
    `Generate a concise, specific 4-9 word title for recording ${recordingId}. ` +
    `Read the native transcript and AGENTS.md context in this request's context, summarize the actual subject instead of quoting the opening words, and call ` +
    `\`update-recording --id=${recordingId} --title="..." ${guard}\`${summaryInstruction} ` +
    `Current title: "${currentTitle ?? ""}". Current description: "${currentDescription ?? ""}". ` +
    "Write the title and description in the language of the transcript unless the user has requested another language. Do not prompt the user.";
  const kind = includeSummary
    ? ("generate-metadata" as const)
    : ("regenerate-title" as const);
  const requestedAt = new Date().toISOString();
  const request = {
    kind,
    recordingId,
    requestedAt,
    currentTitle: currentTitle ?? "",
    currentDescription: currentDescription ?? "",
    transcriptStatus,
    transcriptText,
    segmentsJson: segmentsJson ?? "[]",
    transcriptRevision,
    agentsContext,
    includeFullVideoInAi: useVideo,
    includeSummary,
    message: withAiRequestStatusInstructions({
      message: withFullVideoAiInstructions(baseMessage, recordingId, useVideo),
      recordingId,
      kind,
      requestedAt,
    }),
  };

  await queueAiRequest({
    recordingId,
    kind,
    requestedAt,
    request,
    automaticTitle: automatic,
  });
  return request;
}

type ModelRefusal =
  | "ai_model_unavailable"
  | "ai_model_lookup_unavailable"
  | "title_request_unsuccessful";

function modelRefusalCode(error: unknown): ModelRefusal | null {
  const code = (error as { errorCode?: unknown } | null)?.errorCode;
  return code === "ai_model_unavailable" ||
    code === "ai_model_lookup_unavailable" ||
    code === "title_request_unsuccessful"
    ? code
    : null;
}

const queueRefusedResult = (recordingId: string, reason: string | null) => ({
  updated: false,
  skipped: true,
  reason: reason ?? "ai_model_unavailable",
  recordingId,
});

export default defineAction({
  description:
    "Regenerate this recording's title from its transcript using the configured cleanup/title path, falling back to a local transcript title when unavailable. When the user has enabled Include full video, delegates to the agent so it can watch the recording.",
  schema: z.object({
    recordingId: z.string().describe("Recording ID"),
    transcriptText: z
      .string()
      .optional()
      .describe(
        "Optional native Web Speech/macOS Speech transcript text to title from immediately.",
      ),
    includeSummary: z
      .boolean()
      .optional()
      .default(false)
      .describe(
        "Also queue an automatic recording description after the transcript-backed title. Used by the post-transcription pipeline.",
      ),
    automatic: z
      .boolean()
      .optional()
      .default(false)
      .describe(
        "Whether this request is automatic; manual titles are preserved.",
      ),
  }),
  mcpTool: "search",
  run: async (args) => {
    assertRecordingNotExpired(
      await assertAccess("recording", args.recordingId, "editor"),
    );

    // A manual request cannot succeed without a model, and the local fallback
    // below writes a title: refuse before that write, not after it.
    if (!args.automatic) await assertAiModelAvailable();
    const statusKey = `clips-ai-request-status-${args.recordingId}`;
    const markerKey = titleTerminalKey(args.recordingId);
    const [priorMarker, priorStatus] = args.automatic
      ? [null, null]
      : await Promise.all([readAppState(markerKey), readAppState(statusKey)]);

    const db = getDb();
    // Read before anything the model sees: a removal after this read fails the
    // checks below, and one before it has already reset what is read next.
    const earlierAudioRemovedAt = await readEarlierAudioRemovedAt(
      db,
      args.recordingId,
    );
    const earlierAudioRemovedSinceRead = async () =>
      (await readEarlierAudioRemovedAt(db, args.recordingId)) !==
      earlierAudioRemovedAt;
    // The queue refuses when no model can run or the check could not be made.
    // An automatic request keeps the local title and reports why nothing was
    // queued; a manual one fails loudly so the caller sees it.
    const queueTitle = async (
      input: Parameters<typeof queueTitleRegenerationRequest>[0],
    ) => {
      try {
        return await queueTitleRegenerationRequest({
          ...input,
          automatic: args.automatic,
        });
      } catch (error) {
        const code = modelRefusalCode(error);
        if (args.automatic && code) {
          return code;
        }
        throw error;
      }
    };
    const [rec] = await db
      .select({
        id: schema.recordings.id,
        title: schema.recordings.title,
        titleSource: schema.recordings.titleSource,
        updatedAt: schema.recordings.updatedAt,
        description: schema.recordings.description,
      })
      .from(schema.recordings)
      .where(eq(schema.recordings.id, args.recordingId))
      .limit(1);
    if (!rec) throw new Error(`Recording not found: ${args.recordingId}`);

    if (args.automatic && rec.titleSource === "manual") {
      return {
        updated: false,
        skipped: true,
        reason: "Recording title is manual",
        recordingId: args.recordingId,
      };
    }

    const transcripts = await db
      .select()
      .from(schema.recordingTranscripts)
      .where(eq(schema.recordingTranscripts.recordingId, args.recordingId))
      .limit(1);

    const transcript = transcripts.length ? transcripts[0] : undefined;
    const transcriptRevision = transcriptContentRevision(transcript);
    if (
      args.automatic &&
      (await hasUnsuccessfulTitleRequest(args.recordingId, transcriptRevision))
    ) {
      return queueRefusedResult(args.recordingId, "title_request_unsuccessful");
    }

    const storedText =
      transcript?.fullText?.trim() ||
      transcriptTextFromSegments(transcript?.segmentsJson);
    const transcriptText =
      args.automatic && transcript?.status === "ready"
        ? storedText
        : args.transcriptText?.trim() || storedText;

    // The full-video request is agent work and the queue refuses it unless a
    // chat model is confirmed; an automatic request then takes the local title.
    const chatModelAvailable =
      (await resolveChatModelAvailability()) === "available";
    const includeFullVideoInAi = await readIncludeFullVideoInAi();

    if (includeFullVideoInAi && chatModelAvailable) {
      if (await earlierAudioRemovedSinceRead()) {
        return {
          updated: false,
          skipped: true,
          reason: "title_changed",
          recordingId: args.recordingId,
        };
      }
      const queuedRequest = await queueTitle({
        recordingId: args.recordingId,
        currentTitle: rec.title,
        currentDescription: rec.description,
        transcriptStatus: transcript?.status ?? "pending",
        transcriptText: transcriptText || "",
        segmentsJson: transcript?.segmentsJson ?? "[]",
        ownerEmail: getRequestUserEmail() ?? transcript?.ownerEmail,
        includeFullVideoInAi: true,
        includeSummary: args.includeSummary,
        transcriptRevision,
      });
      if (typeof queuedRequest === "string")
        return queueRefusedResult(args.recordingId, queuedRequest);
      console.log(
        `Delegation queued: regenerate-title (full video) for ${args.recordingId}`,
      );
      return {
        queued: true,
        kind: queuedRequest.kind,
        requestedAt: queuedRequest.requestedAt,
        recordingId: args.recordingId,
        includeFullVideoInAi: true,
      };
    }

    if (
      (!args.transcriptText && transcript?.status !== "ready") ||
      !transcriptText
    ) {
      return {
        updated: false,
        skipped: true,
        reason: "transcript_not_ready",
        recordingId: args.recordingId,
        transcriptStatus: transcript?.status ?? "missing",
      };
    }

    let builderCreditsPaused = false;
    let titleWritten = false;

    const writeTitleIfUnchanged = async (
      fresh: Pick<
        typeof schema.recordings.$inferSelect,
        "title" | "titleSource" | "updatedAt"
      >,
      title: string,
      titleSource: "context" | "ai",
    ) => {
      // `fresh` was read first and a removal also changes `updatedAt`, so one
      // that lands after this read fails the compare below.
      if (await earlierAudioRemovedSinceRead()) return false;
      const rows = await db
        .update(schema.recordings)
        .set({ title, titleSource, updatedAt: new Date().toISOString() })
        .where(
          and(
            eq(schema.recordings.id, args.recordingId),
            eq(schema.recordings.title, fresh.title),
            eq(schema.recordings.titleSource, fresh.titleSource),
            eq(schema.recordings.updatedAt, fresh.updatedAt),
            transcriptUnchanged(args.recordingId, transcriptRevision),
          ),
        )
        .returning({ id: schema.recordings.id });
      return rows.length > 0;
    };
    const canWriteTitle = (
      fresh: Pick<
        typeof schema.recordings.$inferSelect,
        "title" | "titleSource" | "updatedAt"
      >,
    ) =>
      (!args.automatic || fresh.titleSource !== "manual") &&
      (isAutoTitleReplaceable(fresh.title, fresh.titleSource) ||
        (fresh.title === rec.title &&
          fresh.titleSource === rec.titleSource &&
          fresh.updatedAt === rec.updatedAt));

    const agentsContext = await loadAgentsMdContext({
      ownerEmail: getRequestUserEmail() ?? transcript?.ownerEmail,
      purpose: "title",
    });

    try {
      const result = await cleanupTranscript.run({
        transcript: transcriptText,
        task: "title",
        context: buildTitleContext({
          currentTitle: rec.title,
          agentsContext,
        }),
      });
      const generatedTitle = cleanGeneratedTitle(result.title);

      if (generatedTitle) {
        const [fresh] = await db
          .select({
            title: schema.recordings.title,
            titleSource: schema.recordings.titleSource,
            updatedAt: schema.recordings.updatedAt,
          })
          .from(schema.recordings)
          .where(eq(schema.recordings.id, args.recordingId))
          .limit(1);

        if (!fresh) throw new Error(`Recording not found: ${args.recordingId}`);

        const titleMatchesCurrent =
          fresh.title?.trim().toLocaleLowerCase() ===
          generatedTitle.trim().toLocaleLowerCase();

        if (!titleMatchesCurrent && canWriteTitle(fresh)) {
          assertRecordingNotExpired(
            await assertAccess("recording", args.recordingId, "editor"),
          );
          if (!(await writeTitleIfUnchanged(fresh, generatedTitle, "ai"))) {
            return {
              updated: false,
              skipped: true,
              reason: "title_changed",
              recordingId: args.recordingId,
            };
          }
          titleWritten = true;
          if (
            !args.automatic &&
            (priorMarker?.suppressed === true ||
              isUnsuccessfulTitleStatus(priorStatus))
          ) {
            const cleared = await compareAndSetManyAppState([
              ...(priorStatus
                ? [
                    {
                      key: statusKey,
                      expectedValue: priorStatus,
                      nextValue: priorStatus,
                    },
                  ]
                : []),
              {
                key: markerKey,
                expectedValue: priorMarker,
                nextValue: { suppressed: false, supersededStatus: priorStatus },
              },
            ]);
            if (!cleared)
              throw new Error(
                "Title saved, but the title request status changed before suppression could be cleared.",
              );
          }
          await writeAppState("refresh-signal", { ts: Date.now() });
          if (result.provider === "builder") {
            await clearBuilderCreditsExhausted();
          }
          // The title is saved; a summary that cannot be queued without a
          // model must not turn that into a title failure.
          let summaryResult: Awaited<
            ReturnType<typeof regenerateSummary.run>
          > | null = null;
          let summarySkippedReason: ModelRefusal | null = null;
          if (args.includeSummary && !rec.description.trim()) {
            try {
              summaryResult = await regenerateSummary.run({
                recordingId: args.recordingId,
                onlyIfEmpty: true,
              });
            } catch (error) {
              summarySkippedReason = modelRefusalCode(error);
              if (!summarySkippedReason) throw error;
              console.warn(
                `[clips] summary not queued for ${args.recordingId}: ${summarySkippedReason}`,
              );
            }
          }

          console.log(
            `Regenerated title for ${args.recordingId} via ${result.provider}: ${generatedTitle}`,
          );
          return {
            updated: true,
            recordingId: args.recordingId,
            title: generatedTitle,
            provider: result.provider,
            summaryQueued: summaryResult?.queued === true,
            ...(summarySkippedReason ? { summarySkippedReason } : {}),
          };
        }

        if (!titleMatchesCurrent) {
          return {
            updated: false,
            skipped: true,
            reason: "title_changed",
            recordingId: args.recordingId,
          };
        }

        console.warn(
          `[clips] AI title regeneration returned the existing title for ${args.recordingId}; queueing a refinement instead`,
        );
      }
    } catch (err) {
      if (err instanceof ForbiddenError || titleWritten) throw err;
      builderCreditsPaused = isBuilderCreditsExhaustedMessage(
        (err as Error)?.message ?? String(err),
      );
      console.warn(
        `[clips] AI title generation failed for ${args.recordingId}; falling back to local title:`,
        (err as Error).message,
      );
    }

    const fallbackTitle = fallbackTitleFromTranscript(transcriptText);
    if (fallbackTitle) {
      const [fresh] = await db
        .select({
          title: schema.recordings.title,
          titleSource: schema.recordings.titleSource,
          updatedAt: schema.recordings.updatedAt,
        })
        .from(schema.recordings)
        .where(eq(schema.recordings.id, args.recordingId))
        .limit(1);

      if (!fresh) throw new Error(`Recording not found: ${args.recordingId}`);

      if (!canWriteTitle(fresh)) {
        return {
          updated: false,
          skipped: true,
          reason: "title_changed",
          recordingId: args.recordingId,
        };
      }

      const titleMatchesCurrent =
        fresh.title?.trim().toLocaleLowerCase() ===
        fallbackTitle.trim().toLocaleLowerCase();

      if (!titleMatchesCurrent) {
        assertRecordingNotExpired(
          await assertAccess("recording", args.recordingId, "editor"),
        );
        if (!(await writeTitleIfUnchanged(fresh, fallbackTitle, "context"))) {
          return {
            updated: false,
            skipped: true,
            reason: "title_changed",
            recordingId: args.recordingId,
          };
        }
        await writeAppState("refresh-signal", { ts: Date.now() });
        const queuedRequest = await queueTitle({
          recordingId: args.recordingId,
          currentTitle: fallbackTitle,
          currentDescription: rec.description,
          transcriptStatus: transcript?.status ?? "ready",
          transcriptText,
          segmentsJson: transcript?.segmentsJson ?? "[]",
          ownerEmail: getRequestUserEmail() ?? transcript?.ownerEmail,
          includeFullVideoInAi: false,
          includeSummary: args.includeSummary,
          transcriptRevision,
        });
        if (typeof queuedRequest === "string") {
          return {
            updated: true,
            queued: false,
            recordingId: args.recordingId,
            title: fallbackTitle,
            provider: "local",
            queueSkippedReason: queuedRequest,
          };
        }

        console.log(
          `Set temporary title for ${args.recordingId} via local fallback and queued transcript-backed refinement: ${fallbackTitle}`,
        );
        return {
          updated: true,
          queued: true,
          kind: queuedRequest.kind,
          requestedAt: queuedRequest.requestedAt,
          recordingId: args.recordingId,
          title: fallbackTitle,
          provider: "local",
          summaryQueued: args.includeSummary,
        };
      }
    }

    if (builderCreditsPaused) {
      return {
        updated: false,
        skipped: true,
        reason: "builder_credits_paused",
        recordingId: args.recordingId,
      };
    }

    if (await earlierAudioRemovedSinceRead()) {
      return {
        updated: false,
        skipped: true,
        reason: "title_changed",
        recordingId: args.recordingId,
      };
    }

    const queuedRequest = await queueTitle({
      recordingId: args.recordingId,
      currentTitle: rec.title,
      currentDescription: rec.description,
      transcriptStatus: transcript?.status ?? "pending",
      transcriptText,
      segmentsJson: transcript?.segmentsJson ?? "[]",
      ownerEmail: getRequestUserEmail() ?? transcript?.ownerEmail,
      includeFullVideoInAi: false,
      includeSummary: args.includeSummary,
      transcriptRevision,
    });
    if (typeof queuedRequest === "string")
      return queueRefusedResult(args.recordingId, queuedRequest);

    console.log(`Delegation queued: regenerate-title for ${args.recordingId}`);
    return {
      queued: true,
      kind: queuedRequest.kind,
      requestedAt: queuedRequest.requestedAt,
      recordingId: args.recordingId,
    };
  },
});
