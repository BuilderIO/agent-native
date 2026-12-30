/**
 * The Clips side of a Clip placed in an Agent-Native Content document.
 * Content vouches, with a short A2A token, for who is reading which document;
 * Clips decides what that reader may do with the one Clip the token names.
 * The token contract is in `shared/content-clip-contract.ts`.
 */
import { verifyA2AToken } from "@agent-native/core/a2a";
import { isActionContractError } from "@agent-native/core/action";
import {
  getAppProductionUrl,
  platformWaitUntil,
  readBodyWithSizeLimit,
  runInBackground,
  runWithRequestContext,
  withConfiguredAppBasePath,
} from "@agent-native/core/server";
import { ForbiddenError, resolveAccess } from "@agent-native/core/sharing";
import { isEmailDerivedName } from "@agent-native/core/user-profile";
import { getQuery, getRequestHeader, getRouterParam, type H3Event } from "h3";
import { z } from "zod";

import deleteComment from "../../actions/delete-comment.js";
import reactToComment from "../../actions/react-to-comment.js";
import resolveComment from "../../actions/resolve-comment.js";
import updateComment from "../../actions/update-comment.js";
import { canReadRecordingComments } from "../../shared/comment-access.js";
import {
  CONTENT_CLIP_AUDIENCE_PATH,
  CONTENT_CLIP_CLAIMS,
  CONTENT_CLIP_COMMENT_AUTHOR_CHARS,
  CONTENT_CLIP_COMMENT_KEY,
  CONTENT_CLIP_COMMENT_KEY_HEADER,
  CONTENT_CLIP_COMMENT_PREVIEW_CHARS,
  CONTENT_CLIP_COMMENT_TEXT_CHARS,
  CONTENT_CLIP_MAX_COMMENT_CHARS,
  CONTENT_CLIP_MAX_COMMENT_THREADS,
  CONTENT_CLIP_MAX_LISTED_REPLIES,
  CONTENT_CLIP_MAX_TOKEN_SECONDS,
  CONTENT_CLIP_MAX_VIDEO_TIMESTAMP_MS,
  CONTENT_CLIP_OPEN_THREADS_VIEW,
  CONTENT_CLIP_PUBLIC_READER,
  CONTENT_CLIP_RECORDING_TITLE_CHARS,
  CONTENT_CLIP_SCOPES,
  CONTENT_CLIP_VISITOR_KEY,
  type ContentClipScope,
} from "../../shared/content-clip-contract.js";
import { recordingEmbedProvider } from "../../shared/embed-provider.js";
import { schema } from "../db/index.js";
import { assertCommentAccess } from "./comment-access.js";
import {
  contentDocGrantFor,
  findContentBinding,
  type ContentClipBinding,
} from "./content-clip-bindings.js";
import { runWithContentDocGrant } from "./content-doc-grant.js";
import { readContentPeerSecret } from "./content-peer-secret.js";
import {
  contentReaderOrgId,
  signContentPlaybackGrant,
  withContentPlaybackGrant,
} from "./content-playback-grant.js";
import { contextClipIdForFootage } from "./context-footage.js";
import {
  isHeldForRedaction,
  REDACTION_HOLD_MESSAGE,
} from "./pending-redactions.js";
import { resolvePlayerThumbnailUrl } from "./player-thumbnail-url.js";
import { resolvePlayerVideoUrl } from "./player-video-url.js";
import {
  saveRecordingComment,
  saveRecordingReply,
  type SavedRecordingComment,
} from "./recording-comment-writes.js";
import {
  byVideoTime,
  commentVideoTimestampMs,
  findRecordingComment,
  recordingKitComments,
  withCommentEmailsLater,
} from "./recording-comments.js";
import {
  isRecordingExpiredForViewer,
  isRecordingTrashedForViewer,
  recordingUsesSharePassword,
} from "./recording-page-access.js";
import { hydrateCommentAuthorNames } from "./user-identities.js";
import { playerCopy, viewerMessage } from "./viewer-cuts.js";

type Recording = typeof schema.recordings.$inferSelect;

