import { defineAction } from "@agent-native/core";
import { readAppState } from "@agent-native/core/application-state";
import { shouldRedactReviewIdentity } from "@agent-native/core/review";
import { buildDeepLink, signShortLivedToken } from "@agent-native/core/server";
import { getRequestUserEmail } from "@agent-native/core/server/request-context";
import { resolveAccess, ForbiddenError } from "@agent-native/core/sharing";
import { getAgentClipReadiness } from "@shared/agent-context";
import { transcriptContextAt } from "@shared/comment-transcript-context";
import {
  embedFramesUnavailableReason,
  recordingEmbedProvider,
} from "@shared/embed-provider";
import { isImageRecording, resolveRecordingKind } from "@shared/recording-kind";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";

import { trimsRevisionOf } from "../app/lib/timestamp-mapping.js";
import { getDb, schema } from "../server/db/index.js";
import { playerCopy, viewerMessage } from "../server/lib/viewer-cuts.js";
const IMAGE_TOKEN_STEP_SECONDS = 5 * 60;

/** Seconds to the end of the next whole step: between one and two steps. */
function steppedTokenTtlSeconds(nowMs = Date.now()): number {
  const now = Math.floor(nowMs / 1000);
  const stepEnd =
    (Math.floor(now / IMAGE_TOKEN_STEP_SECONDS) + 2) * IMAGE_TOKEN_STEP_SECONDS;
  return stepEnd - now;
}

/**
 * The movable marks stored on a screenshot, if any.
 *
 * They live alongside the video editor's own entries in `editsJson`, so this
 * refuses unreadable edits rather than making them look like "no marks".
 */
function screenshotAnnotationsOf(editsJson: string | null): unknown[] {
  const edits = readEditsRecord(editsJson);
  const marker = edits?.[BURN_IN_PROGRESS_KEY];
  const markerEditsJson =
    marker && typeof marker === "object" && !Array.isArray(marker)
      ? (marker as { editsJson?: unknown }).editsJson
      : undefined;
  const effectiveEdits =
    typeof markerEditsJson === "string"
      ? readEditsRecord(markerEditsJson)
      : edits;
  if (!effectiveEdits) {
    throw new Error("CLIPS_SCREENSHOT_EDITS_UNREADABLE");
  }
  const annotations = effectiveEdits.annotations;
  if (annotations === undefined) return [];
  if (!Array.isArray(annotations)) {
    throw new Error("CLIPS_SCREENSHOT_EDITS_UNREADABLE");
  }
  return annotations;
}

import { isAgentRecordingCaller } from "../server/lib/agent-recording-access.js";
import { countRecordingAgentViews } from "../server/lib/agent-views.js";
import { isMediaVerificationPending } from "../server/lib/media-verification-state.js";
import {
  BURN_IN_PROGRESS_KEY,
  isHeldForRedaction,
  readEditsRecord,
} from "../server/lib/pending-redactions.js";
import { playbackTranscript } from "../server/lib/playback-transcript.js";
import { resolvePlayerThumbnailUrl } from "../server/lib/player-thumbnail-url.js";
import { resolvePlayerVideoUrl } from "../server/lib/player-video-url.js";
import {
  publicCommentDisplayName,
  sameCommentEmail,
} from "../server/lib/public-comment-identity.js";
import { listRecordingComments } from "../server/lib/recording-comments.js";
import {
  canOpenDirectRecordingPage,
  isRecordingExpiredForViewer,
  isRecordingTrashedForViewer,
  recordingUsesSharePassword,
} from "../server/lib/recording-page-access.js";
import { hasExplicitRecordingShare } from "../server/lib/recording-share-grant.js";
import {
  countRecordingViews,
  parseSpaceIds,
} from "../server/lib/recordings.js";
import {
  editorScreenshotEditsJson,
  viewerScreenshotEditsJson,
} from "../server/lib/screenshot-edits.js";
import { isSeekableRepairPending } from "../server/lib/seekable-media-state.js";
import { getRecordingAccessTokenResourceId } from "../server/lib/share-password.js";
import { listTranscriptVersions } from "../server/lib/transcript-versions.js";
import { hydrateCommentAuthorNames } from "../server/lib/user-identities.js";
import { parseAppActivitySummary } from "../shared/app-activity.js";
import { parseBrowserDiagnosticsRow } from "../shared/browser-diagnostics.js";
import {
  CLIPS_BUILDER_CREDITS_STATE_KEY,
  normalizeBuilderCreditsStatus,
} from "../shared/builder-credits.js";
import { displayCommentMentions } from "../shared/comment-mentions.js";
import { parseStoredChapters } from "../shared/stored-chapters.js";
import { storedSegmentsUnreadable } from "../shared/transcript-segments.js";
import { resolveTranscriptPresentation } from "../shared/transcript-status.js";
import { boundTranscriptForAgent } from "./lib/transcript-preview.js";

