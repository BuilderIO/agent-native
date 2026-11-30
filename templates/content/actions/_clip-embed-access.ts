import { fail, type ActionRunContext } from "@agent-native/core/action";
import {
  evaluateFeatureFlagStrict,
  type FeatureFlagScope,
} from "@agent-native/core/feature-flags";
import { captureError } from "@agent-native/core/server";
import {
  getRequestOrgId,
  getRequestUserEmail,
  getRequestUserName,
} from "@agent-native/core/server/request-context";
import { roleSatisfies } from "@agent-native/core/sharing";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import {
  publicClipVisitor,
  takePublicClipRead,
} from "../server/lib/clip-public-visitor.js";
import {
  requestClips,
  type ClipReader,
  type ClipUploader,
} from "../server/lib/clips-peer.js";
import { isPublicViewerOwner } from "../server/lib/public-documents.js";
import { isClipRecordingId } from "../shared/clip-embed-block.js";
import {
  CLIP_PLAYBACK_ERRORS,
  CLIP_UPLOAD_ERRORS,
  type ClipPlayback,
  type ClipPlaybackErrorCode,
  type ClipUploadErrorCode,
} from "../shared/clips-peer-contract.js";
import { CLIP_EMBED_FLAG } from "../shared/feature-flags.js";
import { readContentFormClipPage } from "./_content-forms.js";
import { resolveDocumentAccess } from "./_document-access.js";
import {
  assertAgentsMayCommentOnPage,
  type CallProvenance,
} from "./_document-agent-lock.js";

export const clipEmbedArgsSchema = z.object({
  documentId: z.string().trim().min(1).max(256).describe("Page id"),
  recordingId: z
    .string()
    .refine(isClipRecordingId, "Not a Clips recording id")
    .describe("Clips recording id from the page's Clip block"),
});

const FAILURES: Record<
  ClipPlaybackErrorCode | ClipUploadErrorCode,
  { statusCode: number; message: string }
> = {
  [CLIP_PLAYBACK_ERRORS.disabled]: {
    statusCode: 404,
    message: "Clips in pages are not turned on",
  },
  [CLIP_PLAYBACK_ERRORS.flagUnavailable]: {
    statusCode: 503,
    message: "Could not check whether Clips in pages are turned on",
  },
  [CLIP_PLAYBACK_ERRORS.documentNotFound]: {
    statusCode: 404,
    message: "Page not found",
  },
  [CLIP_UPLOAD_ERRORS.editRequired]: {
    statusCode: 403,
    message: "Only the page's editors can upload to it",
  },
  [CLIP_PLAYBACK_ERRORS.notConfigured]: {
    statusCode: 503,
    message: "Clips is not set up for this Content deployment",
  },
  [CLIP_PLAYBACK_ERRORS.notFound]: {
    statusCode: 404,
    message: "Clip not found",
  },
  [CLIP_PLAYBACK_ERRORS.expired]: {
    statusCode: 410,
    message: "This Clip has expired",
  },
  [CLIP_PLAYBACK_ERRORS.passwordRequired]: {
    statusCode: 403,
    message: "This Clip is password protected",
  },
  [CLIP_PLAYBACK_ERRORS.redactionPending]: {
    statusCode: 409,
    message: "This Clip is waiting for its edits to finish",
  },
  [CLIP_PLAYBACK_ERRORS.commentsDisabled]: {
    statusCode: 403,
    message: "Comments are turned off for this Clip",
  },
  [CLIP_PLAYBACK_ERRORS.commentRequired]: {
    statusCode: 403,
    message: "Only people who can comment on the page can comment on its Clips",
  },
  [CLIP_PLAYBACK_ERRORS.commentKeyUsed]: {
    statusCode: 409,
    message: "A different comment was already saved with this key",
  },
  [CLIP_PLAYBACK_ERRORS.forbidden]: {
    statusCode: 403,
    message: "Clips refused this reader",
  },
  [CLIP_PLAYBACK_ERRORS.unauthorized]: {
    statusCode: 502,
    message: "Clips refused Content's credentials",
  },
  [CLIP_PLAYBACK_ERRORS.rateLimited]: {
    statusCode: 429,
    message: "Too many Clip requests",
  },
  [CLIP_PLAYBACK_ERRORS.unreachable]: {
    statusCode: 502,
    message: "Clips did not answer",
  },
  [CLIP_UPLOAD_ERRORS.failed]: {
    statusCode: 502,
    message: "Clips answered with an error",
  },
};

export function failClip(
  code: ClipPlaybackErrorCode | ClipUploadErrorCode,
): never {
  const { message, statusCode } = FAILURES[code];
  fail(message, { errorCode: code, statusCode });
}