interface ContentClipPeer {
  /** The Content app's URL, from the token's issuer. */
  contentApp: string;
  documentId: string;
  recordingId: string;
  /** Null for a signed-out reader of a public document. */
  viewerEmail: string | null;
  viewerName: string | null;
  /** A signed-out reader's opaque network key, when Content signed one. */
  visitorKey: string | null;
}

interface OpenedClip {
  recording: Recording;
  role: string;
  binding: ContentClipBinding | null;
}

export const PRIVATE_HEADERS = {
  "cache-control": "private, no-store",
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
};
const BEARER = /^Bearer ([^\s]+)$/;
const MAX_DOCUMENT_ID_CHARS = 256;
const MAX_ISSUER_CHARS = 2048;
const MAX_VIEWER_NAME_CHARS = 200;
const ISSUED_AT_SKEW_SECONDS = 60;
const MAX_COMMENT_ID_CHARS = 128;
const MAX_EMOJI_CHARS = 32;
const MAX_BODY_BYTES = 64 * 1024;
const viewerEmailSchema = z.string().email().max(320);

const RATE_LIMIT_WINDOW_MS = 60_000;
// Also how often a reader may name, on one page, a Clip that doesn't open for
// them there. Each Clip keeps its own count, so made-up ids can't spend a real
// Clip's, and a Clip that opened once and then went away stays bounded.
const RATE_LIMITS = { read: 600, write: 30 } as const;
const RATE_LIMIT_MAX_BUCKETS = 5000;
let rateBucketLimit = RATE_LIMIT_MAX_BUCKETS;
let missLimitForTests: number | null = null;
type RateBucket = { count: number; reset: number };
/** One per reader, page and Clip that opened. */
const rateBuckets = new Map<string, RateBucket>();
/** One per reader, page and Clip that didn't open. */
const missBuckets = new Map<string, RateBucket>();
/**
 * Requests that passed the check and haven't been counted yet. Each counts
 * against both buckets until it is, so a burst can't all pass the check
 * before the first one finishes opening its Clip.
 */
const pendingRequests = new Map<string, number>();

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: PRIVATE_HEADERS });
}

function errorResponse(status: number, error: string, code?: string) {
  return json({ error, ...(code ? { code } : {}) }, status);
}

const unauthorized = () => errorResponse(401, "Unauthorized");
const notFound = () => errorResponse(404, "Not found");

function contentAppFromIssuer(issuer: unknown): string | null {
  if (
    typeof issuer !== "string" ||
    issuer.length > MAX_ISSUER_CHARS ||
    !URL.canParse(issuer)
  ) {
    return null;
  }
  const url = new URL(issuer);
  if (
    (url.protocol !== "https:" && url.protocol !== "http:") ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    return null;
  }
  return `${url.origin}${url.pathname.replace(/\/+$/, "")}`;
}

function isDocumentId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= MAX_DOCUMENT_ID_CHARS &&
    value.trim() === value &&
    !/[\s\p{Cc}]/u.test(value)
  );
}

/** Who Content vouched for, on which document, before any Clip is named. */
export interface VerifiedContentPeer {
  contentApp: string;
  documentId: string;
  scope: ContentClipScope;
  /** Null for a signed-out reader of a public document. */
  viewerEmail: string | null;
  viewerName: string | null;
  /** A signed-out reader's opaque network key, when Content signed one. */
  visitorKey: string | null;
  claims: Record<string, unknown>;
}

/**
 * The reader Content vouched for, or the response refusing the request. Every
 * refusal is the same bare 401, so a caller learns nothing about the Clip.
 */
