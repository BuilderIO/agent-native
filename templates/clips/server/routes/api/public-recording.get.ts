import { shouldRedactReviewIdentity } from "@agent-native/core/review";
import {
  getSession,
  getForwardedRequestOrigin,
  getForwardedRequestURL,
  signScopedAgentAccessToken,
  signShortLivedToken,
  verifyShortLivedToken,
  verifyScopedAgentAccessToken,
} from "@agent-native/core/server";
import { resolveAccess } from "@agent-native/core/sharing";
import { asc, eq } from "drizzle-orm";
import {
  defineEventHandler,
  getHeader,
  getQuery,
  setResponseHeader,
  setResponseStatus,
  setCookie,
  type H3Event,
} from "h3";

import {
  buildAgentApiUrls,
  CLIP_AGENT_ACCESS_TOKEN_PREFIX,
} from "../../../shared/agent-context.js";
import { displayCommentMentions } from "../../../shared/comment-mentions.js";
import {
  isImageRecording,
  resolveRecordingKind,
} from "../../../shared/recording-kind.js";
import { parseStoredChapters } from "../../../shared/stored-chapters.js";
import { storedSegmentsUnreadable } from "../../../shared/transcript-segments.js";
import { resolveTranscriptPresentation } from "../../../shared/transcript-status.js";
import { getDb, schema } from "../../db/index.js";
import { countRecordingAgentViews } from "../../lib/agent-views.js";
import { getCommentAccessTokenResourceId } from "../../lib/comment-access-token.js";
import { isMediaVerificationPending } from "../../lib/media-verification-state.js";
import {
  canViewWhileRedacting,
  isHeldForRedaction,
  REDACTION_HOLD_MESSAGE,
} from "../../lib/pending-redactions.js";
import { playbackTranscript } from "../../lib/playback-transcript.js";
import { resolvePlayerThumbnailUrl } from "../../lib/player-thumbnail-url.js";
import { resolvePlayerVideoUrl } from "../../lib/player-video-url.js";
import {
  publicCommentDisplayName,
  redactCommentReactionEmails,
  sameCommentEmail,
} from "../../lib/public-comment-identity.js";
import { listRecordingComments } from "../../lib/recording-comments.js";
import {
  canOpenDirectRecordingPage,
  isRecordingExpiredForViewer,
  isRecordingTrashedForViewer,
  type RecordingPageAccessRole,
  recordingUsesSharePassword,
} from "../../lib/recording-page-access.js";
import { hasExplicitRecordingShare } from "../../lib/recording-share-grant.js";
import {
  countRecordingViews,
  getOrganizationRoleForEmail,
  parseSpaceIds,
  type RecordingVisibility,
} from "../../lib/recordings.js";
import { viewerScreenshotEditsJson } from "../../lib/screenshot-edits.js";
import { isSeekableRepairPending } from "../../lib/seekable-media-state.js";
import {
  getRecordingAccessTokenResourceId,
  verifySharePassword,
} from "../../lib/share-password.js";
import { hydrateCommentAuthorNames } from "../../lib/user-identities.js";
import { playerCopy, viewerMessage } from "../../lib/viewer-cuts.js";

function appPath(path: string): string {
  if (!path.startsWith("/")) return path;
  const raw = process.env.VITE_APP_BASE_PATH || process.env.APP_BASE_PATH || "";
  const base = raw.trim().replace(/^\/+/, "").replace(/\/+$/, "");
  return base ? `/${base}${path}` : path;
}

function appBasePath(): string {
  const raw = process.env.VITE_APP_BASE_PATH || process.env.APP_BASE_PATH || "";
  const base = raw.trim().replace(/^\/+/, "").replace(/\/+$/, "");
  return base ? `/${base}` : "";
}

const PROTECTED_MEDIA_ACCESS_TTL_SECONDS = 6 * 60 * 60;
const PROTECTED_MEDIA_COOKIE_PREFIX = "clips_media_";

function protectedMediaCookieName(recordingId: string): string {
  return `${PROTECTED_MEDIA_COOKIE_PREFIX}${recordingId.replace(/[^A-Za-z0-9_-]/g, "_")}`;
}

function protectedMediaCookiePath(recordingId: string): string {
  return appPath(`/api/video/${encodeURIComponent(recordingId)}`);
}