/**
 * Whether Clips in pages is on for this caller. A flag that can't be read
 * refuses like Off, but as its own retryable failure: an outage must not
 * read as an operator's choice.
 */
async function requireClipEmbedFlag(
  scope: FeatureFlagScope,
  codes: {
    disabled: ClipPlaybackErrorCode;
    unavailable: ClipPlaybackErrorCode;
  },
): Promise<void> {
  let enabled: boolean;
  try {
    enabled = await evaluateFeatureFlagStrict(CLIP_EMBED_FLAG.key, scope);
  } catch (error) {
    captureError(error, {
      tags: { source: "content-clips", op: "clip-embed-flag" },
    });
    failClip(codes.unavailable);
  }
  if (!enabled) failClip(codes.disabled);
}

async function documentState(documentId: string) {
  // guard:allow-unscoped — reads only whether a page is public or in Trash, and its org for the rollout flag; signed-in access is decided by resolveDocumentAccess, signed-out access only by visibility "public".
  const [row = null] = await getDb()
    .select({
      visibility: schema.documents.visibility,
      trashedAt: schema.documents.trashedAt,
      orgId: schema.documents.orgId,
      agentTextLocked: schema.documents.agentTextLocked,
    })
    .from(schema.documents)
    .where(eq(schema.documents.id, documentId))
    .limit(1);
  return row;
}

const warnedVisitorReasons = new Set<string>();

/**
 * The reader Content may vouch for to Clips about a Clip in this page, after
 * checking they can read it. A signed-out reader, or a public page's
 * anonymous viewer, counts only on a public page and is never named: each
 * network spends its own reads, here and at Clips, under an opaque key.
 */
export async function authorizeClipReader(
  documentId: string,
  requestHeaders: Headers | undefined,
): Promise<ClipReader> {
  const { reader } = await authorizeReader(documentId);
  if (reader.kind === "signed-in") return reader;

  const visitor = publicClipVisitor(requestHeaders);
  if (visitor.reason && !warnedVisitorReasons.has(visitor.reason)) {
    warnedVisitorReasons.add(visitor.reason);
    console.warn(
      "[content-clips] no readable edge client address on a signed-out Clip read; those readers share one budget",
      { reason: visitor.reason },
    );
  }
  if (visitor.key === null) return { kind: "public", visitorKey: null };
  if (!takePublicClipRead(visitor.key)) {
    failClip(CLIP_PLAYBACK_ERRORS.rateLimited);
  }
  return { kind: "public", visitorKey: visitor.key };
}

/**
 * The reader Content may vouch for to Clips about a Clip on a form's page,
 * reached through the form's link: whoever the link lets in, for a Clip the
 * page the link shows still plays. The page's ID stays on the server.
 */
export async function authorizeClipReaderThroughForm(
  link: string,
  recordingId: string,
  ctx: ActionRunContext | undefined,
): Promise<{ reader: ClipReader; documentId: string }> {
  const page = await readContentFormClipPage(link, recordingId, ctx);
  if (!page) failClip(CLIP_PLAYBACK_ERRORS.notFound);
  const email = getRequestUserEmail();
  const readerEmail = email && !isPublicViewerOwner(email) ? email : null;
  await requireClipEmbedFlag(
    {
      ...(readerEmail ? { userEmail: readerEmail } : {}),
      ...(page.orgId !== null ? { orgId: page.orgId } : {}),
    },
    {
      disabled: CLIP_PLAYBACK_ERRORS.disabled,
      unavailable: CLIP_PLAYBACK_ERRORS.flagUnavailable,
    },
  );
  if (readerEmail) {
    return {
      reader: {
        kind: "signed-in",
        email: readerEmail,
        name: getRequestUserName() ?? null,
      },
      documentId: page.documentId,
    };
  }
  const visitor = publicClipVisitor(ctx?.requestHeaders);
  if (visitor.key !== null && !takePublicClipRead(visitor.key)) {
    failClip(CLIP_PLAYBACK_ERRORS.rateLimited);
  }
  return {
    reader: { kind: "public", visitorKey: visitor.key },
    documentId: page.documentId,
  };
}

const mediaUrl = z
  .string()
  .refine(
    (value) =>
      URL.canParse(value) &&
      ["https:", "http:"].includes(new URL(value).protocol),
  )
  .nullable();