export async function verifyContentPeerToken(
  event: H3Event,
  scopes: readonly ContentClipScope[],
): Promise<VerifiedContentPeer | Response> {
  const peerSecret = readContentPeerSecret();
  if (peerSecret.refused) {
    return json(peerSecret.refused.body, peerSecret.refused.status);
  }
  const token = BEARER.exec(
    getRequestHeader(event, "authorization") ?? "",
  )?.[1];
  if (!token) return unauthorized();

  let verified: Awaited<ReturnType<typeof verifyA2AToken>>;
  try {
    verified = await verifyA2AToken(token, event, {
      routePrefix: CONTENT_CLIP_AUDIENCE_PATH,
      verificationSecret: peerSecret.secret,
      includeClaims: true,
      requireAudience: true,
    });
  } catch (error) {
    // Thrown only when a credential could not be read, which is not a refusal.
    if (
      error instanceof Error &&
      error.name === "A2AIdentityVerificationUnavailableError"
    ) {
      return errorResponse(503, "Identity verification is unavailable");
    }
    throw error;
  }

  const claims = verified.claims;
  const subject = verified.email;
  if (!claims || !subject) return unauthorized();
  if (!scopes.includes(claims.scope as ContentClipScope)) return unauthorized();

  const contentApp = contentAppFromIssuer(claims.iss);
  const documentId = claims[CONTENT_CLIP_CLAIMS.documentId];
  if (!contentApp || !isDocumentId(documentId)) return unauthorized();

  // Content mints a token per call; a long-lived one would outlast the
  // document access Content checked when it signed it.
  const now = Math.floor(Date.now() / 1000);
  if (
    typeof claims.iat !== "number" ||
    typeof claims.exp !== "number" ||
    claims.iat > now + ISSUED_AT_SKEW_SECONDS ||
    claims.exp - claims.iat > CONTENT_CLIP_MAX_TOKEN_SECONDS
  ) {
    return unauthorized();
  }

  const isPublicReader = claims.scope === CONTENT_CLIP_SCOPES.publicRead;
  if (isPublicReader !== (subject === CONTENT_CLIP_PUBLIC_READER)) {
    return unauthorized();
  }
  let viewerEmail: string | null = null;
  if (!isPublicReader) {
    viewerEmail = subject.toLowerCase();
    if (!viewerEmailSchema.safeParse(viewerEmail).success) {
      return unauthorized();
    }
  }
  const name = claims[CONTENT_CLIP_CLAIMS.viewerName];
  const viewerName =
    viewerEmail && typeof name === "string"
      ? name.trim().slice(0, MAX_VIEWER_NAME_CHARS) || null
      : null;
  // Absent on a token from a Content that signs no keys: that reader counts
  // with every other keyless one.
  const visitorKey = claims[CONTENT_CLIP_CLAIMS.visitorKey] ?? null;
  if (
    visitorKey !== null &&
    (!isPublicReader ||
      typeof visitorKey !== "string" ||
      !CONTENT_CLIP_VISITOR_KEY.test(visitorKey))
  ) {
    return unauthorized();
  }

  return {
    contentApp,
    documentId,
    scope: claims.scope as ContentClipScope,
    viewerEmail,
    viewerName,
    visitorKey,
    claims,
  };
}

async function verifyPeer(
  event: H3Event,
  recordingId: string,
  scopes: readonly ContentClipScope[],
): Promise<ContentClipPeer | Response> {
  const peer = await verifyContentPeerToken(event, scopes);
  if (peer instanceof Response) return peer;
  if (peer.claims[CONTENT_CLIP_CLAIMS.recordingId] !== recordingId) {
    return unauthorized();
  }
  const { contentApp, documentId, viewerEmail, viewerName, visitorKey } = peer;
  return {
    contentApp,
    documentId,
    recordingId,
    viewerEmail,
    viewerName,
    visitorKey,
  };
}

function pruneExpired(buckets: Map<string, RateBucket>, now: number): void {
  for (const [key, bucket] of buckets) {
    if (bucket.reset < now) buckets.delete(key);
  }
}

type RateKind = keyof typeof RATE_LIMITS;

function clipKey(peer: ContentClipPeer, kind: RateKind): string {
  return [
    kind,
    peer.contentApp,
    peer.documentId,
    peer.viewerEmail ??
      (peer.visitorKey
        ? `visitor:${peer.visitorKey}`
        : CONTENT_CLIP_PUBLIC_READER),
    peer.recordingId,
  ].join("\n");
}

function used(bucket: RateBucket | undefined, now: number): number {
  return bucket && bucket.reset >= now ? bucket.count : 0;
}

function missLimit(kind: RateKind): number {
  return missLimitForTests ?? RATE_LIMITS[kind];
}