function safeJsonObject(raw: string | null | undefined) {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed
      : {};
  } catch {
    return {};
  }
}

function mapBugReport(row: typeof schema.recordingBugReports._.inferSelect) {
  return {
    recordingId: row.recordingId,
    projectId: row.projectId,
    title: row.title,
    description: row.description,
    severity: row.severity,
    sourceUrl: row.sourceUrl,
    pageTitle: row.pageTitle,
    appVersion: row.appVersion,
    environment: row.environment,
    reporterEmail: row.reporterEmail,
    reporterName: row.reporterName,
    reporterId: row.reporterId,
    metadata: safeJsonObject(row.metadataJson),
    submittedAt: row.submittedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function recordingDeepLink(recordingId: string): string {
  return buildDeepLink({
    app: "clips",
    view: "recording",
    params: { recordingId },
    to: `/r/${encodeURIComponent(recordingId)}`,
  });
}

export default defineAction({
  description:
    "Fetch everything the player page needs for a recording: metadata, transcript, comments, reactions, chapters, tags, CTAs, the counted-view total, and the caller's effective role. Agent calls receive a bounded transcript chunk; pass transcriptOffset from nextFullTextOffset until it is null to read the complete transcript. Agent calls also get media (whether frames exist; a YouTube clip has none) and, on each comment, transcriptContext: the transcript spoken around its videoTimestampMs. Browser player calls receive the transcript visible to the caller.",
  schema: z.object({
    recordingId: z.string().describe("Recording ID"),
    transcriptOffset: z.coerce.number().int().min(0).optional(),
  }),
  mcpApp: { compactCatalog: true },
  http: { method: "GET" },
  mcpScript: "read",
  run: async (args, ctx) => {
    const access = await resolveAccess("recording", args.recordingId);
    if (!access) {
      throw new ForbiddenError(`No access to recording ${args.recordingId}`);
    }

    const db = getDb();
    const rec: any = access.resource;

    if (
      isRecordingTrashedForViewer({
        trashedAt: rec.trashedAt,
        viewerIsOwner: access.role === "owner",
      })
    ) {
      throw new ForbiddenError(`No access to recording ${args.recordingId}`);
    }

    if (
      isRecordingExpiredForViewer({
        expiresAt: rec.expiresAt,
        viewerIsOwner: access.role === "owner",
      })
    ) {
      throw new ForbiddenError("Recording has expired");
    }

    const hasExplicitShare = await hasExplicitRecordingShare({
      recordingId: args.recordingId,
      role: access.role,
      visibility: rec.visibility,
      hasPassword: Boolean(rec.password),
      isAgentCaller: isAgentRecordingCaller(ctx?.caller),
    });

    if (
      !canOpenDirectRecordingPage({
        role: access.role,
        visibility: rec.visibility,
        hasPassword: Boolean(rec.password),
        hasExplicitShare,
      })
    ) {
      throw new ForbiddenError(
        "Open this recording from its share link instead of the direct recording URL",
      );
    }

    const canEditRecording =
      access.role === "owner" ||
      access.role === "admin" ||
      access.role === "editor";
    const canCommentRecording = true;
    const canInspectSensitiveContext =
      access.role === "owner" ||
      access.role === "admin" ||
      access.role === "editor";

    const [
      transcriptRows,
      cleanupStateRaw,
      builderCreditsRaw,
      verificationPending,
      seekableRepairPending,
      viewCount,
      agentViewCount,
      transcriptVersions,
      hydratedComments,
      captureMarkerRows,
      reactions,
      ctas,
      tagRows,
      browserDiagnosticsRows,
      bugReportRows,
      meeting,
      copy,
    ] = await Promise.all([
      db
        .select()
        .from(schema.recordingTranscripts)
        .where(eq(schema.recordingTranscripts.recordingId, args.recordingId))
        .limit(1),
      // coercion-ok: missing/unreadable cleanup state falls back to null display state
      readAppState(`transcript-cleanup-${args.recordingId}`).catch(() => null),
      canEditRecording
        ? readAppState(CLIPS_BUILDER_CREDITS_STATE_KEY).catch(() => null) // coercion-ok: missing/unreadable credits state falls back to null banner
        : Promise.resolve(null),
      isMediaVerificationPending({
        ownerEmail: rec.ownerEmail,
        recordingId: args.recordingId,
        recordingStatus: rec.status,
      }),
      isSeekableRepairPending({
        ownerEmail: rec.ownerEmail,
        recordingId: args.recordingId,
        recordingStatus: rec.status,
        videoUrl: rec.videoUrl,
      }),
      // coercion-ok: view counter lookup failure should not block video playback
      countRecordingViews(args.recordingId).catch(() => 0),
      // coercion-ok: agent view counter lookup failure should not block video playback
      countRecordingAgentViews(args.recordingId).catch(() => 0),
      // Replaced transcripts follow the edit permission: a viewer sees neither
      // them nor that they exist.
      canEditRecording
        ? listTranscriptVersions(db, args.recordingId)
        : Promise.resolve(null),
      rec.enableComments || access.role === "owner"
        ? listRecordingComments(args.recordingId, {
            role: access.role,
            visibility: rec.visibility,
            userEmail: ctx?.userEmail ?? getRequestUserEmail() ?? null,
          }).then((comments) => hydrateCommentAuthorNames(comments))
        : hydrateCommentAuthorNames([]),
      access.role === "owner"
        ? db
            .select({
              id: schema.captureMarkers.id,
              label: schema.captureMarkers.label,
              kind: schema.captureMarkers.kind,
              requestedAt: schema.captureMarkers.requestedAt,
              mediaTimeMs: schema.captureMarkers.mediaTimeMs,
              uncertaintyMs: schema.captureMarkers.uncertaintyMs,
            })
            .from(schema.captureMarkers)
            .innerJoin(
              schema.captureSessions,
              eq(schema.captureMarkers.sessionId, schema.captureSessions.id),
            )
            .where(
              and(
                eq(schema.captureSessions.recordingId, args.recordingId),
                eq(schema.captureSessions.ownerEmail, rec.ownerEmail),
              ),
            )
            .orderBy(
              asc(schema.captureMarkers.requestedAt),
              asc(schema.captureMarkers.id),
            )
            .limit(200)
        : Promise.resolve([]),
      db
        .select()
        .from(schema.recordingReactions)
        .where(eq(schema.recordingReactions.recordingId, args.recordingId))
        .orderBy(asc(schema.recordingReactions.createdAt)),
      db
        .select()
        .from(schema.recordingCtas)
        .where(eq(schema.recordingCtas.recordingId, args.recordingId))
        .orderBy(asc(schema.recordingCtas.createdAt)),
      db
        .selectDistinct({ tag: schema.recordingTags.tag })
        .from(schema.recordingTags)
        .where(eq(schema.recordingTags.recordingId, args.recordingId))
        .orderBy(asc(schema.recordingTags.tag)),
      db
        .select()
        .from(schema.recordingBrowserDiagnostics)
        .where(
          eq(schema.recordingBrowserDiagnostics.recordingId, args.recordingId),
        )
        .limit(1),
      db
        .select()
        .from(schema.recordingBugReports)
        .where(eq(schema.recordingBugReports.recordingId, args.recordingId))
        .limit(1),
      (async (): Promise<{ id: string; title: string } | null> => {
        try {
          const linkedMeetingRows = await db
            .select({
              id: schema.meetings.id,
              title: schema.meetings.title,
            })
            .from(schema.meetings)
            .where(eq(schema.meetings.recordingId, args.recordingId))
            .limit(1);
          for (const linkedMeeting of linkedMeetingRows) {
            return { id: linkedMeeting.id, title: linkedMeeting.title };
          }
          return null;
        } catch (err) {
          console.warn(
            "[get-recording-player-data] meeting lookup failed:",
            err instanceof Error ? err.message : String(err),
          );
          // coercion-ok: optional linked meeting badge must not fail recording playback
          return null;
        }
      })(),
      playerCopy(
        args.recordingId,
        rec.editsJson,
        canEditRecording,
        rec.ownerEmail,
      ),
    ]);

    // A recording can have no transcript row, which indexing alone wouldn't type.
    const transcript =
      transcriptRows.length > 0 ? transcriptRows[0] : undefined;
    const cleanupState =
      cleanupStateRaw && typeof cleanupStateRaw === "object"
        ? (cleanupStateRaw as Record<string, unknown>)
        : null;
    const builderCredits = canEditRecording
      ? normalizeBuilderCreditsStatus(builderCreditsRaw)
      : null;
    const tags = tagRows.map((row) => row.tag);
    const [browserDiagnosticsRow] = browserDiagnosticsRows;
    const browserDiagnostics = parseBrowserDiagnosticsRow(
      browserDiagnosticsRow,
    );
    const [bugReportRow] = bugReportRows;
    const playback = playbackTranscript(
      copy.blocked ? null : transcript,
      rec.durationMs,
      canEditRecording ? null : rec.editsJson,
    );
    const chapters = copy.blocked
      ? []
      : parseStoredChapters(rec.chaptersJson)
          .filter((chapter) => playback.visibleAt(chapter.startMs))
          .map((c) => ({ ...c, startMs: copy.time(c.startMs) }));
    const transcriptSegments = copy.ready
      ? playback.segments.map((s) => ({
          ...s,
          startMs: copy.time(s.startMs),
          endMs: copy.time(s.endMs),
        }))
      : playback.segments;
    const segmentsUnreadable = storedSegmentsUnreadable(
      transcript?.segmentsJson,
    );
    // Saved lines that can't be read aren't "no speech": the panel says the
    // transcript couldn't be read instead.
    const transcriptReadyButEmpty =
      transcript?.status === "ready" &&
      !segmentsUnreadable &&
      !transcript.fullText?.trim() &&
      transcriptSegments.length === 0;
    const transcriptPresentation = resolveTranscriptPresentation(transcript);
    const isAgentCall =
      ctx?.caller === "tool" || ctx?.caller === "mcp" || ctx?.caller === "a2a";
    const embedProvider = recordingEmbedProvider(rec);
    const readiness = getAgentClipReadiness(rec.status);
    const agentTranscript = isAgentCall
      ? boundTranscriptForAgent({
          fullText: playback.fullText,
          segments: transcriptSegments,
          fullTextOffset: args.transcriptOffset,
        })
      : null;

    const media = copy.media(rec);
    const resolvedVideoUrl = resolvePlayerVideoUrl(media, {
      addPasswordToken: access.role !== "owner",
      proxyRemoteMedia: true,
    });

    // The picture goes through the thumbnail route, which asks everyone but
    // the owner for the share password, the same as the video route does.
    // The token expires on a fixed step rather than a fixed time from now:
    // it is part of the <img> URL, and a token minted fresh on every refetch
    // would make the browser download the whole picture again each time.
    const imageAccessToken =
      isImageRecording(rec) &&
      recordingUsesSharePassword(rec.visibility) &&
      rec.password &&
      access.role !== "owner"
        ? signShortLivedToken({
            resourceId: getRecordingAccessTokenResourceId(
              rec.id,
              rec.password,
              rec.sharePasswordVersion,
              "public",
            ),
            ttlSeconds: steppedTokenTtlSeconds(),
          })
        : null;

    return {
      role: access.role,
      canComment: canCommentRecording,
      ...(isAgentCall
        ? {
            media: {
              embedProvider,
              framesAvailable: !embedProvider && readiness.state === "ready",
              ...(embedProvider
                ? {
                    note: `${embedFramesUnavailableReason(embedProvider)} Each comment carries transcriptContext, the transcript spoken around its videoTimestampMs.`,
                  }
                : readiness.instruction
                  ? { note: readiness.instruction }
                  : {}),
            },
          }
        : {}),
      viewCount,
      agentViewCount,
      recording: {
        id: rec.id,
        organizationId: rec.organizationId,
        title: rec.title,
        description: rec.description,
        kind: resolveRecordingKind(rec.kind),
        // A screenshot is served through the thumbnail route, which is the
        // full stored image and already enforces the share password, expiry
        // and visibility — the same gate the video URL goes through.
        imageUrl: isImageRecording(rec)
          ? resolvePlayerThumbnailUrl(media, { accessToken: imageAccessToken })
          : null,
        // Editing material, for people who can edit. A viewer is served the
        // flattened picture and nothing else — the base is the same image
        // without the movable marks, so there is no reason to hand it out.
        // Proxied like every other media URL: the stored object lives in a
        // private bucket the browser cannot reach directly.
        baseImageUrl:
          isImageRecording(rec) && canEditRecording
            ? (resolvePlayerThumbnailUrl(media, {
                base: true,
                accessToken: imageAccessToken,
              }) ??
              resolvePlayerThumbnailUrl(media, {
                accessToken: imageAccessToken,
              }))
            : null,
        annotations:
          isImageRecording(rec) && canEditRecording
            ? screenshotAnnotationsOf(rec.editsJson)
            : [],
        thumbnailUrl: resolvePlayerThumbnailUrl(media),
        animatedThumbnailUrl: media.animatedThumbnailUrl
          ? resolvePlayerThumbnailUrl(media, { animated: true })
          : null,
        filmstripUrl:
          copy.blocked ||
          playback.trimmed ||
          isHeldForRedaction(rec.editsJson, access.role)
            ? null
            : (rec.filmstripUrl ?? null),
        filmstripFrameCount: rec.filmstripFrameCount ?? 0,
        filmstripColumns: rec.filmstripColumns ?? 0,
        filmstripRows: rec.filmstripRows ?? 0,
        filmstripFrameWidth: rec.filmstripFrameWidth ?? 0,
        filmstripFrameHeight: rec.filmstripFrameHeight ?? 0,
        sourceAppName: copy.blocked ? null : media.sourceAppName,
        sourceWindowTitle: copy.blocked ? null : media.sourceWindowTitle,
        durationMs: copy.time(rec.durationMs),
        viewerCopy: copy.state,
        // Same reasoning as the public endpoint: a viewer of a screenshot has
        // no use for the mark list, and `redactions` would tell them where
        // content was hidden and how much of it there was.
        editsJson:
          copy.ready || copy.blocked
            ? "{}"
            : !isImageRecording(rec)
              ? rec.editsJson
              : canEditRecording
                ? editorScreenshotEditsJson(rec.editsJson)
                : viewerScreenshotEditsJson(rec.editsJson),
        ...(canEditRecording
          ? { trimsRevision: trimsRevisionOf(rec.editsJson) }
          : {}),
        videoUrl: copy.blocked ? null : resolvedVideoUrl,
        viewerMessage: copy.blocked
          ? viewerMessage(copy.state === "preparing" ? "preparing" : "failed")
          : null,
        // A stable playback URL needs the version of the file actually served.
        ...(copy.ready
          ? {
              videoFormat: "mp4",
              videoSizeBytes: null,
              mediaUpdatedAt: copy.ready.revision,
            }
          : {
              videoFormat: rec.videoFormat,
              videoSizeBytes: rec.videoSizeBytes ?? null,
              mediaUpdatedAt: rec.mediaUpdatedAt ?? null,
            }),
        width: rec.width,
        height: rec.height,
        captureMetadata: copy.blocked
          ? null
          : safeJsonObject(rec.captureMetadataJson),
        hasAudio: Boolean(rec.hasAudio),
        hasCamera: Boolean(rec.hasCamera),
        status: rec.status,
        verificationPending,
        seekableRepairPending,
        uploadProgress: rec.uploadProgress,
        failureReason: rec.failureReason,
        failureCode: rec.failureCode,
        ...(canEditRecording
          ? {
              uploadAttemptId: rec.uploadAttemptId ?? null,
              uploadGenerationId: rec.uploadGenerationId ?? null,
            }
          : {}),
        hasPassword: !!rec.password,
        expiresAt: rec.expiresAt,
        enableComments: Boolean(rec.enableComments),
        enableReactions: Boolean(rec.enableReactions),
        enableDownloads:
          !copy.blocked && !playback.trimmed && Boolean(rec.enableDownloads),
        defaultSpeed: rec.defaultSpeed,
        animatedThumbnailEnabled: Boolean(rec.animatedThumbnailEnabled),
        visibility: rec.visibility,
        ownerEmail: rec.ownerEmail,
        folderId: rec.folderId,
        spaceIds: parseSpaceIds(rec.spaceIds),
        createdAt: rec.createdAt,
        updatedAt: rec.updatedAt,
        trashedAt: rec.trashedAt,
      },
      transcript:
        transcript && !copy.blocked
          ? {
              status: transcriptReadyButEmpty
                ? "failed"
                : transcriptPresentation.status,
              language: transcript.language,
              source: transcript.source ?? null,
              importId: transcript.importId ?? null,
              fullText: agentTranscript?.fullText ?? playback.fullText,
              ...(agentTranscript
                ? {
                    fullTextLength: agentTranscript.fullTextLength,
                    fullTextOffset: agentTranscript.fullTextOffset,
                    nextFullTextOffset: agentTranscript.nextFullTextOffset,
                    segmentCount: agentTranscript.segmentCount,
                    previewTruncated: agentTranscript.previewTruncated,
                    note: agentTranscript.note,
                  }
                : {}),
              failureReason: transcriptReadyButEmpty
                ? "No speech was detected by transcription. Check microphone and speech permissions, then retry transcription."
                : transcriptPresentation.failureReason,
              segments: agentTranscript?.segments ?? transcriptSegments,
              ...(segmentsUnreadable
                ? { segmentsUnreadable: true as const }
                : {}),
              ...(transcriptVersions ? { versions: transcriptVersions } : {}),
              cleanup: cleanupState
                ? {
                    status:
                      typeof cleanupState.status === "string"
                        ? cleanupState.status
                        : "unknown",
                    provider:
                      typeof cleanupState.provider === "string"
                        ? cleanupState.provider
                        : null,
                    failureReason:
                      typeof cleanupState.failureReason === "string"
                        ? cleanupState.failureReason
                        : null,
                    updatedAt:
                      typeof cleanupState.updatedAt === "string"
                        ? cleanupState.updatedAt
                        : null,
                  }
                : null,
            }
          : null,
      builderCredits,
      captureMarkers: captureMarkerRows.map((marker) => ({
        id: marker.id,
        label: marker.label,
        kind: marker.kind,
        requestedAt: marker.requestedAt,
        mediaTimeMs: marker.mediaTimeMs,
        uncertaintyMs: marker.uncertaintyMs,
      })),
      comments: hydratedComments.map((c) => ({
        id: c.id,
        recordingId: c.recordingId,
        threadId: c.threadId,
        parentId: c.parentId,
        authorEmail: c.authorEmail,
        authorName: c.authorName,
        content: c.content,
        attachments: c.attachments,
        mentions: displayCommentMentions(c.mentions),
        videoTimestampMs: copy.time(c.videoTimestampMs),
        ...(isAgentCall
          ? {
              transcriptContext: transcriptContextAt(
                transcriptSegments,
                copy.time(c.videoTimestampMs),
              ),
            }
          : {}),
        emojiReactionsJson: c.emojiReactionsJson,
        resolved: c.resolved,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
      })),
      reactions: (() => {
        const viewerEmail = ctx?.userEmail ?? getRequestUserEmail() ?? null;
        const redactReactions = shouldRedactReviewIdentity(
          { userEmail: viewerEmail },
          { role: access.role, visibility: rec.visibility },
        );
        return reactions.map((r) => {
          const hideReactor =
            redactReactions && !sameCommentEmail(r.viewerEmail, viewerEmail);
          return {
            id: r.id,
            emoji: r.emoji,
            videoTimestampMs: copy.time(r.videoTimestampMs),
            viewerEmail: hideReactor ? null : r.viewerEmail,
            viewerName: hideReactor
              ? publicCommentDisplayName(r.viewerName, r.viewerEmail)
              : r.viewerName,
            createdAt: r.createdAt,
          };
        });
      })(),
      chapters,
      tags,
      ctas: ctas.map((c) => ({
        id: c.id,
        label: c.label,
        url: c.url,
        color: c.color,
        placement: c.placement,
      })),
      browserDiagnostics: browserDiagnostics
        ? canInspectSensitiveContext
          ? {
              ...browserDiagnostics,
              appActivity: parseAppActivitySummary(
                browserDiagnosticsRow?.appActivitySummaryJson,
              ),
            }
          : { summary: browserDiagnostics.summary }
        : null,
      bugReport:
        bugReportRow && canInspectSensitiveContext
          ? mapBugReport(bugReportRow)
          : null,
      meeting,
    };
  },
  link: ({ args }) => {
    return {
      url: recordingDeepLink(args.recordingId),
      label: "Open clip in Clips",
      view: "recording",
    };
  },
});
