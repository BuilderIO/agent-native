import { shouldRedactReviewIdentity } from "@agent-native/core/review";
import { and, asc, count, eq, gte, lt, or, type SQL } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import {
  defineEventHandler,
  getQuery,
  setResponseStatus,
  type H3Event,
} from "h3";

import {
  getExcludedRanges,
  parseEdits,
} from "../../../app/lib/timestamp-mapping.js";
import { canReadRecordingComments } from "../../../shared/comment-access.js";
import { getDb, schema } from "../../db/index.js";
import {
  applyAgentJsonHeaders,
  buildPublicAgentContext,
  canReadAppActivityEvents,
  describeAgentAccessFailure,
  loadAgentBugReport,
  loadAgentBrowserDiagnostics,
  loadAgentCtas,
  loadAgentTranscript,
  loadPublicAgentAccess,
  MAX_PUBLIC_AGENT_HISTORY_ITEMS,
  parseAgentChapters,
  queryString,
  CLIPS_AGENT_ACCESS_PARAM,
} from "../../lib/public-agent-context.js";
import {
  publicCommentDisplayName,
  sameCommentEmail,
} from "../../lib/public-comment-identity.js";
import { listRecordingComments } from "../../lib/recording-comments.js";
import { hydrateCommentAuthorNames } from "../../lib/user-identities.js";
import { playerCopy } from "../../lib/viewer-cuts.js";

export default defineEventHandler(async (event: H3Event) => {
  applyAgentJsonHeaders(event);

  const query = getQuery(event);
  const id = queryString(query.id);
  const accessResult = await loadPublicAgentAccess(event, id, {
    password: queryString(query.password),
    token: queryString(query[CLIPS_AGENT_ACCESS_PARAM]),
  });

  if (!accessResult.ok) {
    const failure = describeAgentAccessFailure(accessResult.failure);
    setResponseStatus(event, failure.status);
    return failure.body;
  }

  const recording = accessResult.access.recording;
  if (
    !accessResult.access.viewerIsOwner &&
    (
      await playerCopy(
        recording.id,
        recording.editsJson,
        false,
        recording.ownerEmail,
      )
    ).blocked
  ) {
    setResponseStatus(event, 409);
    return { error: "This clip is unavailable." };
  }
  const commentsReadable = canReadRecordingComments({
    enableComments: recording.enableComments,
    viewerIsOwner: accessResult.access.viewerIsOwner,
  });
  const appActivityEventsReadable = await canReadAppActivityEvents(
    accessResult.access,
  );
  const viewerRole: "owner" | "editor" | "viewer" = accessResult.access
    .viewerIsOwner
    ? "owner"
    : appActivityEventsReadable
      ? "editor"
      : "viewer";
  const viewerEmail = accessResult.access.viewerIsOwner
    ? (accessResult.access.viewerEmail ?? recording.ownerEmail)
    : (accessResult.access.viewerEmail ??
      accessResult.access.agentLinkCreatorEmail ??
      null);
  const viewerVisibility =
    recording.visibility === "public" ? ("public" as const) : null;
  const commentViewer = {
    role: viewerRole,
    visibility: viewerVisibility,
    userEmail: viewerEmail,
  };
  const redactViewerIdentity = shouldRedactReviewIdentity(
    { userEmail: viewerEmail },
    commentViewer,
  );
  const db = getDb();
  const historyQueryLimit = MAX_PUBLIC_AGENT_HISTORY_ITEMS + 1;
  // Owner-cut footage is excluded before the history cap, so removed rows
  // cannot crowd out visible ones.
  const excludedRanges = getExcludedRanges(parseEdits(recording.editsJson));
  const outsideCuts = (timestamp: AnyPgColumn) =>
    excludedRanges.map(
      (range): SQL =>
        or(lt(timestamp, range.startMs), gte(timestamp, range.endMs)) as SQL,
    );
  const reactionScope = excludedRanges.length
    ? and(
        eq(schema.recordingReactions.recordingId, recording.id),
        ...outsideCuts(schema.recordingReactions.videoTimestampMs),
      )
    : eq(schema.recordingReactions.recordingId, recording.id);
  const [
    { transcript, agentSegments },
    commentRows,
    reactionRows,
    reactionCountRows,
    ctas,
    browserDiagnostics,
    bugReport,
  ] = await Promise.all([
    loadAgentTranscript(
      recording.id,
      recording.durationMs,
      recording.editsJson,
    ),
    commentsReadable
      ? listRecordingComments(recording.id, commentViewer).then((rows) =>
          rows.filter((row) =>
            excludedRanges.every(
              (range) =>
                row.videoTimestampMs < range.startMs ||
                row.videoTimestampMs >= range.endMs,
            ),
          ),
        )
      : Promise.resolve([]),
    recording.enableReactions
      ? db
          .select({
            id: schema.recordingReactions.id,
            emoji: schema.recordingReactions.emoji,
            videoTimestampMs: schema.recordingReactions.videoTimestampMs,
            viewerEmail: schema.recordingReactions.viewerEmail,
            viewerName: schema.recordingReactions.viewerName,
            createdAt: schema.recordingReactions.createdAt,
          })
          .from(schema.recordingReactions)
          .where(reactionScope)
          .orderBy(asc(schema.recordingReactions.createdAt))
          .limit(historyQueryLimit)
      : Promise.resolve([]),
    recording.enableReactions
      ? db
          .select({ count: count() })
          .from(schema.recordingReactions)
          .where(reactionScope)
      : Promise.resolve([{ count: 0 }]),
    loadAgentCtas(recording.id),
    loadAgentBrowserDiagnostics(recording.id),
    loadAgentBugReport(recording.id),
  ]);
  const chapters = parseAgentChapters(recording);
  const hydratedComments = await hydrateCommentAuthorNames(
    commentRows.slice(0, MAX_PUBLIC_AGENT_HISTORY_ITEMS),
  );
  const comments = hydratedComments.map((comment) => {
    const hideAuthor =
      redactViewerIdentity &&
      !sameCommentEmail(comment.authorEmail, viewerEmail);
    if (!hideAuthor) return comment;
    return {
      ...comment,
      authorEmail: null,
      authorName: publicCommentDisplayName(
        comment.authorName,
        comment.authorEmail,
      ),
    };
  });
  const reactions = reactionRows
    .slice(0, MAX_PUBLIC_AGENT_HISTORY_ITEMS)
    .map((reaction) => {
      const { viewerEmail: reactionViewerEmail, ...visibleReaction } = reaction;
      const hideViewer =
        redactViewerIdentity &&
        !sameCommentEmail(reactionViewerEmail, viewerEmail);
      return hideViewer
        ? {
            ...visibleReaction,
            viewerName: publicCommentDisplayName(
              reaction.viewerName,
              reactionViewerEmail,
            ),
          }
        : visibleReaction;
    });
  const commentCount = commentRows.length;
  const reactionCount = Number(reactionCountRows[0]?.count ?? reactions.length);

  return buildPublicAgentContext({
    event,
    access: accessResult.access,
    transcript,
    agentSegments,
    chapters,
    comments,
    reactions,
    commentCount,
    commentsTruncated:
      commentRows.length > MAX_PUBLIC_AGENT_HISTORY_ITEMS ||
      commentCount > comments.length,
    reactionCount,
    reactionsTruncated:
      reactionRows.length > MAX_PUBLIC_AGENT_HISTORY_ITEMS ||
      reactionCount > reactions.length,
    ctas,
    browserDiagnostics,
    bugReport,
    appActivityEventsReadable,
  });
});