function tooManyRequests(): Response {
  return errorResponse(429, "Too many requests");
}

/**
 * Refuses before Clips reads anything: a reader who has used up this Clip's
 * requests on this page, either those that opened it or those that didn't.
 */
function overRateLimit(peer: ContentClipPeer, kind: RateKind) {
  const key = clipKey(peer, kind);
  const now = Date.now();
  const pending = pendingRequests.get(key) ?? 0;
  return used(rateBuckets.get(key), now) + pending >= RATE_LIMITS[kind] ||
    used(missBuckets.get(key), now) + pending >= missLimit(kind)
    ? tooManyRequests()
    : null;
}

function settlePending(key: string): void {
  const pending = (pendingRequests.get(key) ?? 0) - 1;
  if (pending > 0) pendingRequests.set(key, pending);
  else pendingRequests.delete(key);
}

/**
 * Starts a new window for `key`. A full map drops its oldest bucket rather
 * than refuse anyone: refusing would turn away every new reader on every page
 * in this process, while dropping only gives one reader, page and Clip a fresh
 * window.
 */
function startWindow(
  buckets: Map<string, RateBucket>,
  key: string,
  now: number,
): void {
  buckets.delete(key);
  if (buckets.size >= rateBucketLimit) pruneExpired(buckets, now);
  const oldest = buckets.keys().next();
  if (buckets.size >= rateBucketLimit && !oldest.done) {
    buckets.delete(oldest.value);
  }
  buckets.set(key, { count: 1, reset: now + RATE_LIMIT_WINDOW_MS });
}

/**
 * Counts a request against a Clip it opened. Content mints a token for any
 * recording id a page reader names, so a bucket made before the Clip opened
 * would let a reader name made-up ids until their own spent bucket dropped
 * out of the map.
 */
function rateLimited(peer: ContentClipPeer, kind: RateKind) {
  const key = clipKey(peer, kind);
  const now = Date.now();
  const existing = rateBuckets.get(key);
  if (!existing || existing.reset < now) {
    startWindow(rateBuckets, key, now);
    return null;
  }
  if (existing.count >= RATE_LIMITS[kind]) {
    return tooManyRequests();
  }
  existing.count += 1;
  return null;
}

/** Counts a request whose Clip didn't open against that Clip's misses. */
function countMiss(peer: ContentClipPeer, kind: RateKind): void {
  const key = clipKey(peer, kind);
  const now = Date.now();
  const existing = missBuckets.get(key);
  if (existing && existing.reset >= now) {
    existing.count += 1;
    return;
  }
  startWindow(missBuckets, key, now);
}

export function __resetContentClipRateLimitsForTests(
  limits: { buckets?: number; misses?: number } = {},
): void {
  rateBuckets.clear();
  missBuckets.clear();
  pendingRequests.clear();
  rateBucketLimit = limits.buckets ?? RATE_LIMIT_MAX_BUCKETS;
  missLimitForTests = limits.misses ?? null;
}

async function authorize(
  event: H3Event,
  scopes: readonly ContentClipScope[],
  kind: RateKind,
): Promise<ContentClipPeer | Response> {
  const recordingId = getRouterParam(event, "recordingId");
  if (!recordingId) return notFound();
  const peer = await verifyPeer(event, recordingId, scopes);
  if (peer instanceof Response) return peer;
  return overRateLimit(peer, kind) ?? peer;
}

/**
 * Runs `fn` on the Clip if it opens for the reader, counted against that
 * Clip's bucket; a request whose Clip doesn't open counts as a miss.
 */
async function withOpenedClip(
  peer: ContentClipPeer,
  kind: RateKind,
  fn: (opened: OpenedClip) => Promise<Response>,
): Promise<Response> {
  const refused = overRateLimit(peer, kind);
  if (refused) return refused;
  const key = clipKey(peer, kind);
  pendingRequests.set(key, (pendingRequests.get(key) ?? 0) + 1);
  const outcome = { opened: false };
  try {
    return await openClip(peer, async (clip) => {
      outcome.opened = true;
      settlePending(key);
      return rateLimited(peer, kind) ?? fn(clip);
    });
  } finally {
    if (!outcome.opened) {
      settlePending(key);
      countMiss(peer, kind);
    }
  }
}