export const clipPlaybackSchema = z.object({
  recording: z.object({
    id: z.string(),
    title: z.string().nullable(),
    kind: z.string().nullable(),
    status: z.string().nullable(),
    durationMs: z.number().nullable(),
    width: z.number().nullable(),
    height: z.number().nullable(),
    enableComments: z.boolean(),
    embedProvider: z.string().nullable(),
  }),
  playback: z.object({
    videoUrl: mediaUrl,
    posterUrl: mediaUrl,
    expiresAt: z.string().refine((value) => !Number.isNaN(Date.parse(value))),
  }),
  viewer: z.object({ isOwner: z.boolean(), canComment: z.boolean() }),
});

export async function playClip(input: {
  reader: ClipReader;
  documentId: string;
  recordingId: string;
}): Promise<ClipPlayback> {
  const result = await requestClips({ ...input, resource: "playback" });
  if (!result.ok) failClip(result.code);
  const parsed = clipPlaybackSchema.safeParse(result.body);
  if (!parsed.success || parsed.data.recording.id !== input.recordingId) {
    console.warn("[content-clips] unreadable playback answer", {
      recordingId: input.recordingId,
    });
    failClip(CLIP_PLAYBACK_ERRORS.unreachable);
  }
  return parsed.data;
}

/**
 * The reader Content may vouch for to Clips to comment on a Clip in this
 * page: a signed-in reader who can comment on the page itself. A signed-out
 * reader of a public page never can, nor can an agent on a page set to Can
 * view.
 */
export async function authorizeClipCommenter(
  documentId: string,
  ctx: CallProvenance | undefined,
): Promise<ClipUploader> {
  const { reader, role, state } = await authorizeReader(documentId);
  if (
    reader.kind !== "signed-in" ||
    !role ||
    !roleSatisfies(role, "commenter")
  ) {
    failClip(CLIP_PLAYBACK_ERRORS.commentRequired);
  }
  assertAgentsMayCommentOnPage(state, ctx);
  return reader;
}

async function authorizeReader(documentId: string) {
  const email = getRequestUserEmail();
  const readerEmail = email && !isPublicViewerOwner(email) ? email : null;

  let role: Parameters<typeof roleSatisfies>[0] | null = null;
  if (readerEmail) {
    const access = await resolveDocumentAccess(documentId, {
      skipResourceBody: true,
    });
    if (!access) failClip(CLIP_PLAYBACK_ERRORS.documentNotFound);
    role = access.role;
  }
  const state = await documentState(documentId);
  if (!state || state.trashedAt) {
    failClip(CLIP_PLAYBACK_ERRORS.documentNotFound);
  }
  if (!readerEmail && state.visibility !== "public") {
    failClip(CLIP_PLAYBACK_ERRORS.documentNotFound);
  }

  // A signed-out reader has no org of their own, so an org's rollout reaches
  // its public pages only through the page's org.
  const flagOrgId = readerEmail ? getRequestOrgId() : state.orgId;
  await requireClipEmbedFlag(
    {
      ...(readerEmail ? { userEmail: readerEmail } : {}),
      ...(flagOrgId !== undefined ? { orgId: flagOrgId } : {}),
    },
    {
      disabled: CLIP_PLAYBACK_ERRORS.disabled,
      unavailable: CLIP_PLAYBACK_ERRORS.flagUnavailable,
    },
  );

  const reader: ClipReader = readerEmail
    ? {
        kind: "signed-in",
        email: readerEmail,
        name: getRequestUserName() ?? null,
      }
    : { kind: "public", visitorKey: null };
  return { reader, role, state };
}

/**
 * The editor Content may vouch for to Clips to upload a Clip into this page,
 * after checking they can edit it. Nothing reaches Clips, and no token is
 * signed, before this returns.
 */
export async function authorizeClipUploader(
  documentId: string,
): Promise<ClipUploader> {
  const email = getRequestUserEmail();
  if (!email || isPublicViewerOwner(email)) {
    failClip(CLIP_UPLOAD_ERRORS.documentNotFound);
  }
  const access = await resolveDocumentAccess(documentId, {
    skipResourceBody: true,
  });
  if (!access) failClip(CLIP_UPLOAD_ERRORS.documentNotFound);
  if (!roleSatisfies(access.role, "editor")) {
    failClip(CLIP_UPLOAD_ERRORS.editRequired);
  }
  const state = await documentState(documentId);
  if (!state || state.trashedAt) failClip(CLIP_UPLOAD_ERRORS.documentNotFound);

  const orgId = getRequestOrgId();
  await requireClipEmbedFlag(
    { userEmail: email, ...(orgId !== undefined ? { orgId } : {}) },
    {
      disabled: CLIP_UPLOAD_ERRORS.disabled,
      unavailable: CLIP_UPLOAD_ERRORS.flagUnavailable,
    },
  );

  return { kind: "signed-in", email, name: getRequestUserName() ?? null };
}