function isHttpsRequest(event: H3Event): boolean {
  try {
    const xfProto = getHeader(event, "x-forwarded-proto");
    if (xfProto && String(xfProto).split(",")[0].trim() === "https") {
      return true;
    }
    const requestUrl = getForwardedRequestURL(event);
    if (requestUrl.protocol === "https:") return true;
    const appUrl = process.env.APP_URL || process.env.BETTER_AUTH_URL || "";
    if (appUrl.startsWith("https://")) return true;
  } catch {
    // keep plain-http dev behavior if request metadata is unavailable
  }
  return false;
}

function setProtectedMediaAccessCookie(
  event: H3Event,
  recordingId: string,
  password: string | null | undefined,
  sharePasswordVersion: string | null | undefined,
  visibility: "private" | "org" | "public",
): string {
  const resourceId = getRecordingAccessTokenResourceId(
    recordingId,
    password,
    sharePasswordVersion,
    visibility,
  );
  // This helper runs only after the share or agent-access gate above.
  const existingToken = getHeader(event, "x-clips-media-token") ?? "";
  const token =
    existingToken && verifyShortLivedToken(existingToken, resourceId).ok
      ? existingToken
      : signShortLivedToken({
          resourceId,
          ttlSeconds: PROTECTED_MEDIA_ACCESS_TTL_SECONDS,
        });
  const secure = isHttpsRequest(event);
  setCookie(event, protectedMediaCookieName(recordingId), token, {
    httpOnly: true,
    sameSite: secure ? "none" : "lax",
    secure,
    ...(secure ? { partitioned: true } : {}),
    path: protectedMediaCookiePath(recordingId),
    maxAge: PROTECTED_MEDIA_ACCESS_TTL_SECONDS,
  });
  return token;
}

// Best-effort, per-instance (not distributed) throttle on wrong-password
// attempts against a password-protected share. Keyed by IP + recordingId so
// one abusive client/recording pair can't brute-force unlimited guesses
// against a single server instance. Mirrors the limiter in view-event.post.ts.
const PASSWORD_ATTEMPT_WINDOW_MS = 60_000;
const PASSWORD_ATTEMPT_MAX = 10;
const PASSWORD_ATTEMPT_MAX_BUCKETS = 5000;
const passwordAttemptBuckets = new Map<
  string,
  { count: number; reset: number }
>();

function pruneExpiredPasswordAttemptBuckets(now: number): void {
  for (const [key, bucket] of passwordAttemptBuckets) {
    if (bucket.reset < now) passwordAttemptBuckets.delete(key);
  }
}

function passwordAttemptAllowed(key: string): boolean {
  const now = Date.now();
  const existing = passwordAttemptBuckets.get(key);
  if (!existing || existing.reset < now) {
    if (passwordAttemptBuckets.size >= PASSWORD_ATTEMPT_MAX_BUCKETS) {
      pruneExpiredPasswordAttemptBuckets(now);
    }
    passwordAttemptBuckets.set(key, {
      count: 1,
      reset: now + PASSWORD_ATTEMPT_WINDOW_MS,
    });
    return true;
  }
  if (existing.count >= PASSWORD_ATTEMPT_MAX) return false;
  existing.count += 1;
  return true;
}

function requestIp(event: H3Event): string {
  const xff = getHeader(event, "x-forwarded-for");
  if (xff) return String(xff).split(",")[0].trim();
  return event.node?.req?.socket?.remoteAddress || "unknown";
}

function appendQueryParam(url: string, key: string, value: string): string {
  const sep = url.includes("?") ? "&" : "?";
  return `${url}${sep}${encodeURIComponent(key)}=${encodeURIComponent(value)}`;
}

function isLocalVideoRoute(value: string): boolean {
  try {
    const parsed = new URL(value, "http://local.test");
    return /(?:^|\/)api\/video\/[^/]+$/.test(parsed.pathname);
  } catch {
    return false;
  }
}

function addProtectedMediaTokenFallback(
  videoUrl: string | null,
  token: string | null,
): string | null {
  if (!videoUrl || !token || !isLocalVideoRoute(videoUrl)) return videoUrl;
  return appendQueryParam(videoUrl, "t", token);
}