/**
 * Opens the Clip as the vouched reader, with the document's binding in scope
 * so an active upload binding counts as a share. The Clip's own Trash,
 * takedown, expiry and password rules then apply exactly as they do on a
 * share link, with the owner's exceptions.
 */
async function openClip(
  peer: ContentClipPeer,
  fn: (opened: OpenedClip) => Promise<Response>,
): Promise<Response> {
  // Earlier-screen-time footage plays only through the Clip it is attached
  // to, under that Clip's rules; a document never holds it on its own.
  if (await contextClipIdForFootage(peer.recordingId)) return notFound();
  const binding = await findContentBinding(peer);
  const orgId = await contentReaderOrgId(peer.viewerEmail);
  const open = () =>
    runWithRequestContext(
      {
        ...(peer.viewerEmail !== null ? { userEmail: peer.viewerEmail } : {}),
        ...(peer.viewerName !== null ? { userName: peer.viewerName } : {}),
        ...(orgId !== undefined ? { orgId } : {}),
      },
      async () => {
        const access = await resolveAccess("recording", peer.recordingId);
        if (!access) return notFound();
        const recording = access.resource as Recording;
        const viewerIsOwner = access.role === "owner";
        if (
          isRecordingTrashedForViewer({
            trashedAt: recording.trashedAt,
            viewerIsOwner,
          }) ||
          recording.failureCode === "taken_down"
        ) {
          return notFound();
        }
        if (
          isRecordingExpiredForViewer({
            expiresAt: recording.expiresAt,
            viewerIsOwner,
          })
        ) {
          return errorResponse(410, "Recording has expired", "expired");
        }
        // A password only tightens access, and a document cannot supply one.
        if (
          recordingUsesSharePassword(recording.visibility) &&
          recording.password &&
          !viewerIsOwner
        ) {
          return errorResponse(
            403,
            "This Clip is password protected",
            "password_required",
          );
        }
        return fn({ recording, role: access.role, binding });
      },
    );
  return binding
    ? runWithContentDocGrant(
        contentDocGrantFor(binding, peer.viewerEmail),
        open,
      )
    : open();
}

function forbiddenResponse(error: unknown): Response {
  if (error instanceof ForbiddenError) {
    return errorResponse(403, error.message || "Forbidden", "forbidden");
  }
  throw error;
}

export async function handleContentClipPlayback(
  event: H3Event,
): Promise<Response> {
  const peer = await authorize(
    event,
    [CONTENT_CLIP_SCOPES.read, CONTENT_CLIP_SCOPES.publicRead],
    "read",
  );
  if (peer instanceof Response) return peer;

  return withOpenedClip(peer, "read", async ({ recording, role, binding }) => {
    if (isHeldForRedaction(recording.editsJson, role)) {
      return errorResponse(409, REDACTION_HOLD_MESSAGE, "redaction_pending");
    }
    const copy = await playerCopy(
      recording.id,
      recording.editsJson,
      // Playback grants are transferable, even when issued to an editor.
      false,
      recording.ownerEmail,
    );
    if (copy.blocked)
      return errorResponse(
        409,
        viewerMessage(copy.state === "preparing" ? "preparing" : "failed"),
        "viewer_copy_unavailable",
      );
    const media = copy.media(recording);
    const grant = signContentPlaybackGrant({
      recordingId: recording.id,
      bindingId: binding?.id ?? null,
      viewerEmail: peer.viewerEmail,
    });
    const base = withConfiguredAppBasePath(getAppProductionUrl());
    // Clips' own media routes come back as paths and carry the grant; an
    // embedded provider's player URL goes out as it is.
    const playable = (url: string | null) =>
      url?.startsWith("/")
        ? withContentPlaybackGrant(`${base}${url}`, grant.params)
        : url;

    return json({
      recording: {
        id: recording.id,
        title: recording.title.slice(0, CONTENT_CLIP_RECORDING_TITLE_CHARS),
        kind: recording.kind,
        status: recording.status,
        durationMs: copy.time(recording.durationMs),
        width: recording.width,
        height: recording.height,
        enableComments: Boolean(recording.enableComments),
        embedProvider: recordingEmbedProvider(media),
      },
      playback: {
        videoUrl: playable(
          resolvePlayerVideoUrl(media, { proxyRemoteMedia: true }),
        ),
        posterUrl: playable(resolvePlayerThumbnailUrl(media)),
        expiresAt: grant.expiresAt,
      },
      viewer: {
        isOwner: role === "owner",
        canComment:
          peer.viewerEmail !== null && Boolean(recording.enableComments),
      },
    });
  });
}

const commentListQuerySchema = z.object({
  // A Content from before the bound sends none; it gets the most there is.
  limit: z
    .string()
    .regex(/^[0-9]+$/)
    .transform(Number)
    .pipe(z.number().int().min(1).max(CONTENT_CLIP_MAX_COMMENT_THREADS))
    .default(CONTENT_CLIP_MAX_COMMENT_THREADS),
  view: z.literal(CONTENT_CLIP_OPEN_THREADS_VIEW).optional(),
});

/**
 * The first `limit` thread starts by video time, as `list-comments` orders
 * them, reading one more to tell a full page from the whole list. The
 * open-threads view lists only open threads, each with its replies up to the
 * contract's bound. Text and names are cut to the contract's lengths. A
 * signed-out reader's list carries no commenter's email, nor a name made
 * from one.
 */
async function listCommentThreads(
  peer: ContentClipPeer,
  limit: number,
  openThreads: boolean,
) {
  const { recordingId } = peer;
  const signedOut = peer.viewerEmail === null;
  await assertCommentAccess(recordingId, "read");
  const textChars = openThreads
    ? CONTENT_CLIP_COMMENT_TEXT_CHARS
    : CONTENT_CLIP_COMMENT_PREVIEW_CHARS;
  const comments = (await recordingKitComments(recordingId)).map((comment) => ({
    id: comment.id,
    threadId: comment.threadId,
    authorEmail: comment.authorEmail ?? "",
    authorName: comment.authorName,
    content: firstChars(comment.body, textChars),
    videoTimestampMs: commentVideoTimestampMs(comment.anchor),
    createdAt: comment.createdAt,
    resolved: comment.status === "resolved",
  }));
  const starts = comments
    .filter(
      (comment) =>
        comment.threadId === comment.id && !(openThreads && comment.resolved),
    )
    .sort(byVideoTime);
  const author = <
    Row extends { authorEmail: string; authorName: string | null },
  >(
    row: Row,
  ) => {
    const authorName =
      signedOut && isEmailDerivedName(row.authorName, row.authorEmail)
        ? null
        : row.authorName;
    return {
      ...row,
      authorEmail: signedOut
        ? null
        : row.authorEmail.slice(0, CONTENT_CLIP_COMMENT_AUTHOR_CHARS),
      authorName:
        authorName?.slice(0, CONTENT_CLIP_COMMENT_AUTHOR_CHARS) ?? null,
    };
  };
  const threads = await hydrateCommentAuthorNames(
    starts
      .slice(0, limit)
      .map(({ threadId: _threadId, resolved: _resolved, ...thread }) => thread),
  );
  const truncated = starts.length > limit;
  if (!openThreads) {
    return {
      comments: threads.map(({ createdAt: _createdAt, ...thread }) =>
        author(thread),
      ),
      truncated,
    };
  }

  const replies = listThreadReplies(
    comments,
    threads.map((thread) => thread.id),
  );
  const repliesOf = new Map<string, unknown[]>();
  for (const { threadId, ...reply } of await hydrateCommentAuthorNames(
    replies.rows,
  )) {
    repliesOf.set(threadId, [
      ...(repliesOf.get(threadId) ?? []),
      author(reply),
    ]);
  }
  return {
    comments: threads.map((thread) => ({
      ...author(thread),
      replyCount: replies.counts.get(thread.id) ?? 0,
      replies: repliesOf.get(thread.id) ?? [],
    })),
    truncated,
  };
}