export default defineEventHandler(async (event) => {
  setResponseHeader(event, "Cache-Control", "private, max-age=0, no-store");
  const q = getQuery(event) as {
    id?: string;
    password?: string;
    agent_access?: string;
    t?: string;
  };
  const recordingId = q.id;
  const password = typeof q.password === "string" ? q.password : "";
  const suppliedAgentAccessToken =
    typeof q.agent_access === "string"
      ? q.agent_access
      : typeof q.t === "string"
        ? q.t
        : "";

  if (!recordingId) {
    setResponseStatus(event, 400);
    return { error: "id is required" };
  }

  const db = getDb();
  const [rec] = await db
    .select()
    .from(schema.recordings)
    .where(eq(schema.recordings.id, recordingId))
    .limit(1);

  if (!rec) {
    setResponseStatus(event, 404);
    return { error: "Not found" };
  }

  const session = await getSession(event).catch(() => null);
  const tokenAllowsAgentAccess = suppliedAgentAccessToken
    ? verifyScopedAgentAccessToken(suppliedAgentAccessToken, {
        resourceKind: CLIP_AGENT_ACCESS_TOKEN_PREFIX,
        resourceId: getRecordingAccessTokenResourceId(
          rec.id,
          rec.password,
          rec.sharePasswordVersion,
          rec.visibility,
        ),
      }).ok
    : false;

  const viewerAccess = session?.email
    ? await resolveAccess("recording", rec.id, {
        userEmail: session.email,
        orgId: session.orgId,
      })
    : null;
  const viewerIsOwner = viewerAccess?.role === "owner";

  if (
    isRecordingTrashedForViewer({ trashedAt: rec.trashedAt, viewerIsOwner })
  ) {
    setResponseHeader(event, "Cache-Control", "private, max-age=0, no-store");
    setResponseStatus(event, 404);
    return { error: "Not found" };
  }

  let viewerIsOrgMember = false;
  if (session?.email && rec.visibility === "org" && rec.organizationId) {
    try {
      const role = await getOrganizationRoleForEmail(
        rec.organizationId,
        session.email,
      );
      viewerIsOrgMember = Boolean(role);
    } catch {
      viewerIsOrgMember = false;
    }
  }

  if (
    rec.visibility !== "public" &&
    !viewerAccess &&
    !viewerIsOrgMember &&
    !tokenAllowsAgentAccess
  ) {
    setResponseHeader(event, "Cache-Control", "private, max-age=0, no-store");
    setResponseStatus(event, 404);
    return { error: "Not found" };
  }

  if (rec.failureCode === "taken_down") {
    setResponseHeader(event, "Cache-Control", "private, max-age=0, no-store");
    setResponseStatus(event, 404);
    return { error: "Not found" };
  }

  const viewerCanComment = Boolean(
    session?.email &&
    (rec.visibility === "public" || viewerAccess || viewerIsOrgMember),
  );
  const viewerEmail = session?.email.trim().toLowerCase() ?? null;
  const redactViewerIdentity = shouldRedactReviewIdentity(
    { userEmail: session?.email ?? null },
    {
      role: viewerAccess?.role ?? "viewer",
      visibility: rec.visibility === "public" ? "public" : null,
    },
  );

  const recordingExpired = isRecordingExpiredForViewer({
    expiresAt: rec.expiresAt,
    viewerIsOwner,
  });
  if (recordingExpired) {
    setResponseStatus(event, 410);
    return { error: "Recording has expired", expired: true };
  }

  if (isHeldForRedaction(rec.editsJson, viewerAccess?.role ?? null)) {
    setResponseStatus(event, 409);
    return {
      error: REDACTION_HOLD_MESSAGE,
      redactionPending: true,
    };
  }

  let protectedMediaToken: string | null = null;
  let commentAccessToken: string | null = null;
  if (
    recordingUsesSharePassword(rec.visibility) &&
    rec.password &&
    !viewerIsOwner
  ) {
    if (!tokenAllowsAgentAccess) {
      if (!password) {
        // No password supplied at all â€” this is the initial load or a
        // background poll sitting on the password prompt, not a guess. Don't
        // touch the throttle, or a viewer who never submits anything would
        // eventually get 429'd just for polling.
        setResponseStatus(event, 401);
        return { error: "Password required", passwordRequired: true };
      }
      if (!verifySharePassword(password, rec.password)) {
        // Only a supplied-and-wrong password counts against the throttle, so
        // a viewer who supplies the correct password is never rate-limited.
        const attemptKey = `${requestIp(event)}:${recordingId}`;
        if (!passwordAttemptAllowed(attemptKey)) {
          setResponseStatus(event, 429);
          return { error: "Too many attempts, try again later" };
        }
        setResponseStatus(event, 401);
        return { error: "Password required", passwordRequired: true };
      }
      commentAccessToken = signShortLivedToken({
        resourceId: getCommentAccessTokenResourceId(
          recordingId,
          rec.password,
          rec.sharePasswordVersion,
        ),
        ttlSeconds: 600,
      });
    }
    protectedMediaToken = setProtectedMediaAccessCookie(
      event,
      recordingId,
      rec.password,
      rec.sharePasswordVersion,
      rec.visibility,
    );
  } else if (tokenAllowsAgentAccess && !viewerIsOwner) {
    protectedMediaToken = setProtectedMediaAccessCookie(
      event,
      recordingId,
      rec.password,
      rec.sharePasswordVersion,
      rec.visibility,
    );
  }

  const [transcriptRows, hydratedComments, reactions, ctas, copy] =
    await Promise.all([
      db
        .select()
        .from(schema.recordingTranscripts)
        .where(eq(schema.recordingTranscripts.recordingId, recordingId))
        .limit(1),
      rec.enableComments || viewerIsOwner
        ? listRecordingComments(recordingId, {
            role: viewerAccess?.role ?? "viewer",
            visibility: rec.visibility === "public" ? "public" : null,
            userEmail: session?.email ?? null,
          }).then((comments) => hydrateCommentAuthorNames(comments))
        : hydrateCommentAuthorNames([]),
      rec.enableReactions
        ? db
            .select()
            .from(schema.recordingReactions)
            .where(eq(schema.recordingReactions.recordingId, recordingId))
            .orderBy(asc(schema.recordingReactions.createdAt))
        : Promise.resolve([]),
      db
        .select()
        .from(schema.recordingCtas)
        .where(eq(schema.recordingCtas.recordingId, recordingId))
        .orderBy(asc(schema.recordingCtas.createdAt)),
      playerCopy(
        recordingId,
        rec.editsJson,
        canViewWhileRedacting(viewerAccess?.role),
        rec.ownerEmail,
      ),
    ]);
  const [transcript] = transcriptRows;
  if (copy.blocked) {
    setResponseStatus(event, 409);
    return {
      viewerCopy: copy.state,
      error: viewerMessage(copy.state === "preparing" ? "preparing" : "failed"),
    };
  }
  const playback = playbackTranscript(
    transcript,
    rec.durationMs,
    canViewWhileRedacting(viewerAccess?.role) ? null : rec.editsJson,
  );
  const chapters = parseStoredChapters(rec.chaptersJson)
    .filter((chapter) => playback.visibleAt(chapter.startMs))
    .map((c) => ({ ...c, startMs: copy.time(c.startMs) }));
  const transcriptSegments = copy.ready
    ? playback.segments.map((s) => ({
        ...s,
        startMs: copy.time(s.startMs),
        endMs: copy.time(s.endMs),
      }))
    : playback.segments;

  // Normalize the player videoUrl:
  //   1. Rewrite the legacy `/api/uploads/:id/blob` shape to the current
  //      `/api/video/:id` endpoint so old rows keep playing after the move.
  //   2. Keep all Loom imports behind the same-origin `/api/video/:id` access
  //      gate. Legacy Loom rows render an iframe inside that route; reuploaded
  //      Loom rows proxy their stored provider URL from the server.
  //   3. For password-protected public recordings, the password check above
  //      mints a signed media grant cookie scoped to `/api/video/:id`. We also
  //      append the same 6-hour token as a fallback for browsers/embeds that
  //      cannot use the cookie immediately. Sticking the plaintext password in
  //      the URL leaks it into browser history, CDN logs, and Referer headers.
  //      The downstream `/api/video/:id` route accepts `?t=<token>`, the media
  //      cookie, or `?password=<pw>` as a legacy fallback. (audit 11 F-07)
  //      Remote provider URLs (S3-compatible storage, including hosted GCS,
  //      or Builder) are kept behind the same-origin
  //      proxy on public pages so CORS, Range support, and fragile signed URLs
  //      fail in one server-controlled place instead of as opaque <video>
  //      errors in the browser.
  const media = copy.media(rec);
  const resolvedVideoUrl = resolvePlayerVideoUrl(media, {
    addPasswordToken: false,
    appPath,
    proxyRemoteMedia: true,
  });
  const playbackVideoUrl = addProtectedMediaTokenFallback(
    resolvedVideoUrl,
    protectedMediaToken,
  );
  const playbackThumbnailUrl = resolvePlayerThumbnailUrl(media, {
    accessToken: protectedMediaToken,
    appPath,
  });
  const playbackAnimatedThumbnailUrl = media.animatedThumbnailUrl
    ? resolvePlayerThumbnailUrl(media, {
        accessToken: protectedMediaToken,
        animated: true,
        appPath,
      })
    : null;

  const canExposeAgentContext =
    (rec.visibility === "public" || tokenAllowsAgentAccess || viewerIsOwner) &&
    !rec.archivedAt &&
    !rec.trashedAt;
  const agentToken =
    canExposeAgentContext && tokenAllowsAgentAccess
      ? suppliedAgentAccessToken
      : canExposeAgentContext && rec.password
        ? signScopedAgentAccessToken({
            resourceKind: CLIP_AGENT_ACCESS_TOKEN_PREFIX,
            resourceId: getRecordingAccessTokenResourceId(
              recordingId,
              rec.password,
              rec.sharePasswordVersion,
              rec.visibility,
            ),
          })
        : undefined;
  const agentContextUrl = canExposeAgentContext
    ? buildAgentApiUrls(recordingId, {
        origin: getForwardedRequestOrigin(event),
        basePath: appBasePath(),
        token: agentToken,
      }).contextUrl
    : null;

  setResponseHeader(event, "Referrer-Policy", "no-referrer");
  const transcriptPresentation = resolveTranscriptPresentation(transcript);
  const [
    verificationPending,
    seekableRepairPending,
    viewCount,
    agentViewCount,
    explicitShare,
  ] = await Promise.all([
    isMediaVerificationPending({
      ownerEmail: rec.ownerEmail,
      recordingId,
      recordingStatus: rec.status,
    }),
    isSeekableRepairPending({
      ownerEmail: rec.ownerEmail,
      recordingId,
      recordingStatus: rec.status,
      videoUrl: rec.videoUrl,
    }),
    countRecordingViews(recordingId),
    countRecordingAgentViews(recordingId),
    Boolean(session?.email) && viewerAccess
      ? hasExplicitRecordingShare({
          recordingId,
          role: viewerAccess.role as RecordingPageAccessRole,
          visibility: rec.visibility as RecordingVisibility,
          hasPassword: Boolean(rec.password),
          userEmail: session?.email ?? null,
          orgId: session?.orgId ?? null,
        })
      : Promise.resolve(false),
  ]);

  const viewerRole =
    viewerAccess?.role ?? (viewerIsOrgMember ? "viewer" : null);
  const canOpenDashboard =
    Boolean(session?.email) && viewerAccess
      ? canOpenDirectRecordingPage({
          role: viewerAccess.role as RecordingPageAccessRole,
          visibility: rec.visibility as RecordingVisibility,
          hasPassword: Boolean(rec.password),
          hasExplicitShare: explicitShare,
        })
      : false;

  return {
    recording: {
      id: rec.id,
      title: rec.title,
      description: rec.description,
      kind: resolveRecordingKind(rec.kind),
      // A screenshot's picture is served by the thumbnail route, which is the
      // full stored image and carries the same short-lived token as the video
      // URL â€” so the share password gates the image bytes too.
      imageUrl: isImageRecording(rec) ? playbackThumbnailUrl : null,
      thumbnailUrl: playbackThumbnailUrl,
      animatedThumbnailUrl: playbackAnimatedThumbnailUrl,
      sourceAppName: media.sourceAppName,
      durationMs: copy.time(rec.durationMs),
      viewerCopy: copy.state,
      editsJson: copy.ready
        ? "{}"
        : isImageRecording(rec)
          ? viewerScreenshotEditsJson(rec.editsJson)
          : rec.editsJson,
      videoUrl: playbackVideoUrl,
      mediaAccessToken: protectedMediaToken,
      commentAccessToken,
      videoFormat: copy.ready ? "mp4" : rec.videoFormat,
      videoSizeBytes: copy.ready ? null : rec.videoSizeBytes,
      mediaUpdatedAt: copy.ready?.revision ?? rec.mediaUpdatedAt,
      width: rec.width,
      height: rec.height,
      hasAudio: Boolean(rec.hasAudio),
      hasCamera: Boolean(rec.hasCamera),
      status: rec.status,
      verificationPending,
      seekableRepairPending,
      uploadProgress: rec.uploadProgress,
      failureReason: rec.failureReason,
      hasPassword: !!rec.password,
      expiresAt: rec.expiresAt,
      enableComments: Boolean(rec.enableComments),
      enableReactions: Boolean(rec.enableReactions),
      enableDownloads: !playback.trimmed && Boolean(rec.enableDownloads),
      defaultSpeed: rec.defaultSpeed,
      animatedThumbnailEnabled: Boolean(rec.animatedThumbnailEnabled),
      visibility: rec.visibility,
      spaceIds: parseSpaceIds(rec.spaceIds),
      createdAt: rec.createdAt,
      updatedAt: rec.updatedAt,
    },
    agentContextUrl,
    viewCount,
    agentViewCount,
    transcript: transcript
      ? {
          status: transcriptPresentation.status,
          language: transcript.language,
          fullText: playback.fullText,
          failureReason: transcriptPresentation.failureReason,
          segments: transcriptSegments,
          ...(storedSegmentsUnreadable(transcript.segmentsJson)
            ? { segmentsUnreadable: true as const }
            : {}),
        }
      : null,
    comments: hydratedComments.map((c) => {
      const hideAuthor =
        redactViewerIdentity && !sameCommentEmail(c.authorEmail, viewerEmail);
      return {
        id: c.id,
        recordingId: c.recordingId,
        threadId: c.threadId,
        parentId: c.parentId,
        authorEmail: hideAuthor ? null : (c.authorEmail ?? ""),
        authorName: hideAuthor
          ? publicCommentDisplayName(c.authorName, c.authorEmail)
          : c.authorName,
        content: c.content,
        attachments: c.attachments,
        mentions: redactViewerIdentity
          ? c.mentions.map((mention) => ({
              name: sameCommentEmail(mention.email, viewerEmail)
                ? mention.name
                : (publicCommentDisplayName(mention.name, mention.email) ??
                  "Mentioned user"),
            }))
          : displayCommentMentions(c.mentions),
        videoTimestampMs: copy.time(c.videoTimestampMs),
        emojiReactionsJson: redactViewerIdentity
          ? redactCommentReactionEmails(c.emojiReactionsJson, viewerEmail)
          : c.emojiReactionsJson,
        resolved: c.resolved,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
      };
    }),
    reactions: reactions.map((r) => {
      const hideViewer =
        redactViewerIdentity && !sameCommentEmail(r.viewerEmail, viewerEmail);
      return {
        id: r.id,
        emoji: r.emoji,
        videoTimestampMs: copy.time(r.videoTimestampMs),
        ...(hideViewer ? {} : { viewerEmail: r.viewerEmail }),
        viewerName: hideViewer
          ? publicCommentDisplayName(r.viewerName, r.viewerEmail)
          : r.viewerName,
        createdAt: r.createdAt,
      };
    }),
    chapters,
    ctas: ctas.map((c) => ({
      id: c.id,
      label: c.label,
      url: c.url,
      color: c.color,
      placement: c.placement,
    })),
    viewer: session?.email
      ? {
          canEdit:
            viewerRole === "owner" ||
            viewerRole === "admin" ||
            viewerRole === "editor",
          canComment: viewerCanComment,
          isOwner: viewerRole === "owner",
          role: viewerRole ?? "viewer",
          canOpenDashboard,
        }
      : null,
  };
});