function firstChars(text: string, chars: number): string {
  return text.length <= chars
    ? text
    : Array.from(text).slice(0, chars).join("");
}

/**
 * The listed threads' replies, oldest first, from the earliest thread on and
 * no more than the contract's bound, with how many each thread has.
 */
function listThreadReplies(
  comments: ReadonlyArray<{
    id: string;
    threadId: string;
    authorEmail: string;
    authorName: string | null;
    content: string;
    createdAt: string;
  }>,
  threadIds: string[],
) {
  const threadOrder = new Map(threadIds.map((id, index) => [id, index]));
  const replies = comments.filter(
    (comment) =>
      comment.threadId !== comment.id && threadOrder.has(comment.threadId),
  );
  const counts = new Map<string, number>();
  for (const reply of replies) {
    counts.set(reply.threadId, (counts.get(reply.threadId) ?? 0) + 1);
  }
  const rows = replies
    .sort(
      (a, b) =>
        (threadOrder.get(a.threadId) ?? 0) -
          (threadOrder.get(b.threadId) ?? 0) ||
        a.createdAt.localeCompare(b.createdAt) ||
        a.id.localeCompare(b.id),
    )
    .slice(0, CONTENT_CLIP_MAX_LISTED_REPLIES)
    .map(({ id, threadId, authorEmail, authorName, content, createdAt }) => ({
      id,
      threadId,
      authorEmail,
      authorName,
      content,
      createdAt,
    }));
  return { rows, counts };
}

export async function handleContentClipComments(
  event: H3Event,
): Promise<Response> {
  const peer = await authorize(
    event,
    [CONTENT_CLIP_SCOPES.read, CONTENT_CLIP_SCOPES.publicRead],
    "read",
  );
  if (peer instanceof Response) return peer;
  const query = commentListQuerySchema.safeParse(getQuery(event));
  if (!query.success) return errorResponse(400, "Invalid comment request");

  return withOpenedClip(peer, "read", async ({ recording, role }) => {
    if (
      !canReadRecordingComments({
        enableComments: Boolean(recording.enableComments),
        viewerIsOwner: role === "owner",
      })
    ) {
      return errorResponse(
        403,
        "Comments are turned off for this Clip",
        "comments_disabled",
      );
    }
    try {
      return json(
        await listCommentThreads(
          peer,
          query.data.limit,
          query.data.view === CONTENT_CLIP_OPEN_THREADS_VIEW,
        ),
      );
    } catch (error) {
      return forbiddenResponse(error);
    }
  });
}

const commentText = z
  .string()
  .trim()
  .min(1)
  .max(CONTENT_CLIP_MAX_COMMENT_CHARS);
const commentId = z.string().trim().min(1).max(MAX_COMMENT_ID_CHARS);
const commentWriteSchema = z.discriminatedUnion("operation", [
  z
    .object({
      operation: z.literal("add"),
      content: commentText,
      videoTimestampMs: z
        .number()
        .int()
        .min(0)
        .max(CONTENT_CLIP_MAX_VIDEO_TIMESTAMP_MS),
    })
    .strict(),
  z
    .object({
      operation: z.literal("reply"),
      commentId,
      content: commentText,
    })
    .strict(),
  z
    .object({ operation: z.literal("edit"), commentId, content: commentText })
    .strict(),
  z.object({ operation: z.literal("delete"), commentId }).strict(),
  z
    .object({
      operation: z.literal("resolve"),
      commentId,
      resolved: z.boolean().optional(),
    })
    .strict(),
  z
    .object({
      operation: z.literal("react"),
      commentId,
      emoji: z.string().trim().min(1).max(MAX_EMOJI_CHARS),
    })
    .strict(),
]);
type CommentWrite = z.infer<typeof commentWriteSchema>;

async function isCommentOnRecording(
  id: string,
  recordingId: string,
): Promise<boolean> {
  const comment = await findRecordingComment(id);
  return comment?.resourceId === recordingId;
}

/**
 * Sends a new comment's emails after Clips answers, so the reader never waits
 * on them: each send may take up to a minute, longer than Content waits for
 * an answer. Without the platform's waitUntil they get only a moment before
 * the answer, so a function frozen once it answers can lose them; the comment
 * is saved either way, and an email that fails is logged, never sent again.
 */
async function notifyAfterAnswer(
  event: H3Event,
  write: () => Promise<SavedRecordingComment>,
): Promise<SavedRecordingComment> {
  const sendings: Promise<unknown>[] = [];
  const saved = await withCommentEmailsLater(
    (sending) => sendings.push(sending),
    write,
  );
  if (!sendings.length) return saved;
  const sending = Promise.all(
    sendings.map((pending) =>
      pending.catch((error: unknown) => {
        console.error(
          `[clips] emails for comment ${saved.id} failed after it was saved`,
          error instanceof Error ? error.message : error,
        );
      }),
    ),
  );
  await runInBackground(sending, platformWaitUntil(event.req));
  return saved;
}

async function writeComment(
  write: CommentWrite,
  recordingId: string,
  idempotencyKey: string | undefined,
  event: H3Event,
) {
  switch (write.operation) {
    case "add": {
      const saved = await notifyAfterAnswer(event, () =>
        saveRecordingComment({
          recordingId,
          content: write.content,
          videoTimestampMs: write.videoTimestampMs,
          idempotencyKey,
        }),
      );
      return { id: saved.id, threadId: saved.threadId };
    }
    case "reply": {
      const saved = await notifyAfterAnswer(event, () =>
        saveRecordingReply({
          commentId: write.commentId,
          content: write.content,
          idempotencyKey,
        }),
      );
      return {
        id: saved.id,
        threadId: saved.threadId,
        parentId: saved.parentId,
      };
    }
    case "edit": {
      const { id, content, updatedAt } = await updateComment.run({
        id: write.commentId,
        content: write.content,
      });
      return { id, content, updatedAt };
    }
    case "delete":
      return deleteComment.run({ id: write.commentId });
    case "resolve":
      return resolveComment.run({
        id: write.commentId,
        resolved: write.resolved,
      });
    case "react": {
      const { id, emoji, reacted, reactions } = await reactToComment.run({
        commentId: write.commentId,
        emoji: write.emoji,
      });
      return { id, emoji, reacted, reactions };
    }
  }
}

export async function handleContentClipCommentWrite(
  event: H3Event,
): Promise<Response> {
  const peer = await authorize(event, [CONTENT_CLIP_SCOPES.comment], "write");
  if (peer instanceof Response) return peer;

  let body: unknown;
  try {
    body = await readBodyWithSizeLimit(event, MAX_BODY_BYTES);
  } catch (error) {
    const tooLarge =
      (error as { statusCode?: number } | null)?.statusCode === 413;
    return errorResponse(
      tooLarge ? 413 : 400,
      tooLarge ? "Request body too large" : "Invalid request body",
    );
  }
  const parsed = commentWriteSchema.safeParse(body);
  if (!parsed.success) return errorResponse(400, "Invalid comment request");
  const write = parsed.data;
  const idempotencyKey = getRequestHeader(
    event,
    CONTENT_CLIP_COMMENT_KEY_HEADER,
  );
  if (
    idempotencyKey !== undefined &&
    !CONTENT_CLIP_COMMENT_KEY.test(idempotencyKey)
  ) {
    return errorResponse(400, "Invalid comment request");
  }

  return withOpenedClip(peer, "write", async ({ recording }) => {
    // Stricter than Clips' own `delete-comment`, which lets an author delete
    // with comments off: through a document, comments off means no writes.
    if (!recording.enableComments) {
      return errorResponse(
        403,
        "Comments are turned off for this Clip",
        "comments_disabled",
      );
    }
    if (
      write.operation !== "add" &&
      !(await isCommentOnRecording(write.commentId, peer.recordingId))
    ) {
      return notFound();
    }
    try {
      return json(
        await writeComment(write, peer.recordingId, idempotencyKey, event),
      );
    } catch (error) {
      if (
        isActionContractError(error) &&
        error.statusCode >= 400 &&
        error.statusCode < 500
      ) {
        return errorResponse(error.statusCode, error.message, error.errorCode);
      }
      return forbiddenResponse(error);
    }
  });
}
