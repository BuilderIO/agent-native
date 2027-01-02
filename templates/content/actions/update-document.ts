import { randomUUID } from "node:crypto";

import { ActionContractError } from "@agent-native/core";
import { defineAction, type ActionRunContext } from "@agent-native/core/action";
import { writeAppState } from "@agent-native/core/application-state";
import { withCommittedActionAudit } from "@agent-native/core/audit";
import {
  agentTouchDocument,
  CollabStateMalformedError,
  ensureCollabDocsTable,
  markSnapshotAdoptedIfHeld,
  readSnapshotAdoptionState,
} from "@agent-native/core/collab";
import { getDbExec } from "@agent-native/core/db";
import {
  iconValueSchema,
  parseIconValue,
  serializeIconValue,
  type IconValue,
} from "@agent-native/core/icons";
import { buildDeepLink } from "@agent-native/core/server";
import {
  getRequestOrgId,
  getRequestUserEmail,
} from "@agent-native/core/server/request-context";
import { ForbiddenError } from "@agent-native/core/sharing";
import { track } from "@agent-native/core/tracking";
import {
  getGenerationCreativeContext,
  recordGenerationCreativeContext,
  replaceCreativeContextElementProvenance,
  validateGenerationCreativeContext,
} from "@agent-native/creative-context/server";
import type { CreativeContextReuseLabel } from "@agent-native/creative-context/types";
import DiffMatchPatch, { DIFF_INSERT } from "diff-match-patch";
import { and, asc, eq, gt, inArray, lte, sql } from "drizzle-orm";
import * as Y from "yjs";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { commitCanonicalDocumentBodyMutation } from "../server/lib/canonical-document-body-mutation.js";
import { connectWikiLinksTo } from "../server/lib/connect-wiki-links.js";
import {
  documentEditAttribution,
  requireDocumentRequestActor,
} from "../server/lib/document-attribution.js";
import {
  findDocumentBodyIntent,
  preserveDocumentBodyIntent,
  readDocumentBodyIntents,
  readSavedBodies,
  recordDocumentBodyIntent,
  SET_ASIDE_OPERATION,
} from "../server/lib/document-body-intents.js";
import { lockLegacyBodyWrites } from "../server/lib/document-body-revision.js";
import { documentChangeResource } from "../server/lib/document-change-resource.js";
import { recordDocumentHistoryTransition } from "../server/lib/document-history.js";
import { nextDocumentMetadataUpdatedAt } from "../server/lib/document-metadata-updated-at.js";
import { propagateDocumentTitle } from "../server/lib/document-title-propagation.js";
import { nextDocumentUpdatedAt } from "../server/lib/document-updated-at.js";
import {
  parseDocumentFavorite,
  parseDocumentHideFromSearch,
} from "../server/lib/documents.js";
import { assertInteractiveHtmlBlocks } from "../server/lib/interactive-html-blocks.js";
import {
  liveBodyWriterGateForRow,
  liveBodyWriterPageColumns,
} from "../server/lib/live-body-writer.js";
import {
  liveCopyHeld,
  wentToHistory,
  livePageWithUnseenWrites,
} from "../server/lib/live-page.js";
import {
  syncPrivateBodyReferences,
  syncPrivateIconReference,
  verifyPrivateIconAssignment,
} from "../server/lib/private-icon-references.js";
import { assertNoNewlySharedVideoIds } from "../server/lib/video-block-ids.js";
import { liveCopyHoldsSave } from "../server/live-copy/holds.js";
import type {
  DocumentUpdateResponse,
  LiveCopyBodySave,
} from "../shared/api.js";
import { editorBlockIdsForSavedText } from "../shared/block-identity-ids.js";
import { newlySharedCommentAnchorIds } from "../shared/comment-block-anchor.js";
import { applyContentPersonalNavigationPatch } from "../shared/content-personal-navigation-patch.js";
import {
  addsOnlyTo,
  bodyHoldsChanges,
  mergeDocumentBodyIntents,
  showsAddedText,
  withoutChange,
  changedBlocksBetween,
} from "../shared/document-intent-merge.js";
import {
  compareLiveBody,
  materializeLiveBody,
  type LiveBody,
} from "../shared/live-body.js";
import {
  mergeKeepingEditedBlocks,
  mergeMarkerFallbackBlocks,
} from "../shared/marker-fallback-block-merge.js";
import { canonicalizeNfm, inspectNfmFidelity } from "../shared/nfm.js";
import {
  lockPrimaryBlocksFields,
  persistBlocksFieldIdentity,
} from "./_blocks-field-identity.js";
import {
  browserSavePayloadDigest,
  findBrowserSaveAttempt,
  readBrowserSaveAttempt,
  type BrowserSaveAttemptConfirmation,
} from "./_browser-document-save-attempt.js";
import { BUILDER_CMS_BODY_CONTENT_KEY } from "./_builder-cms-source-adapter.js";
import { reconcileInlineDatabasesForDocumentWithDb } from "./_content-database-lifecycle.js";
import {
  migratePersonalDatabaseViewOverrides,
  personalDatabaseViewSettingKey,
} from "./_content-database-personal-view.js";
import {
  favoriteDocumentIds,
  favoritesSystemIds,
  setFavoriteMembership,
} from "./_content-favorites.js";
import {
  contentSaveOutcome,
  contentSaveAuditOutcome,
  observeDocumentUpdateOutcome,
  scopeContentSaveAudit,
} from "./_content-save-outcomes.js";
import { listContentOrganizationMemberships } from "./_content-space-access.js";
import { provisionContentSpaces } from "./_content-spaces.js";
import {
  assertAgentsMayEditPageText,
  isAgentCall,
} from "./_document-agent-lock.js";
import {
  assertEditableDocument,
  documentContentHash,
  documentRevisionToken,
  parseDocumentRevisionToken,
} from "./_document-edit-mutation.js";
import {
  assertDocumentMutationAccess,
  resolveDocumentAccessForMutation,
} from "./_document-mutation-access.js";
import { lockDocumentForSave } from "./_document-save-locks.js";
import {
  assertLocalFolderAllowsPageEdit,
  assertSourceAllowsPageEdit,
  serializeDocumentSource,
} from "./_document-source.js";
import {
  lockPreviewDocumentDraftSettlement,
  readDiscardedPreviewDraftGeneration,
  settlePreviewDocumentDraft,
} from "./_preview-document-draft-settlement.js";
import { mutateContentUserSettingTransaction } from "./_user-setting-transaction.js";

export interface DocumentUpdateConflictResponse {
  conflict: true;
  id: string;
  document: DocumentUpdateResponse;
}

export interface DocumentUpdateSupersededResponse {
  superseded: true;
  id: string;
  document: DocumentUpdateResponse;
  editorSessionId: string;
  editGeneration: number;
  discardedGeneration: number;
}

type BrowserDocumentUpdateResponse = DocumentUpdateResponse & {
  browserSaveAttempt?: BrowserSaveAttemptConfirmation;
};

export interface DocumentUpdatePreservationResponse {
  preservationRequired: true;
  id: string;
  document: DocumentUpdateResponse;
  reason: "structure" | "provenance";
  checkpointId: string;
}

type DocumentUpdateActionResponse =
  | BrowserDocumentUpdateResponse
  | DocumentUpdateConflictResponse
  | DocumentUpdateSupersededResponse
  | DocumentUpdatePreservationResponse;

function documentMetadataResponse(result: DocumentUpdateActionResponse) {
  if ("document" in result) {
    const {
      content: _content,
      contentFidelity: _contentFidelity,
      ...document
    } = result.document;
    return { ...result, document };
  }
  const {
    content: _content,
    contentFidelity: _contentFidelity,
    ...metadata
  } = result;
  return metadata;
}

const documentAuditOwner = Symbol("documentAuditOwner");

type DocumentAuditScopedResult = {
  [documentAuditOwner]?: string;
};

function scopeDocumentAudit<T extends object>(result: T, ownerEmail: string) {
  Object.defineProperty(result, documentAuditOwner, { value: ownerEmail });
  return result;
}

function documentUpdateResponse(
  doc: typeof schema.documents.$inferSelect,
  accessRole: NonNullable<DocumentUpdateResponse["accessRole"]>,
  isFavorite: boolean,
  softDeletedDatabaseIds: string[] = [],
  browserSaveAttempt?: BrowserSaveAttemptConfirmation,
): BrowserDocumentUpdateResponse {
  return {
    id: doc.id,
    urlPath: `/page/${doc.id}`,
    parentId: doc.parentId,
    title: doc.title,
    content: doc.content,
    description: doc.description,
    icon: doc.icon,
    position: doc.position,
    isFavorite,
    hideFromSearch: parseDocumentHideFromSearch(doc.hideFromSearch),
    visibility: doc.visibility,
    accessRole,
    canComment: canCommentRole(accessRole),
    canEdit: canEditRole(accessRole),
    canManage: canManageRole(accessRole),
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    revision: documentRevisionToken(doc.bodyRevision, doc.content),
    bodyRevision: doc.bodyRevision,
    contentHash: documentContentHash(doc.content),
    contentFidelity: inspectNfmFidelity(doc.content),
    source: serializeDocumentSource(doc),
    softDeletedDatabaseIds,
    ...(browserSaveAttempt ? { browserSaveAttempt } : {}),
    ...(browserSaveAttempt?.result === "displaced-preserved"
      ? {
          bodyIntentOutcome: {
            status: "displaced-preserved" as const,
            ...(browserSaveAttempt.displacedCheckpointId
              ? {
                  displacedCheckpointId:
                    browserSaveAttempt.displacedCheckpointId,
                }
              : {}),
          },
        }
      : browserSaveAttempt?.bodySave
        ? {
            bodySave: browserSaveAttempt.bodySave,
            bodyIntentOutcome: { status: "applied" as const },
          }
        : browserSaveAttempt?.setAsideCheckpointId
          ? {
              bodyIntentOutcome: {
                status: "applied" as const,
                setAsideCheckpointId: browserSaveAttempt.setAsideCheckpointId,
              },
            }
          : {}),
  };
}

// Compatibility for tabs which used the latest SQL revision even when
// their editor still showed an earlier one.
function liveHoldsOutsideWrite(
  collabState: Uint8Array,
  beforeContent: string,
  afterContent: string,
  candidateContent: string,
): boolean {
  const liveDoc = new Y.Doc();
  try {
    Y.applyUpdate(liveDoc, collabState);
    const liveBody = materializeLiveBody(liveDoc);
    if (liveBody.kind !== "body") return false;
    if (bodyHoldsChanges(beforeContent, liveBody.markdown, afterContent)) {
      return true;
    }
    const dmp = new DiffMatchPatch();
    const diffs = dmp.diff_main(beforeContent, afterContent, true);
    dmp.diff_cleanupSemantic(diffs);
    const insertedSpans = diffs
      .filter(([op, text]) => op === DIFF_INSERT && text.trim().length > 0)
      .map(([, text]) => text.trim());
    return (
      insertedSpans.length > 0 &&
      insertedSpans.every(
        (span) =>
          liveBody.markdown.includes(span) && !candidateContent.includes(span),
      )
    );
  } catch {
    // coercion-ok: undecodable live snapshot treated as not holding outside write
    return false;
  } finally {
    liveDoc.destroy();
  }
}

/** The page the server's live copy shows, or null when it can't be read. */
function liveBodyOf(collabState: Uint8Array): LiveBody | null {
  const liveDoc = new Y.Doc();
  try {
    Y.applyUpdate(liveDoc, collabState);
    return materializeLiveBody(liveDoc);
  } catch {
    // coercion-ok: an undecodable live copy proves nothing, so the save merges
    return null;
  } finally {
    liveDoc.destroy();
  }
}

/** Whether the server's live copy shows exactly `body`. */
function liveCopyShows(collabState: Uint8Array, body: string): boolean {
  const liveDoc = new Y.Doc();
  try {
    Y.applyUpdate(liveDoc, collabState);
    const parity = compareLiveBody(materializeLiveBody(liveDoc), body);
    return parity === "match" || parity === "equivalent";
  } catch {
    // coercion-ok: an undecodable live copy proves nothing, so the save merges
    return false;
  } finally {
    liveDoc.destroy();
  }
}

const MAX_LIVE_SNAPSHOT = 4_000_000;
const MAX_OUTSIDE_COMMITS = 6;
const MAX_SHOWN_BODIES = 4;
const MAX_REBUILT_BODIES = 256;

// A queued edit can already include this writer's last insertion while
// missing the outside changes merged into that save. Another tab, or this one
// before a reload, can have saved text this page shows too. Reconstruct that
// previous body only if it matches its recorded candidate exactly.
async function queuedEditBase(args: {
  db: ReturnType<typeof getDb>;
  ownerEmail: string;
  documentId: string;
  writerId: string;
  generation: number | undefined;
  base: string;
  baseRevision: number;
  candidate: string;
  current: string;
  revision: number;
  priorIntents: Awaited<ReturnType<typeof readDocumentBodyIntents>>;
}): Promise<string> {
  const { base, candidate, writerId, generation } = args;
  if (generation === undefined) return base;
  const commits = args.priorIntents.filter((intent) => intent.canonicalChanged);
  const own = commits.filter((intent) => intent.writerId === writerId);
  const last = own.length > 0 ? own[own.length - 1] : undefined;
  if (last && (last.generation === undefined || last.generation >= generation))
    return base;
  const saves = (
    last
      ? [last]
      : commits
          .filter((intent) => intent.writerId.startsWith("browser:"))
          .slice(-MAX_SHOWN_BODIES)
          .reverse()
  )
    .filter(
      (save) =>
        save.authoredBaseRevision <= args.baseRevision &&
        args.baseRevision - save.authoredBaseRevision <= MAX_OUTSIDE_COMMITS,
    )
    .map((save) => ({
      save,
      // Changes this page has seen by now, but maybe not when it saved.
      seenSince: Array.from(
        { length: args.baseRevision - save.authoredBaseRevision },
        (_, index) => args.baseRevision - index,
      ),
      outside: commits
        .filter(
          (entry) =>
            entry.writerId !== save.writerId &&
            entry.committedRevision < save.committedRevision,
        )
        .reverse(),
    }))
    .filter(({ outside }) => outside.length <= MAX_OUTSIDE_COMMITS);

  const revisions = new Set(
    saves.flatMap(({ save, outside, seenSince }) => [
      save.committedRevision,
      ...[
        ...outside.map((entry) => entry.committedRevision),
        ...seenSince,
      ].flatMap((revision) => [revision - 1, revision]),
    ]),
  );
  revisions.delete(args.baseRevision);
  revisions.delete(args.revision);
  const saved = await readSavedBodies({
    db: args.db,
    ownerEmail: args.ownerEmail,
    documentId: args.documentId,
    revisions: [...revisions],
  });
  const contentAt = (revision: number): string | undefined =>
    revision === args.baseRevision
      ? base
      : revision === args.revision
        ? args.current
        : saved.get(revision)?.content;

  // Each body with any of the changes that made `changes` taken back out.
  const without = (body: string, changes: number[]): string[] => {
    const bodies = new Set([body]);
    for (const revision of changes) {
      const before = contentAt(revision - 1);
      const after = contentAt(revision);
      if (before === undefined || after === undefined) continue;
      for (const entry of [...bodies]) {
        if (bodies.size >= MAX_REBUILT_BODIES) break;
        for (const rebuilt of withoutChange(entry, before, after))
          bodies.add(rebuilt);
      }
    }
    return [...bodies];
  };
  for (const { save, outside, seenSince } of saves) {
    const committed = contentAt(save.committedRevision);
    if (committed === undefined) continue;
    // Collaboration may or may not have shown the editor each outside change
    // before that save, so its recorded candidate decides.
    const body = without(
      committed,
      outside.map((entry) => entry.committedRevision),
    ).find((entry) =>
      without(entry, seenSince).some(
        (sent) => documentContentHash(sent) === save.candidateHash,
      ),
    );
    if (body === undefined) continue;
    if (last) return body;
    // Another tab's text only stands in for the base when nothing was deleted
    // from the page in it. Its deletion would read as text typed here.
    if (!addsOnlyTo(base, body)) continue;
    if (addsOnlyTo(body, candidate)) return body;
    // An older copy of that text adds nothing to it. One with words deleted
    // from the page isn't such a copy.
    if (addsOnlyTo(base, candidate) && addsOnlyTo(candidate, body))
      return candidate;
  }
  return base;
}

function documentConflictResponse(
  doc: typeof schema.documents.$inferSelect,
  accessRole: NonNullable<DocumentUpdateResponse["accessRole"]>,
  isFavorite: boolean,
): DocumentUpdateConflictResponse {
  return {
    conflict: true,
    id: doc.id,
    document: documentUpdateResponse(doc, accessRole, isFavorite),
  };
}

// A script or automation treats any answered request as a save.
function staleBaseRevisionError(doc: {
  bodyRevision: number;
  content: string;
}) {
  return new ActionContractError(
    "The page changed after it was read; nothing was saved. Read it again with get-document and retry with its baseRevision.",
    {
      errorCode: "DOCUMENT_REVISION_CONFLICT",
      details: {
        currentRevision: documentRevisionToken(doc.bodyRevision, doc.content),
      },
      statusCode: 409,
    },
  );
}

function isFavoriteOnlyUpdate(args: {
  isFavorite?: boolean;
  title?: string;
  content?: string;
  description?: string;
  icon?: IconValue | string | null;
}) {
  return (
    args.isFavorite !== undefined &&
    args.title === undefined &&
    args.content === undefined &&
    args.description === undefined &&
    args.icon === undefined
  );
}

function isScopedWidgetDocumentWriter(
  ctx: ActionRunContext | undefined,
  documentId: string,
) {
  const grant = ctx?.mcpDirectoryWidgetWrite;
  return (
    ctx?.caller === "mcp-widget-write" &&
    grant?.appId === "content" &&
    Array.isArray(grant.actionNames) &&
    grant.actionNames.includes("update-document") &&
    grant.resourceIds?.documentId === documentId
  );
}

function assertWidgetDocumentWriteScope(
  ctx: ActionRunContext | undefined,
  documentId: string,
) {
  if (
    ctx?.caller === "mcp-widget-write" &&
    !isScopedWidgetDocumentWriter(ctx, documentId)
  ) {
    throw new ActionContractError(
      "This Content widget write capability is missing or scoped to a different document or action.",
      {
        errorCode: "mcp_widget_write_scope_mismatch",
        statusCode: 403,
      },
    );
  }
}

const reuseLabelSchema = z.object({
  itemId: z.string().min(1).optional(),
  itemVersionId: z.string().min(1).optional(),
  kind: z.string().min(1),
  label: z.string().min(1),
  dataRole: z.literal("untrusted-reference").default("untrusted-reference"),
  elementId: z.string().min(1).optional(),
  influence: z
    .enum(["reused", "adapted", "reference-conditioned", "generated"])
    .optional(),
});

async function documentMutationCreativeContext(input: {
  documentId: string;
  contextPackId?: string;
  contextModeOverride?: "off";
  reuseLabels: CreativeContextReuseLabel[];
  artifactAccessAsserted: boolean;
  skipPreviousRead?: boolean;
}) {
  const previous =
    input.skipPreviousRead || input.contextModeOverride === "off"
      ? null
      : await getGenerationCreativeContext({
          appId: "content",
          artifactType: "document",
          artifactId: input.documentId,
        });
  if (
    !previous &&
    !input.contextPackId &&
    !input.contextModeOverride &&
    !input.reuseLabels.length
  ) {
    return undefined;
  }
  if (
    input.contextPackId !== undefined &&
    previous?.contextPackId &&
    input.contextPackId !== previous.contextPackId
  ) {
    throw new Error(
      "The document update must preserve the document's creative-context pack",
    );
  }
  const requestedLabels: CreativeContextReuseLabel[] = input.reuseLabels.length
    ? input.reuseLabels
    : [
        {
          kind: "document",
          label: "Net-new document update",
          dataRole: "untrusted-reference",
          elementId: input.documentId,
          influence: "generated",
        },
      ];
  const validated = await validateGenerationCreativeContext({
    contextPackId: input.contextPackId ?? previous?.contextPackId,
    contextPackSource:
      input.contextPackId === undefined ? "inherited" : "explicit",
    contextModeOverride: input.contextModeOverride,
    reuseLabels: requestedLabels,
    reuseLabelsSource: input.reuseLabels.length ? "explicit" : "inherited",
  });
  const nextElementProvenance = validated.reuseLabels.map((label) => ({
    elementId: input.documentId,
    influence: label.influence ?? ("reference-conditioned" as const),
    ...(label.itemId ? { itemId: label.itemId } : {}),
    ...(label.itemVersionId ? { itemVersionId: label.itemVersionId } : {}),
    label: label.label,
  }));
  const contextMode =
    validated.contextMode === "off"
      ? "off"
      : (previous?.contextMode ?? validated.contextMode);
  return {
    contextMode,
    contextPackId: validated.contextPackId,
    reuseLabels: validated.reuseLabels,
    elementProvenance:
      contextMode === "off"
        ? nextElementProvenance
        : replaceCreativeContextElementProvenance(
            previous?.elementProvenance ?? [],
            nextElementProvenance,
          ),
  };
}

function canManageRole(role: string) {
  return role === "owner" || role === "admin";
}

function canEditRole(role: string) {
  return role === "owner" || role === "admin" || role === "editor";
}

function canCommentRole(role: string) {
  return (
    role === "owner" ||
    role === "admin" ||
    role === "editor" ||
    role === "commenter"
  );
}

async function setFavoriteAndOrder(args: {
  db: ReturnType<typeof getDb>;
  userEmail: string;
  documentId: string;
  favorite: boolean;
  now: string;
}) {
  const favoritesDatabaseId = favoritesSystemIds(args.userEmail).databaseId;
  const settingName = personalDatabaseViewSettingKey(favoritesDatabaseId);
  return mutateContentUserSettingTransaction(
    (callback) => args.db.transaction(callback),
    args.userEmail,
    settingName,
    async (tx, current) => {
      const migrated = migratePersonalDatabaseViewOverrides(
        current,
        favoritesDatabaseId,
        "favorites",
      );
      const activeViewId = migrated?.activeViewId ?? "default";
      const membership = await setFavoriteMembership({
        db: tx as unknown as ReturnType<typeof getDb>,
        userEmail: args.userEmail,
        documentId: args.documentId,
        favorite: args.favorite,
        now: args.now,
      });
      const ordered =
        migrated?.views
          .find((view) => view.id === activeViewId)
          ?.sidebarOrder?.itemIds.includes(membership.membershipId) ?? false;
      return {
        value: applyContentPersonalNavigationPatch(
          migrated,
          {
            sidebarOrder: {
              operation: args.favorite ? "prepend" : "remove",
              viewId: activeViewId,
              itemId: membership.membershipId,
            },
          },
          [{ id: activeViewId, sorts: [], filters: [], filterMode: "and" }],
        ) as unknown as Record<string, unknown>,
        result: {
          ...membership,
          changed: membership.changed || ordered !== args.favorite,
        },
      };
    },
  );
}

function builderBodyWithoutImageSourceComponentMarkers(
  content: string | null | undefined,
) {
  return (content ?? "")
    .replace(/(?:^|\n)<SourceComponent\b[\s\S]*?\/>[ \t]*(?=\n|$)/g, (marker) =>
      marker.includes('componentName="Image"') ? "\n" : marker,
    )
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function builderBodyWithoutMarkdownImages(content: string | null | undefined) {
  return (content ?? "")
    .replace(
      /(?:^|\n)!\[(?:\\.|[^\]\\])*\]\(\S+?(?:\s+"[^"]*")?\)[ \t]*(?=\n|$)/g,
      "\n",
    )
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function normalizedBuilderBodyProse(content: string | null | undefined) {
  return (content ?? "")
    .normalize("NFKC")
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function isEffectivelyEmptyDocumentContent(
  content: string | null | undefined,
) {
  const normalized = (content ?? "").trim();
  return (
    normalized === "" ||
    normalized.split(/\r?\n/).every((line) => {
      const trimmed = line.trim();
      return trimmed === "" || /^<empty-block\b[^>]*\/>$/.test(trimmed);
    })
  );
}

export function shouldRejectStaleEmptyBodySave(args: {
  incomingContent: string | null | undefined;
  currentContent: string | null | undefined;
  loadedUpdatedAt: string | null | undefined;
  currentUpdatedAt: string | null | undefined;
  loadedContentWasEmpty?: boolean | null | undefined;
}) {
  if (!args.loadedUpdatedAt || !args.currentUpdatedAt) return false;
  if (!isEffectivelyEmptyDocumentContent(args.incomingContent)) return false;
  if (isEffectivelyEmptyDocumentContent(args.currentContent)) return false;
  if (args.loadedContentWasEmpty === true) return true;
  return (
    new Date(args.currentUpdatedAt).getTime() >
    new Date(args.loadedUpdatedAt).getTime()
  );
}

export function firstChangedQuote(
  previous: string,
  next: string,
  maxLen = 80,
): string {
  if (!next) return "";
  if (previous === next) return next.slice(0, maxLen);
  let start = 0;
  const min = Math.min(previous.length, next.length);
  while (start < min && previous[start] === next[start]) start++;
  while (start < next.length && /\s/.test(next[start])) start++;
  return next.slice(start, start + maxLen).trim() || next.slice(0, maxLen);
}

export function isStaleBuilderImageSourceComponentSave(args: {
  incomingContent: string;
  currentContent: string;
  sourceContent: string | null | undefined;
}) {
  const sourceContent = args.sourceContent ?? "";
  const currentMatchesSource =
    normalizedBuilderBodyProse(args.currentContent) ===
    normalizedBuilderBodyProse(sourceContent);
  if (
    !args.incomingContent.includes('componentName="Image"') ||
    !sourceContent.includes("![") ||
    sourceContent.includes('componentName="Image"') ||
    !currentMatchesSource
  ) {
    return false;
  }
  return (
    normalizedBuilderBodyProse(
      builderBodyWithoutImageSourceComponentMarkers(args.incomingContent),
    ) ===
    normalizedBuilderBodyProse(builderBodyWithoutMarkdownImages(sourceContent))
  );
}

const saveObservationTimestampSchema = z.iso.datetime({ offset: true });

const updateDocumentAction = defineAction({
  description:
    "Update an existing page's or database's metadata, preserving omitted fields. To replace or clear its description, pass only id and description (an empty string clears it); for a database, id is its backing documentId, not its databaseId. Returns saved metadata including the full description in structuredContent. Agents must use get-document followed by edit-document with baseRevision and idempotencyKey for body changes.",
  deferLoading: false,
  mcpTool: true,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: false,
  },
  mcpApp: { structuredContent: true },
  publicAgent: {
    expose: true,
    readOnly: false,
    requiresAuth: true,
    isConsequential: true,
    title: "Update Content Document",
    description:
      "Update a page's or database's metadata while preserving omitted fields. Use id and description to replace or clear page guidance. For body changes, use get-document followed by edit-document with its revision protocol.",
  },
  schema: z.object({
    id: z.string().describe("Document ID (required)"),
    title: z.string().optional().describe("New title"),
    content: z.string().optional().describe("New markdown content"),
    description: z
      .string()
      .optional()
      .describe(
        "Full page or database guidance; an empty string clears it. Does not alter the Markdown body. Leading and trailing whitespace is trimmed.",
      ),
    icon: z
      .union([z.string(), iconValueSchema])
      .nullable()
      .optional()
      .describe("New emoji, Tabler icon, or uploaded image icon"),
    isFavorite: z.coerce
      .boolean()
      .optional()
      .describe("Favorite status (true/false)"),
    loadedUpdatedAt: z
      .string()
      .optional()
      .describe("Document updatedAt value the client loaded before editing"),
    loadedContentWasEmpty: z
      .boolean()
      .optional()
      .describe("Whether the client-loaded content snapshot was empty"),
    baseUpdatedAt: z
      .string()
      .optional()
      .describe(
        "updatedAt of the last-loaded document snapshot; enables compare-and-swap for content saves",
      ),
    recoveryExpectedUpdatedAt: z.string().optional(),
    baseRevision: z
      .string()
      .optional()
      .describe(
        "Opaque body revision from get-document; guards content saves without treating metadata changes as body conflicts. Scripts, the CLI and automations send it, or baseUpdatedAt, with content.",
      ),
    authoredBaseRevision: z.string().optional(),
    authoredBaseObserved: z.literal(true).optional(),
    // The person saw that base beside their text and chose their text, so
    // nothing the base holds goes back in.
    authoredBaseReviewed: z.literal(true).optional(),
    // Sent with every body by a page that knows a save can start from the live
    // copy, also when the fields that prove it are left out. A page loaded
    // before that saves and takes bodies in as it always did.
    liveCopyAware: z.literal(true).optional(),
    // The Yjs snapshot of the editor's own doc when it read this body. The
    // server checks that its live copy holds all of it, deletions included. One
    // that is too long or can't be read proves nothing; the save still counts.
    authoredLiveSnapshotBase64: z.string().optional(),
    // Body copies take any length `content` takes. A tighter cap here refused
    // every editor save of a longer page, so the editor retried until closed.
    authoredBaseContent: z.string().optional(),
    authoredCandidateContent: z.string().optional(),
    baseTitle: z
      .string()
      .optional()
      .describe(
        "Exact title from the caller's base snapshot for a title update",
      ),
    historySessionId: z
      .string()
      .min(1)
      .max(200)
      .optional()
      .describe(
        "Browser editor session ID used to group related title and body saves",
      ),
    editorSessionId: z
      .string()
      .min(1)
      .max(200)
      .optional()
      .describe("Stable browser-tab identity for recovery-draft ordering"),
    editorEditGeneration: z
      .number()
      .int()
      .nonnegative()
      .optional()
      .describe(
        "Browser-local edit generation acknowledged by this save; paired with editorSessionId",
      ),
    editorSnapshotTitle: z.string().max(10_000).optional(),
    editorSnapshotTitleBase: z
      .string()
      .max(10_000)
      .optional()
      .describe(
        "The saved title the editor's snapshot title started from; when they match, the editor never edited the title",
      ),
    editorSnapshotContent: z.string().optional(),
    editorBlockIds: z
      .object({
        shape: z.string().min(1).max(100),
        idsByPath: z.record(z.string().max(200), z.string().min(1).max(200)),
      })
      .optional()
      .describe(
        "The browser editor's block IDs by path, so links to its blocks survive the save",
      ),
    browserSaveAttemptId: z
      .string()
      .min(1)
      .max(200)
      .optional()
      .describe(
        "Immutable browser save attempt ID; retry with the exact same payload",
      ),
    localSourceRevision: z
      .string()
      .min(1)
      .max(256)
      .optional()
      .describe(
        "Revision the local folder bridge returned after this editor save wrote the page's file. Only the browser editor that wrote the file sends it.",
      ),
    preserveLeadingTitleHeading: z
      .boolean()
      .optional()
      .default(false)
      .describe(
        "Preserve a leading H1 that matches the title when reproducing an exact saved body.",
      ),
    contextPackId: z
      .string()
      .optional()
      .describe("Exact Creative Context pack used for this agent update."),
    contextModeOverride: z
      .literal("off")
      .optional()
      .describe(
        "Disable Creative Context for this agent update only without changing the saved preference.",
      ),
    reuseLabels: z
      .array(reuseLabelSchema)
      .optional()
      .default([])
      .describe("Exact item versions that influenced this agent update."),
  }),
  audit: {
    recordInputs: false,
    target: (args, result) => {
      const favoriteOnly = isFavoriteOnlyUpdate(args);
      return {
        type: "document",
        id: args.id,
        ownerEmail: favoriteOnly
          ? undefined
          : (result as DocumentAuditScopedResult | null)?.[documentAuditOwner],
        visibility: "private",
      };
    },
    summary: (args, result) =>
      `update-document outcome=${contentSaveOutcome(result) ?? contentSaveAuditOutcome() ?? "refused"} document=${args.id}`,
  },
  changeResource: (input) => documentChangeResource(input.id),
  run: observeDocumentUpdateOutcome(
    async (
      args,
      ctx,
      measurement,
    ): Promise<
      DocumentUpdateActionResponse | ReturnType<typeof documentMetadataResponse>
    > => {
      measurement.record = !isFavoriteOnlyUpdate(args);
      const id = args.id;
      if (!id)
        throw new ActionContractError("--id is required", {
          errorCode: "DOCUMENT_ID_REQUIRED",
          statusCode: 400,
        });
      assertWidgetDocumentWriteScope(ctx, id);
      if (
        (args.editorSessionId === undefined) !==
        (args.editorEditGeneration === undefined)
      ) {
        throw new ActionContractError(
          "editorSessionId and editorEditGeneration must be provided together.",
          { errorCode: "INVALID_EDITOR_EDIT_IDENTITY", statusCode: 400 },
        );
      }
      if (
        (args.editorSnapshotTitle === undefined) !==
        (args.editorSnapshotContent === undefined)
      ) {
        throw new ActionContractError(
          "editorSnapshotTitle and editorSnapshotContent must be provided together.",
          { errorCode: "INVALID_EDITOR_SNAPSHOT", statusCode: 400 },
        );
      }
      if (
        args.editorSnapshotTitleBase !== undefined &&
        args.editorSnapshotTitle === undefined
      ) {
        throw new ActionContractError(
          "editorSnapshotTitleBase requires editorSnapshotTitle.",
          { errorCode: "INVALID_EDITOR_SNAPSHOT", statusCode: 400 },
        );
      }
      const authoredFields = [
        args.authoredBaseRevision,
        args.authoredBaseContent,
        args.authoredCandidateContent,
      ];
      if (
        (args.authoredBaseObserved ||
          args.authoredBaseReviewed ||
          args.authoredLiveSnapshotBase64 !== undefined ||
          authoredFields.some((value) => value !== undefined)) &&
        (authoredFields.some((value) => value === undefined) ||
          args.content === undefined ||
          args.editorSessionId === undefined ||
          args.editorEditGeneration === undefined ||
          args.browserSaveAttemptId === undefined)
      ) {
        throw new ActionContractError(
          "Authored body intent requires a complete base, candidate, editor identity, and save attempt ID.",
          { errorCode: "INVALID_AUTHORED_BODY_INTENT", statusCode: 400 },
        );
      }
      const authoredBase = args.authoredBaseRevision
        ? parseDocumentRevisionToken(args.authoredBaseRevision)
        : null;
      if (
        args.authoredBaseRevision &&
        (!authoredBase ||
          authoredBase.contentHash !==
            documentContentHash(args.authoredBaseContent as string))
      ) {
        throw new ActionContractError(
          "The authored body base does not match its revision.",
          { errorCode: "INVALID_AUTHORED_BODY_BASE", statusCode: 400 },
        );
      }
      if (args.isFavorite !== undefined && !isFavoriteOnlyUpdate(args)) {
        throw new ActionContractError(
          "Favorite changes must be submitted separately from document field changes.",
          {
            errorCode: "FAVORITE_UPDATE_MUST_BE_SEPARATE",
            statusCode: 400,
          },
        );
      }
      if (
        args.title !== undefined &&
        args.content !== undefined &&
        args.baseRevision !== undefined &&
        args.baseTitle === undefined
      ) {
        throw new ActionContractError(
          "Combined title and body saves require baseTitle with baseRevision.",
          { errorCode: "BASE_TITLE_REQUIRED", statusCode: 400 },
        );
      }

      const isExternalCaller =
        ctx?.caller === "tool" ||
        ctx?.caller === "mcp" ||
        ctx?.caller === "webmcp" ||
        ctx?.caller === "a2a";
      const trustsEditorBlockIds = !ctx || ctx.caller === "frontend";
      const respond = (result: DocumentUpdateActionResponse, owner: string) =>
        scopeDocumentAudit(
          isExternalCaller ? documentMetadataResponse(result) : result,
          owner,
        );
      if (
        args.browserSaveAttemptId !== undefined &&
        ((ctx?.caller !== "frontend" &&
          !isScopedWidgetDocumentWriter(ctx, id)) ||
          (args.title === undefined && args.content === undefined))
      ) {
        throw new ActionContractError(
          "Browser save attempts require a frontend title or content save.",
          { errorCode: "INVALID_BROWSER_SAVE_ATTEMPT", statusCode: 400 },
        );
      }
      const isOutsideBodyWrite =
        args.content !== undefined &&
        ctx !== undefined &&
        ctx.caller !== "frontend" &&
        !isScopedWidgetDocumentWriter(ctx, id);
      if (isOutsideBodyWrite) {
        if (isExternalCaller) {
          throw new ActionContractError(
            "External document body updates require get-document followed by edit-document with baseRevision and idempotencyKey.",
            {
              errorCode: "DOCUMENT_EDIT_PROTOCOL_REQUIRED",
              statusCode: 400,
            },
          );
        }
        // Without a base, the body replaces whatever was saved since the
        // caller read the page.
        if (
          args.baseRevision === undefined &&
          args.baseUpdatedAt === undefined
        ) {
          throw new ActionContractError(
            "Replacing a document body from outside the app requires baseRevision from get-document, or that read's updatedAt as baseUpdatedAt.",
            { errorCode: "BASE_REVISION_REQUIRED", statusCode: 400 },
          );
        }
      }
      const parsedBaseRevision =
        args.baseRevision === undefined
          ? null
          : parseDocumentRevisionToken(args.baseRevision);
      if (args.baseRevision !== undefined && !parsedBaseRevision) {
        throw new ActionContractError(
          "baseRevision is not a valid document revision token.",
          { errorCode: "INVALID_BASE_REVISION", statusCode: 400 },
        );
      }

      const isAgentCaller =
        ctx?.caller === "tool" ||
        ctx?.caller === "mcp" ||
        ctx?.caller === "a2a";

      const favoriteOnly = isFavoriteOnlyUpdate(args);
      let access = favoriteOnly
        ? await resolveDocumentAccessForMutation(id, "id")
        : await assertDocumentMutationAccess(id, "editor", "id");
      let existing = access.resource;
      let ownerEmail = existing.ownerEmail as string;
      // A write that changes nothing never reaches the commit's check.
      if (
        isOutsideBodyWrite &&
        (args.baseRevision !== undefined
          ? args.baseRevision !==
            documentRevisionToken(existing.bodyRevision, existing.content)
          : args.baseUpdatedAt !== existing.updatedAt)
      ) {
        throw staleBaseRevisionError(existing);
      }

      const observeSaveBase = (snapshot: {
        bodyRevision: number;
        content: string;
        title: string;
        updatedAt: string;
      }) => {
        const observedBaseRevision =
          args.authoredBaseRevision ?? args.baseRevision;
        const bodyBaseStale =
          observedBaseRevision !== undefined &&
          observedBaseRevision !==
            documentRevisionToken(snapshot.bodyRevision, snapshot.content);
        const snapshotTime = Date.parse(snapshot.updatedAt);
        const compareTimestampKey = (timestamp: string | undefined) => {
          const parsed = saveObservationTimestampSchema.safeParse(timestamp);
          return parsed.success ? [parsed.data !== snapshot.updatedAt] : [];
        };
        const compareLoadedTimestamp = (timestamp: string | undefined) => {
          const parsed = saveObservationTimestampSchema.safeParse(timestamp);
          const baseTime = parsed.success ? Date.parse(parsed.data) : NaN;
          return Number.isFinite(baseTime) && Number.isFinite(snapshotTime)
            ? [baseTime !== snapshotTime]
            : [];
        };
        const staleComparisons = [
          ...(observedBaseRevision &&
          parseDocumentRevisionToken(observedBaseRevision)
            ? [bodyBaseStale]
            : compareTimestampKey(args.baseUpdatedAt)),
          ...(args.baseTitle !== undefined
            ? [args.baseTitle !== snapshot.title]
            : []),
          ...compareTimestampKey(args.recoveryExpectedUpdatedAt),
          ...compareLoadedTimestamp(args.loadedUpdatedAt),
        ];
        measurement.stale_base =
          staleComparisons.length === 0
            ? "unknown"
            : staleComparisons.some(Boolean)
              ? "true"
              : "false";
        return bodyBaseStale;
      };
      observeSaveBase(existing);

      const db = getDb();
      const requestUserEmail = getRequestUserEmail();
      const requestOrgId = getRequestOrgId() ?? "";
      const actor = requireDocumentRequestActor(ctx);
      if (args.browserSaveAttemptId !== undefined && !requestUserEmail) {
        throw new ActionContractError(
          "Browser save attempts require an authenticated user.",
          { errorCode: "BROWSER_SAVE_ACTOR_REQUIRED", statusCode: 401 },
        );
      }
      if (args.isFavorite !== undefined && !requestUserEmail) {
        throw new ActionContractError("no authenticated user", {
          errorCode: "DOCUMENT_UPDATE_ACTOR_REQUIRED",
          statusCode: 401,
        });
      }
      if (args.icon !== undefined) {
        if (!requestUserEmail)
          throw new ActionContractError("no authenticated user", {
            errorCode: "DOCUMENT_UPDATE_ACTOR_REQUIRED",
            statusCode: 401,
          });
        await verifyPrivateIconAssignment({
          icon: args.icon,
          userEmail: requestUserEmail,
          orgId: (existing.orgId as string | null) ?? null,
        });
      }
      if (args.isFavorite !== undefined) {
        await provisionContentSpaces(db, requestUserEmail as string);
      }
      const currentFavorite = requestUserEmail
        ? (await favoriteDocumentIds(db, requestUserEmail, [id])).has(id)
        : parseDocumentFavorite(existing.isFavorite);
      const browserSavePayload = args.browserSaveAttemptId
        ? browserSavePayloadDigest({
            ...args,
            editorBlockIds: undefined,
            authoredLiveSnapshotBase64: undefined,
          })
        : undefined;
      const authoredMetadataHash = authoredBase
        ? browserSavePayloadDigest({
            title: args.title,
            baseTitle: args.baseTitle,
            description: args.description,
            icon: args.icon,
            isFavorite: args.isFavorite,
            preserveLeadingTitleHeading: args.preserveLeadingTitleHeading,
          })
        : undefined;
      if (args.browserSaveAttemptId && browserSavePayload) {
        const stored = await findBrowserSaveAttempt({
          db,
          documentId: id,
          actorEmail: (requestUserEmail as string).toLowerCase(),
          orgId: requestOrgId,
          attemptId: args.browserSaveAttemptId,
        });
        if (stored) {
          measurement.outcome = "replayed";
          const receipt = readBrowserSaveAttempt(stored, browserSavePayload);
          const currentAccess = await resolveDocumentAccessForMutation(
            id,
            "id",
          );
          const current = currentAccess.resource;
          const currentOwnerEmail = current.ownerEmail as string;
          const currentFavorite = requestUserEmail
            ? (await favoriteDocumentIds(db, requestUserEmail, [id])).has(id)
            : parseDocumentFavorite(current.isFavorite);
          if ("kind" in receipt) {
            return respond(
              {
                preservationRequired: true,
                id,
                document: documentUpdateResponse(
                  current,
                  currentAccess.role,
                  currentFavorite,
                ),
                reason: receipt.reason,
                checkpointId: receipt.checkpointId,
              } satisfies DocumentUpdatePreservationResponse,
              currentOwnerEmail,
            );
          }
          return respond(
            documentUpdateResponse(
              current,
              currentAccess.role,
              currentFavorite,
              receipt.softDeletedDatabaseIds ?? [],
              receipt,
            ),
            currentOwnerEmail,
          );
        }
      }
      if (!favoriteOnly) assertEditableDocument(existing);

      const normalizeAuthoredContent = (value: string) => {
        if (
          args.preserveLeadingTitleHeading ||
          existing.sourceMode === "local-files"
        ) {
          return value;
        }
        const titleToCheck = args.title || existing.title;
        if (!titleToCheck) return value;
        const h1Match = value.match(/^#\s+(.+?)(\r?\n|$)/);
        return h1Match &&
          h1Match[1].trim().toLowerCase() === titleToCheck.trim().toLowerCase()
          ? value.slice(h1Match[0].length).trimStart()
          : value;
      };
      let content =
        args.content === undefined
          ? undefined
          : normalizeAuthoredContent(args.content);
      const editorContent = content;
      const authoredCandidateContent =
        args.authoredCandidateContent === undefined
          ? undefined
          : normalizeAuthoredContent(args.authoredCandidateContent);
      let staleBodySave: "stale_builder_image" | "stale_empty_body" | undefined;
      // An outside write proves freshness with its base. Keeping the stored
      // body for it would answer its dropped text as a save.
      if (
        content !== undefined &&
        !args.preserveLeadingTitleHeading &&
        !isOutsideBodyWrite
      ) {
        if (
          content.includes('componentName="Image"') &&
          existing.content.includes("![")
        ) {
          const [builderBody] = await db
            .select({
              sourceValuesJson:
                schema.contentDatabaseSourceRows.sourceValuesJson,
            })
            .from(schema.contentDatabaseSourceRows)
            .innerJoin(
              schema.contentDatabaseSources,
              eq(
                schema.contentDatabaseSources.id,
                schema.contentDatabaseSourceRows.sourceId,
              ),
            )
            .where(
              and(
                eq(schema.contentDatabaseSourceRows.documentId, id),
                eq(schema.contentDatabaseSources.sourceType, "builder-cms"),
              ),
            )
            .limit(1);
          const sourceValues = JSON.parse(
            builderBody?.sourceValuesJson ?? "{}",
          ) as Record<string, unknown>;
          const sourceContent = sourceValues[BUILDER_CMS_BODY_CONTENT_KEY];
          if (
            typeof sourceContent === "string" &&
            isStaleBuilderImageSourceComponentSave({
              incomingContent: content,
              currentContent: existing.content,
              sourceContent,
            })
          ) {
            staleBodySave = "stale_builder_image";
          }
        }
        if (
          !staleBodySave &&
          shouldRejectStaleEmptyBodySave({
            incomingContent: content,
            currentContent: existing.content,
            loadedUpdatedAt: args.loadedUpdatedAt,
            currentUpdatedAt: existing.updatedAt,
            loadedContentWasEmpty: args.loadedContentWasEmpty,
          })
        ) {
          staleBodySave = "stale_empty_body";
        }
      }
      // These guard a body write, and a switched page's body may not be
      // written here at all: the gate, read under the page lock, decides.
      const staleBodySaveDeferred =
        ctx?.caller === "frontend" && !!existing.liveBodySwitchedAt;
      /** Keeps the stored body; true when the save must answer a conflict. */
      const refuseStaleBodySave = (storedContent: string) => {
        measurement.reason_code = staleBodySave;
        if (staleBodySave === "stale_empty_body")
          measurement.stale_base = "true";
        content = storedContent;
        return !!args.browserSaveAttemptId;
      };
      if (
        staleBodySave &&
        !staleBodySaveDeferred &&
        refuseStaleBodySave(existing.content)
      ) {
        measurement.outcome = "conflict";
        return respond(
          documentConflictResponse(existing, access.role, currentFavorite),
          ownerEmail,
        );
      }

      const titleChanged =
        args.title !== undefined && args.title !== existing.title;
      const titleOrganizationIds =
        titleChanged && requestUserEmail
          ? (await listContentOrganizationMemberships(requestUserEmail)).map(
              (membership) => membership.orgId,
            )
          : [];
      const contentChanged =
        content !== undefined && content !== existing.content;
      const iconChanged =
        args.icon !== undefined && args.icon !== existing.icon;
      const favoriteChanged =
        args.isFavorite !== undefined && args.isFavorite !== currentFavorite;
      const descriptionChanged =
        args.description !== undefined &&
        args.description.trim() !== existing.description;
      const textChanged = titleChanged || contentChanged || descriptionChanged;
      const wroteLocalFile =
        args.localSourceRevision !== undefined &&
        ctx?.caller === "frontend" &&
        !isAgentCall(ctx);
      const assertFolderAllowsTextWrite = async (
        db?: ReturnType<typeof getDb>,
      ) => {
        if (!wroteLocalFile)
          await assertLocalFolderAllowsPageEdit(existing, "edit", db);
      };
      if (textChanged) {
        assertSourceAllowsPageEdit(existing);
        await assertFolderAllowsTextWrite();
      }
      // The page's level keeps its icon out of agents' reach with its text.
      if (textChanged || iconChanged)
        assertAgentsMayEditPageText(existing, ctx);
      const anyChange =
        titleChanged ||
        contentChanged ||
        iconChanged ||
        favoriteChanged ||
        descriptionChanged ||
        args.isFavorite === false;

      let softDeletedDatabaseIds: string[] = [];
      let browserSaveConfirmation: BrowserSaveAttemptConfirmation | undefined;
      let replayedBrowserSaveAttempt = false;
      let bodyIntentOutcome: BrowserDocumentUpdateResponse["bodyIntentOutcome"];
      let discardedEditorGeneration: number | undefined;
      let liveCopyBodySave: LiveCopyBodySave | undefined;
      // Only a save the live copy already holds settles its draft or keeps a
      // receipt. A tab whose updates never reached the live copy has nothing
      // else on the server holding its text.
      let settlesLiveCopyBody = false;
      let preservationRequired:
        | {
            reason: "structure" | "provenance";
            checkpointId: string;
            mutationOwnerEmail?: string;
          }
        | undefined;
      let creativeContext:
        | Awaited<ReturnType<typeof documentMutationCreativeContext>>
        | undefined;

      const useBodyRevisionCas =
        args.content !== undefined && args.baseRevision !== undefined;
      const useDocumentCas =
        args.content !== undefined &&
        args.baseRevision === undefined &&
        args.baseUpdatedAt !== undefined;

      const settlesPreviewDraft =
        ctx?.caller === "frontend" &&
        !!requestUserEmail &&
        !!args.editorSessionId &&
        args.editorEditGeneration !== undefined &&
        (args.title !== undefined || args.content !== undefined);

      const liveCopyAware =
        ctx?.caller === "frontend" && args.liveCopyAware === true;
      let olderPageLive: LiveBody | null = null;
      if (liveCopyAware && content !== undefined) {
        await ensureCollabDocsTable();
      } else if (
        ctx?.caller === "frontend" &&
        args.authoredCandidateContent !== undefined
      ) {
        // Only to note for newer pages that the live copy held this save.
        olderPageLive = await readSnapshotAdoptionState(id).then(
          (state) => state && liveBodyOf(state.state),
          () => null,
        );
      }
      let writeCommitted = false;
      if (anyChange || settlesPreviewDraft || args.browserSaveAttemptId) {
        if (isAgentCaller) {
          creativeContext = await documentMutationCreativeContext({
            documentId: id,
            contextPackId: args.contextPackId,
            contextModeOverride: args.contextModeOverride,
            reuseLabels: args.reuseLabels,
            artifactAccessAsserted: true,
          });
        }
        let documentFieldsApplied = false;
        let contentCasConflict = false;
        let committedContentChanged = false;
        const browserSaveMarkerState: {
          bodyRevision: number | null;
          cleanBrowserSave: boolean;
          provenBaseFallback: {
            revision: string;
            body: string;
            candidateContent: string;
          } | null;
        } = {
          bodyRevision: null,
          cleanBrowserSave: false,
          provenBaseFallback: null,
        };
        let committedContentBefore = existing.content;
        let committedEditorSnapshot: { title: string; content: string } | null =
          null;
        const mutate = async (tx: any) => {
          measurement.outcome = "unchanged";
          measurement.history_effect = "none";
          const mayWriteBody =
            content !== undefined || authoredCandidateContent !== undefined;
          const {
            databaseId: lockedDatabaseId,
            lockedDatabaseIds,
            lockedMembershipIds,
          } = await lockDocumentForSave(
            tx as unknown as ReturnType<typeof getDb>,
            { documentId: id, ownerEmail, body: mayWriteBody },
          );
          access = favoriteOnly
            ? await resolveDocumentAccessForMutation(id, "id")
            : await assertDocumentMutationAccess(id, "editor", "id");
          existing = access.resource;
          ownerEmail = existing.ownerEmail as string;
          if (args.icon !== undefined) {
            await verifyPrivateIconAssignment({
              icon: args.icon,
              userEmail: requestUserEmail as string,
              orgId: (existing.orgId as string | null) ?? null,
            });
          }
          if (args.browserSaveAttemptId && browserSavePayload) {
            const stored = await findBrowserSaveAttempt({
              db: tx as ReturnType<typeof getDb>,
              documentId: id,
              actorEmail: (requestUserEmail as string).toLowerCase(),
              orgId: requestOrgId,
              attemptId: args.browserSaveAttemptId,
            });
            if (stored) {
              measurement.outcome = "replayed";
              const receipt = readBrowserSaveAttempt(
                stored,
                browserSavePayload,
              );
              if ("kind" in receipt) {
                preservationRequired = {
                  reason: receipt.reason,
                  checkpointId: receipt.checkpointId,
                };
              } else {
                browserSaveConfirmation = receipt;
                replayedBrowserSaveAttempt = true;
              }
              return;
            }
          }
          // After the replay check, so a retried save that already landed
          // still gets its receipt. The page lock above makes this see Trash.
          if (!favoriteOnly) assertEditableDocument(existing);
          // Again under the page lock, which a person's switch has to wait for.
          if (textChanged || iconChanged) {
            assertAgentsMayEditPageText(existing, ctx);
          }
          if (settlesPreviewDraft) {
            await lockPreviewDocumentDraftSettlement({
              db: tx,
              ownerEmail: requestUserEmail as string,
              orgId: requestOrgId,
              documentId: id,
              editorSessionId: args.editorSessionId as string,
              now: new Date().toISOString(),
            });
            const discardedGeneration =
              await readDiscardedPreviewDraftGeneration({
                db: tx,
                ownerEmail: requestUserEmail as string,
                orgId: requestOrgId,
                documentId: id,
                editorSessionId: args.editorSessionId as string,
              });
            if (
              discardedGeneration !== null &&
              (args.editorEditGeneration as number) <= discardedGeneration
            ) {
              discardedEditorGeneration = discardedGeneration;
              measurement.outcome = "superseded";
              return;
            }
          }
          const [historyBefore] = await tx
            .select({
              ownerEmail: schema.documents.ownerEmail,
              title: schema.documents.title,
              content: schema.documents.content,
              bodyRevision: schema.documents.bodyRevision,
              description: schema.documents.description,
              icon: schema.documents.icon,
              updatedAt: schema.documents.updatedAt,
            })
            .from(schema.documents)
            .where(eq(schema.documents.id, id))
            .limit(1);
          const bodyBaseStale = observeSaveBase(historyBefore);
          if (
            isScopedWidgetDocumentWriter(ctx, id) &&
            args.content !== undefined &&
            args.baseRevision === undefined &&
            args.baseUpdatedAt === undefined &&
            args.recoveryExpectedUpdatedAt === undefined &&
            !authoredBase
          ) {
            contentCasConflict = true;
            return;
          }
          if (
            args.recoveryExpectedUpdatedAt !== undefined &&
            historyBefore.updatedAt !== args.recoveryExpectedUpdatedAt
          ) {
            measurement.reason_code = "recovery_base_changed";
            contentCasConflict = true;
            return;
          }
          if (ctx?.caller === "frontend" && content !== undefined) {
            const [page] = await tx
              .select(liveBodyWriterPageColumns())
              .from(schema.documents)
              .where(eq(schema.documents.id, id))
              .limit(1);
            const gate = await liveBodyWriterGateForRow(page, {
              transaction: getDbExec(),
            });
            if (gate.writePath === "live_copy") {
              // The editor's updates reach a live copy over collab, so the
              // body part of its save is not written here. Comparing it with
              // the stored body would read every peer's live-copy commit as
              // an unmerged edit and divert this save to History.
              const saveBodies = new Set(
                [
                  args.content,
                  args.authoredCandidateContent,
                  args.editorSnapshotContent,
                ].filter((body): body is string => body !== undefined),
              );
              const matchesLiveCopy = [...saveBodies].every(
                (body) => body === historyBefore.content,
              );
              liveCopyBodySave = {
                status: "live_copy",
                matchesLiveCopy,
                bodyRevision: historyBefore.bodyRevision,
                collabVersion: page.liveCopyVersion as number,
              };
              // A tab's body trails peers' commits it hasn't received, so
              // most saves from two open tabs match no stored body. Old
              // editors read an unsettled save as unsaved and send its text
              // to History when the tab reopens.
              // A receipt acknowledges the submitted body, authored candidate
              // and recovery snapshot. SQL strips title headings they retain.
              settlesLiveCopyBody = true;
              for (const body of saveBodies) {
                if (body === historyBefore.content) continue;
                const hold = authoredBase
                  ? await liveCopyHoldsSave({
                      base: args.authoredBaseContent as string,
                      stored: historyBefore.content,
                      candidate: body,
                    })
                  : undefined;
                if (hold) measurement.reason_code = `live_copy_save_${hold}`;
                if (hold !== "held") {
                  settlesLiveCopyBody = false;
                  break;
                }
              }
              if (settlesLiveCopyBody) {
                bodyIntentOutcome = { status: "applied" };
              }
              content = undefined;
            } else if (
              staleBodySave &&
              staleBodySaveDeferred &&
              refuseStaleBodySave(historyBefore.content)
            ) {
              contentCasConflict = true;
              return;
            }
          }
          const confirmBrowserSave = async (
            snapshot: { title: string; content: string },
            now: string,
          ) => {
            if (liveCopyBodySave && !settlesLiveCopyBody) return;
            if (
              settlesPreviewDraft &&
              args.editorSnapshotTitle !== undefined &&
              args.editorSnapshotContent !== undefined &&
              // A title the editor never edited is not lost when a peer's
              // rename replaced it.
              (snapshot.title === args.editorSnapshotTitle ||
                (args.title === undefined &&
                  args.editorSnapshotTitleBase === args.editorSnapshotTitle)) &&
              (snapshot.content === args.editorSnapshotContent ||
                bodyIntentOutcome?.status === "applied")
            ) {
              await settlePreviewDocumentDraft({
                db: tx,
                ownerEmail: requestUserEmail as string,
                orgId: requestOrgId,
                documentId: id,
                editorSessionId: args.editorSessionId as string,
                editGeneration: args.editorEditGeneration as number,
                now,
              });
            }
            if (args.browserSaveAttemptId && browserSavePayload) {
              const [confirmed] = await tx
                .select({
                  bodyRevision: schema.documents.bodyRevision,
                  content: schema.documents.content,
                  updatedAt: schema.documents.updatedAt,
                })
                .from(schema.documents)
                .where(
                  and(
                    eq(schema.documents.id, id),
                    eq(schema.documents.ownerEmail, ownerEmail),
                  ),
                )
                .limit(1);
              const displaced =
                bodyIntentOutcome?.status === "displaced-preserved";
              const displacedCheckpointId =
                bodyIntentOutcome?.status === "displaced-preserved"
                  ? bodyIntentOutcome.displacedCheckpointId
                  : undefined;
              const confirmation: BrowserSaveAttemptConfirmation = {
                attemptId: args.browserSaveAttemptId,
                result: liveCopyBodySave
                  ? "live_copy"
                  : displaced
                    ? "displaced-preserved"
                    : "applied",
                revision: documentRevisionToken(
                  confirmed.bodyRevision,
                  confirmed.content,
                ),
                updatedAt: confirmed.updatedAt,
                softDeletedDatabaseIds,
                ...(liveCopyBodySave ? { bodySave: liveCopyBodySave } : {}),
                ...(displacedCheckpointId ? { displacedCheckpointId } : {}),
                ...(bodyIntentOutcome?.setAsideCheckpointId
                  ? {
                      setAsideCheckpointId:
                        bodyIntentOutcome.setAsideCheckpointId,
                    }
                  : {}),
              };
              await tx.insert(schema.documentBrowserSaveAttempts).values({
                id: randomUUID(),
                ownerEmail,
                orgId: requestOrgId,
                documentId: id,
                actorEmail: (requestUserEmail as string).toLowerCase(),
                attemptId: args.browserSaveAttemptId,
                payloadDigest: browserSavePayload,
                resultJson: JSON.stringify(confirmation),
              });
              browserSaveConfirmation = confirmation;
            }
          };
          const preserveUnmergedContent = async (
            candidateContent: string,
            reason: "structure" | "provenance",
          ) => {
            await assertFolderAllowsTextWrite(tx);
            const checkpointId = await preserveDocumentBodyIntent({
              db: tx as ReturnType<typeof getDb>,
              ownerEmail,
              documentId: id,
              title: args.title ?? historyBefore.title,
              candidateContent,
              actorEmail: requestUserEmail ?? null,
              origin: "frontend",
              operation: "update-document-preservation",
              now: nextDocumentUpdatedAt(historyBefore.updatedAt),
            });
            preservationRequired = {
              reason,
              checkpointId,
              mutationOwnerEmail: ownerEmail,
            };
            measurement.outcome = "preserved_to_history";
            measurement.history_effect = "preservation";
            measurement.reason_code = reason;
            if (args.browserSaveAttemptId && browserSavePayload) {
              await tx.insert(schema.documentBrowserSaveAttempts).values({
                id: randomUUID(),
                ownerEmail,
                orgId: requestOrgId,
                documentId: id,
                actorEmail: (requestUserEmail as string).toLowerCase(),
                attemptId: args.browserSaveAttemptId,
                payloadDigest: browserSavePayload,
                resultJson: JSON.stringify({
                  kind: "preservation-required",
                  attemptId: args.browserSaveAttemptId,
                  result: "applied",
                  revision: documentRevisionToken(
                    historyBefore.bodyRevision,
                    historyBefore.content,
                  ),
                  updatedAt: historyBefore.updatedAt,
                  reason,
                  checkpointId,
                }),
              });
            }
          };
          if (
            authoredBase &&
            authoredCandidateContent !== undefined &&
            !liveCopyBodySave
          ) {
            const prior = await findDocumentBodyIntent({
              db: tx as ReturnType<typeof getDb>,
              ownerEmail,
              documentId: id,
              writerId: `browser:${(requestUserEmail as string).toLowerCase()}:${args.editorSessionId}`,
              operationId: `${args.editorSessionId}:${args.editorEditGeneration}`,
            });
            if (prior) {
              // The base alone can differ on a resend: the editor rebases an
              // unsent save onto its own confirmed saves, while the page's
              // draft journal replays it from the base it first recorded. The
              // same authored body is the same delivery.
              if (
                prior.candidateHash !==
                  documentContentHash(authoredCandidateContent) ||
                prior.metadataHash !== authoredMetadataHash
              ) {
                throw new ActionContractError(
                  "An editor generation cannot be reused with a different authored body.",
                  { errorCode: "EDITOR_BODY_INTENT_REUSED", statusCode: 409 },
                );
              }
              bodyIntentOutcome = prior.displacedCheckpointId
                ? {
                    status: "displaced-preserved",
                    displacedCheckpointId: prior.displacedCheckpointId,
                  }
                : { status: "applied" };
              measurement.outcome = "replayed";
              await confirmBrowserSave(historyBefore, historyBefore.updatedAt);
              return;
            }
          }
          if (
            ctx?.caller === "frontend" &&
            !authoredBase &&
            content !== undefined &&
            content !== historyBefore.content
          ) {
            await preserveUnmergedContent(content, "provenance");
            return;
          }
          const currentDocRevisionToken = documentRevisionToken(
            historyBefore.bodyRevision,
            historyBefore.content,
          );
          let collabAdoptionState: Awaited<
            ReturnType<typeof readSnapshotAdoptionState>
          > = null;
          if (
            liveCopyAware &&
            !liveCopyBodySave &&
            content !== undefined &&
            content !== historyBefore.content
          ) {
            try {
              collabAdoptionState = await readSnapshotAdoptionState(id, {
                skipEnsureTable: true,
              });
            } catch (error) {
              if (error instanceof CollabStateMalformedError) {
                console.warn(
                  "update-document: malformed collab adoption state; saving on the editor's own base",
                );
              } else {
                throw error;
              }
            }
          }
          let effectiveAuthoredBase = authoredBase;
          let effectiveAuthoredBaseContent = args.authoredBaseContent;
          const claimedBaseRevisionToken =
            args.authoredBaseRevision ??
            args.baseRevision ??
            currentDocRevisionToken;
          const reviewed = liveCopyAware && args.authoredBaseReviewed === true;
          const observed =
            reviewed || (liveCopyAware && args.authoredBaseObserved === true);
          let usedMarkerFallback = false;
          // The page shows a write whose arrival there was in doubt.
          let showsDisputedWrite = false;
          const versions = schema.documentVersions;
          const dbTx = tx as ReturnType<typeof getDb>;
          const pageVersions = and(
            eq(versions.ownerEmail, ownerEmail),
            eq(versions.documentId, id),
          );
          // Filter before limiting. An old page can have thousands of
          // unnumbered recovery checkpoints between two body writes.
          const hasOutsideWrite = async (after: number, through: number) => {
            const [outside] = await dbTx
              .select({ id: versions.id })
              .from(versions)
              .where(
                and(
                  pageVersions,
                  gt(versions.bodyRevision, after),
                  lte(versions.bodyRevision, through),
                  eq(versions.checkpointKind, "after"),
                  sql`(${versions.groupKind} = 'human_session' and ${versions.actorKind} = 'human' and ${versions.origin} = 'frontend') is not true`,
                ),
              )
              .limit(1);
            return !!outside;
          };
          // The marker names a revision only once the live copy held that body.
          // When it names the saved one, what the live copy lacks was changed
          // there on purpose, whichever older body this editor names.
          let livePage: { content: string; setAside: boolean } | null = null;
          let liveText: string | null = null;
          if (
            collabAdoptionState &&
            authoredBase &&
            authoredCandidateContent !== undefined
          ) {
            const live = liveBodyOf(collabAdoptionState.state);
            const typed = args.authoredCandidateContent as string;
            if (live?.kind === "body") {
              const proof = args.authoredLiveSnapshotBase64;
              const held = () =>
                proof !== undefined &&
                proof.length <= MAX_LIVE_SNAPSHOT &&
                liveCopyHeld(
                  collabAdoptionState.state,
                  Buffer.from(proof, "base64"),
                  typed,
                );
              const parity = compareLiveBody(live, typed);
              const same = parity === "match" || parity === "equivalent";
              // An empty live copy can be one that never got the page, so it
              // counts only once it had a body and the editor proves it empty.
              if (!live.markdown.replace(/<empty-block\s*\/>/g, "").trim()) {
                if (collabAdoptionState.adoptedRevision && held())
                  liveText = same
                    ? authoredCandidateContent
                    : normalizeAuthoredContent(live.markdown);
              } else if (same) liveText = authoredCandidateContent;
              else if (held())
                liveText = normalizeAuthoredContent(live.markdown);
            }
            // A live copy without a marker hasn't taken a saved page in yet, so
            // it still builds on the one this editor opened.
            const tookIn = collabAdoptionState.adoptedRevision
              ? {
                  revision: collabAdoptionState.adoptedRevision,
                  body: collabAdoptionState.adoptedBody,
                }
              : collabAdoptionState.everRefusedRevisions.includes(
                    claimedBaseRevisionToken,
                  )
                ? null
                : {
                    revision: claimedBaseRevisionToken,
                    body: args.authoredBaseContent ?? null,
                  };
            if (
              !reviewed &&
              liveText !== null &&
              tookIn &&
              tookIn.body !== null
            )
              livePage = await livePageWithUnseenWrites({
                db: dbTx,
                ownerEmail,
                documentId: id,
                live: liveText,
                marker: {
                  revision: tookIn.revision,
                  body: tookIn.body,
                  named: !collabAdoptionState.adoptedRevision,
                },
                current: historyBefore,
              });
            // The live copy can hold something another person pasted that can't
            // be saved. That is theirs to fix, so it only holds up their saves.
            if (
              livePage !== null &&
              newlySharedCommentAnchorIds(
                historyBefore.content,
                livePage.content,
              ).length > 0
            )
              livePage = null;
          }
          // An open page can have taken the saved body in place of this typing
          // while no save of it got through. The live copy held it, so nobody
          // took it out on purpose, and its writer is told where it went.
          if (
            livePage !== null &&
            authoredCandidateContent !== undefined &&
            args.authoredBaseContent !== undefined &&
            (await wentToHistory({
              db: dbTx,
              ownerEmail,
              documentId: id,
              was: args.authoredBaseContent,
              typed: authoredCandidateContent,
              page: livePage.content,
            }))
          ) {
            await preserveUnmergedContent(
              authoredCandidateContent,
              "provenance",
            );
            return;
          }
          const editsSavedBody =
            livePage === null &&
            !!authoredBase &&
            authoredCandidateContent !== undefined &&
            authoredBase.revision < historyBefore.bodyRevision &&
            collabAdoptionState?.adoptedRevision === currentDocRevisionToken &&
            liveCopyShows(collabAdoptionState.state, authoredCandidateContent);
          if (editsSavedBody) {
            effectiveAuthoredBase = {
              revision: historyBefore.bodyRevision,
              contentHash: documentContentHash(historyBefore.content),
            };
            effectiveAuthoredBaseContent = historyBefore.content;
          } else if (
            livePage === null &&
            !observed &&
            collabAdoptionState &&
            authoredBase &&
            authoredCandidateContent !== undefined &&
            args.authoredBaseContent !== undefined
          ) {
            const state = collabAdoptionState;
            const claimed = authoredBase.revision;
            const marker =
              state.adoptedRevision &&
              parseDocumentRevisionToken(state.adoptedRevision);
            const refused = state.refusedRevisions.includes(
              claimedBaseRevisionToken,
            );
            if (
              marker &&
              state.adoptedBody !== null &&
              marker.revision < claimed
            ) {
              if (
                refused ||
                ((await hasOutsideWrite(marker.revision, claimed)) &&
                  !bodyHoldsChanges(
                    state.adoptedBody,
                    authoredCandidateContent,
                    args.authoredBaseContent,
                  ))
              ) {
                effectiveAuthoredBase = marker;
                effectiveAuthoredBaseContent = state.adoptedBody;
                usedMarkerFallback = true;
              }
            } else if (refused) {
              await preserveUnmergedContent(
                authoredCandidateContent,
                "provenance",
              );
              return;
            } else if (
              claimed > 0 &&
              (state.everRefusedRevisions.includes(claimedBaseRevisionToken) ||
                (state.adoptedRevision === claimedBaseRevisionToken &&
                  state.adoptedViaSnapshotAtMs !== null)) &&
              (await hasOutsideWrite(claimed - 1, claimed))
            ) {
              const priorRows = await dbTx
                .select({ content: versions.content })
                .from(versions)
                .where(
                  and(
                    pageVersions,
                    eq(versions.bodyRevision, claimed - 1),
                    inArray(versions.checkpointKind, ["before", "after"]),
                  ),
                )
                .orderBy(asc(versions.createdAt), asc(versions.id))
                .limit(1);
              const prior = priorRows.length > 0 ? priorRows[0] : undefined;
              if (
                prior &&
                prior.content !== args.authoredBaseContent &&
                prior.content !== authoredCandidateContent &&
                !bodyHoldsChanges(
                  prior.content,
                  authoredCandidateContent,
                  args.authoredBaseContent,
                ) &&
                !(showsDisputedWrite = showsAddedText(
                  authoredCandidateContent,
                  prior.content,
                  args.authoredBaseContent,
                  "all",
                )) &&
                liveHoldsOutsideWrite(
                  state.state,
                  prior.content,
                  args.authoredBaseContent,
                  authoredCandidateContent,
                )
              ) {
                effectiveAuthoredBase = {
                  revision: claimed - 1,
                  contentHash: documentContentHash(prior.content),
                };
                effectiveAuthoredBaseContent = prior.content;
                usedMarkerFallback = true;
              }
            }
          }
          if (
            ctx?.caller === "frontend" &&
            !liveCopyBodySave &&
            effectiveAuthoredBase &&
            effectiveAuthoredBaseContent !== undefined &&
            authoredCandidateContent !== undefined &&
            collabAdoptionState !== null &&
            collabAdoptionState.adoptedRevision === null &&
            !collabAdoptionState.refusedRevisions.includes(
              claimedBaseRevisionToken,
            ) &&
            effectiveAuthoredBase.revision < historyBefore.bodyRevision
          ) {
            const verified = await dbTx
              .select({ id: versions.id })
              .from(versions)
              .where(
                and(
                  pageVersions,
                  eq(versions.bodyRevision, effectiveAuthoredBase.revision),
                  eq(versions.content, effectiveAuthoredBaseContent),
                  inArray(versions.checkpointKind, ["before", "after"]),
                ),
              )
              .limit(1);
            if (verified.length > 0) {
              browserSaveMarkerState.provenBaseFallback = {
                revision: documentRevisionToken(
                  effectiveAuthoredBase.revision,
                  effectiveAuthoredBaseContent,
                ),
                body: effectiveAuthoredBaseContent,
                candidateContent: authoredCandidateContent,
              };
            }
          }
          let intentMerge:
            | Extract<
                ReturnType<typeof mergeDocumentBodyIntents>,
                { status: "resolved" }
              >
            | undefined;
          if (livePage !== null) {
            // The saved page can write the same body another way.
            content =
              canonicalizeNfm(livePage.content) ===
              canonicalizeNfm(historyBefore.content)
                ? historyBefore.content
                : livePage.content;
            intentMerge = {
              status: "resolved",
              content: livePage.content,
              changedBlockIndexes: changedBlocksBetween(
                historyBefore.content,
                livePage.content,
              ),
              displaced: false,
            };
          } else if (
            effectiveAuthoredBase &&
            effectiveAuthoredBaseContent !== undefined &&
            authoredCandidateContent !== undefined &&
            !liveCopyBodySave
          ) {
            const priorIntents = await readDocumentBodyIntents({
              db: tx as ReturnType<typeof getDb>,
              ownerEmail,
              documentId: id,
              afterRevision: effectiveAuthoredBase.revision,
              throughRevision: historyBefore.bodyRevision,
            });
            const protectConcurrent =
              observed ||
              usedMarkerFallback ||
              (collabAdoptionState?.adoptedRevision ===
                claimedBaseRevisionToken &&
                effectiveAuthoredBase.revision < historyBefore.bodyRevision &&
                (await hasOutsideWrite(
                  effectiveAuthoredBase.revision,
                  historyBefore.bodyRevision,
                )));
            const writerId = `browser:${(requestUserEmail as string).toLowerCase()}:${args.editorSessionId}`;
            const mergeBase =
              (protectConcurrent || showsDisputedWrite) &&
              priorIntents.length > 0
                ? await queuedEditBase({
                    db: dbTx,
                    ownerEmail,
                    documentId: id,
                    writerId,
                    generation: args.editorEditGeneration,
                    base: effectiveAuthoredBaseContent,
                    baseRevision: effectiveAuthoredBase.revision,
                    candidate: authoredCandidateContent,
                    current: historyBefore.content,
                    revision: historyBefore.bodyRevision,
                    priorIntents,
                  })
                : effectiveAuthoredBaseContent;
            const resolved = mergeDocumentBodyIntents({
              protectConcurrent,
              authoredBaseContent: mergeBase,
              authoredCandidateContent,
              currentContent: historyBefore.content,
              currentRevision: historyBefore.bodyRevision,
              incoming: {
                writerId,
                operationId: `${args.editorSessionId}:${args.editorEditGeneration}`,
                generation: args.editorEditGeneration,
                authoredBaseRevision: effectiveAuthoredBase.revision,
              },
              priorIntents,
            });
            if (resolved.status === "preservation-required") {
              const bodies = {
                baseContent: mergeBase,
                candidateContent: authoredCandidateContent,
                currentContent: historyBefore.content,
              };
              // A paragraph typed in here while another writer deleted it. The
              // live copy still shows it to everyone, so setting it aside
              // would leave this page unable to save anything after it.
              const blockMerged =
                protectConcurrent &&
                (mergeMarkerFallbackBlocks(bodies) ??
                  (collabAdoptionState &&
                  liveCopyShows(
                    collabAdoptionState.state,
                    authoredCandidateContent,
                  )
                    ? mergeKeepingEditedBlocks(bodies)
                    : null));
              if (!blockMerged) {
                await preserveUnmergedContent(
                  authoredCandidateContent,
                  resolved.reason,
                );
                return;
              }
              intentMerge = {
                status: "resolved",
                ...blockMerged,
                displaced: false,
              };
            } else {
              intentMerge = resolved;
            }
            content = intentMerge.content;
          }
          const lockedTitleChanged =
            titleChanged && args.title !== historyBefore.title;
          const lockedContentChanged =
            content !== undefined && content !== historyBefore.content;
          const lockedDescriptionChanged =
            args.description !== undefined &&
            args.description.trim() !== historyBefore.description;
          const lockedIconChanged =
            args.icon !== undefined && args.icon !== historyBefore.icon;
          const lockedDocumentFieldsChanged =
            lockedTitleChanged ||
            lockedContentChanged ||
            lockedDescriptionChanged ||
            lockedIconChanged;
          if (
            lockedTitleChanged ||
            lockedContentChanged ||
            lockedDescriptionChanged
          ) {
            await assertFolderAllowsTextWrite(tx);
          }
          if (
            lockedContentChanged &&
            args.baseRevision &&
            !intentMerge &&
            args.baseRevision !==
              documentRevisionToken(
                historyBefore.bodyRevision,
                historyBefore.content,
              )
          ) {
            measurement.reason_code = "body_base_changed";
            contentCasConflict = true;
            return;
          }
          if (
            lockedTitleChanged &&
            args.baseTitle !== undefined &&
            historyBefore.title !== args.baseTitle
          ) {
            measurement.reason_code = "title_base_changed";
            contentCasConflict = true;
            return;
          }
          const updatedAt =
            lockedTitleChanged || lockedDescriptionChanged
              ? await nextDocumentMetadataUpdatedAt({
                  db: tx as unknown as ReturnType<typeof getDb>,
                  documentId: id,
                  ownerEmail,
                  currentUpdatedAt: historyBefore.updatedAt,
                  lockedDatabaseId,
                })
              : nextDocumentUpdatedAt(historyBefore.updatedAt);
          const updates: Record<string, unknown> = { updatedAt };
          if (lockedTitleChanged) updates.title = args.title;
          if (lockedDescriptionChanged)
            updates.description = args.description?.trim();
          if (lockedContentChanged) {
            assertNoNewlySharedVideoIds(
              historyBefore.content,
              content as string,
            );
            assertInteractiveHtmlBlocks(
              ctx,
              historyBefore.content,
              content as string,
            );
            // Only a browser save takes a switched page's body to its live
            // copy; it reached here because the gate above chose legacy.
            const legacy = await lockLegacyBodyWrites(tx, [id], {
              operation: "update-document",
              routed: ctx?.caller === "frontend",
              instead: "Write the body with edit-document.",
              content: content as string,
            });
            updates.content = content;
            updates.bodyRevision = legacy.bodyRevision(content as string);
          }
          if (lockedIconChanged)
            updates.icon =
              args.icon === null
                ? null
                : serializeIconValue(parseIconValue(args.icon));
          if (lockedDocumentFieldsChanged) {
            Object.assign(updates, documentEditAttribution(actor));
          }
          const primaryBlocksFields = lockedContentChanged
            ? await lockPrimaryBlocksFields(
                tx as unknown as ReturnType<typeof getDb>,
                id,
                { heldMembershipIds: lockedMembershipIds },
              )
            : [];
          const applied = await commitCanonicalDocumentBodyMutation({
            write: async () => {
              if (
                intentMerge ||
                (useBodyRevisionCas && lockedContentChanged) ||
                // Peers' live-copy commits move updatedAt, so on a live-copy
                // save the snapshot guards only the fields it still writes.
                (useDocumentCas &&
                  (!liveCopyBodySave || lockedDocumentFieldsChanged))
              ) {
                const rows = await tx
                  .update(schema.documents)
                  .set(updates)
                  .where(
                    and(
                      eq(schema.documents.id, id),
                      ...(intentMerge || parsedBaseRevision
                        ? [
                            eq(
                              schema.documents.bodyRevision,
                              intentMerge
                                ? historyBefore.bodyRevision
                                : parsedBaseRevision!.revision,
                            ),
                          ]
                        : [
                            eq(
                              schema.documents.updatedAt,
                              args.baseUpdatedAt as string,
                            ),
                          ]),
                    ),
                  )
                  .returning({ id: schema.documents.id });
                return rows.length > 0;
              }
              if (lockedDocumentFieldsChanged) {
                await tx
                  .update(schema.documents)
                  .set(updates)
                  .where(eq(schema.documents.id, id));
              }
              return true;
            },
            afterWrite: async () => {
              if (lockedContentChanged && content !== undefined) {
                const editorIds =
                  args.editorBlockIds &&
                  trustsEditorBlockIds &&
                  editorContent !== undefined
                    ? editorBlockIdsForSavedText({
                        editorMarkdown: editorContent,
                        savedMarkdown: content,
                        ids: args.editorBlockIds,
                      })
                    : undefined;
                for (const field of primaryBlocksFields) {
                  await persistBlocksFieldIdentity({
                    db: tx as unknown as ReturnType<typeof getDb>,
                    ownerEmail: field.ownerEmail,
                    documentId: id,
                    propertyId: field.propertyId,
                    previousMarkdown: historyBefore.content,
                    markdown: content,
                    ...(editorIds ? { editorIds } : {}),
                    now: updatedAt,
                  });
                }
              }
            },
          });
          if (!applied) {
            measurement.reason_code =
              intentMerge || parsedBaseRevision
                ? "body_revision_cas_conflict"
                : "timestamp_cas_conflict";
            contentCasConflict = true;
            return;
          }
          if (lockedDescriptionChanged && lockedDatabaseId !== null) {
            await tx
              .update(schema.contentDatabases)
              .set({ updatedAt })
              .where(
                and(
                  eq(schema.contentDatabases.documentId, id),
                  eq(schema.contentDatabases.id, lockedDatabaseId),
                ),
              );
          }
          documentFieldsApplied = lockedDocumentFieldsChanged;
          if (lockedIconChanged) {
            await syncPrivateIconReference(
              tx as unknown as ReturnType<typeof getDb>,
              {
                elementType: "document",
                elementId: id,
                documentId: id,
                icon: updates.icon ?? null,
                ownerEmail,
                orgId: (existing.orgId as string | null) ?? null,
              },
            );
          }
          if (lockedContentChanged && content !== undefined) {
            await syncPrivateBodyReferences(
              tx as unknown as ReturnType<typeof getDb>,
              {
                documentId: id,
                before: historyBefore.content,
                after: content,
                userEmail: actor,
                ownerEmail,
                orgId: (existing.orgId as string | null) ?? null,
              },
            );
          }
          committedContentChanged = lockedContentChanged;
          if (lockedContentChanged) {
            browserSaveMarkerState.bodyRevision =
              historyBefore.bodyRevision + 1;
            browserSaveMarkerState.cleanBrowserSave =
              liveCopyAware &&
              !liveCopyBodySave &&
              authoredCandidateContent !== undefined &&
              content === authoredCandidateContent &&
              bodyIntentOutcome?.status !== "displaced-preserved";
          }
          measurement.outcome = liveCopyBodySave
            ? "live_copy_body"
            : lockedDocumentFieldsChanged
              ? intentMerge && bodyBaseStale && lockedContentChanged
                ? "merged"
                : "written"
              : "unchanged";
          committedContentBefore = historyBefore.content;

          if (lockedTitleChanged && args.title !== undefined) {
            await propagateDocumentTitle({
              db: tx as unknown as ReturnType<typeof getDb>,
              documentId: id,
              title: args.title,
              updatedAt,
              organizationIds: titleOrganizationIds,
              databaseId: lockedDatabaseId,
            });
          }
          if (lockedTitleChanged || lockedContentChanged) {
            const [after] = await tx
              .select({
                title: schema.documents.title,
                content: schema.documents.content,
              })
              .from(schema.documents)
              .where(
                and(
                  eq(schema.documents.id, id),
                  eq(schema.documents.ownerEmail, historyBefore.ownerEmail),
                ),
              )
              .limit(1);
            committedEditorSnapshot = after;
            await recordDocumentHistoryTransition({
              db: tx as unknown as ReturnType<typeof getDb>,
              ownerEmail,
              documentId: id,
              before: historyBefore,
              after,
              beforeBodyRevision: historyBefore.bodyRevision,
              afterBodyRevision:
                historyBefore.bodyRevision + (lockedContentChanged ? 1 : 0),
              cause: {
                ctx,
                historySessionId: args.historySessionId,
                operation: "update-document",
              },
              now: updatedAt,
            });
            measurement.history_effect = "transition";
          }
          if (intentMerge && effectiveAuthoredBase) {
            const intent = {
              writerId: `browser:${(requestUserEmail as string).toLowerCase()}:${args.editorSessionId}`,
              operationId: `${args.editorSessionId}:${args.editorEditGeneration}`,
              generation: args.editorEditGeneration,
              authoredBaseRevision: effectiveAuthoredBase.revision,
            };
            const displacedCheckpointId = intentMerge.displaced
              ? await preserveDocumentBodyIntent({
                  db: tx as ReturnType<typeof getDb>,
                  ownerEmail,
                  documentId: id,
                  title: historyBefore.title,
                  candidateContent: authoredCandidateContent as string,
                  actorEmail: requestUserEmail ?? null,
                  origin: "frontend",
                  operation: "update-document-displaced",
                  now: updatedAt,
                })
              : undefined;
            // The page keeps what the editor shows. What that left out is
            // someone else's, in the body this save replaces.
            const setAsideCheckpointId = livePage?.setAside
              ? await preserveDocumentBodyIntent({
                  db: tx as ReturnType<typeof getDb>,
                  ownerEmail,
                  documentId: id,
                  title: historyBefore.title,
                  candidateContent: historyBefore.content,
                  actorEmail: null,
                  origin: "agent",
                  operation: SET_ASIDE_OPERATION,
                  now: updatedAt,
                })
              : undefined;
            if (displacedCheckpointId ?? setAsideCheckpointId) {
              measurement.outcome = "merged_with_displaced_text";
              measurement.history_effect =
                measurement.history_effect === "transition"
                  ? "transition_and_preservation"
                  : "preservation";
            }
            await recordDocumentBodyIntent({
              db: tx as ReturnType<typeof getDb>,
              ownerEmail,
              orgId: requestOrgId,
              documentId: id,
              intent,
              candidateHash: documentContentHash(
                authoredCandidateContent as string,
              ),
              metadataHash: authoredMetadataHash,
              committedRevision:
                historyBefore.bodyRevision + (lockedContentChanged ? 1 : 0),
              changedBlockIndexes: intentMerge.changedBlockIndexes,
              canonicalChanged: lockedContentChanged,
              // Later saves skip this one when they start from the live copy,
              // so it counts only when the live copy accounts for all of it.
              liveSynced:
                livePage !== null ||
                (liveText !== null && liveText === content) ||
                (olderPageLive?.kind === "body" &&
                  olderPageLive.markdown === content),
              displacedCheckpointId,
              now: updatedAt,
            });
            bodyIntentOutcome = intentMerge.displaced
              ? { status: "displaced-preserved", displacedCheckpointId }
              : {
                  status: "applied",
                  ...(setAsideCheckpointId ? { setAsideCheckpointId } : {}),
                };
          }
          if (lockedContentChanged && content !== undefined) {
            softDeletedDatabaseIds =
              await reconcileInlineDatabasesForDocumentWithDb({
                db: tx as ReturnType<typeof getDb>,
                documentId: id,
                content,
                ownerEmail,
                now: updatedAt,
                lockedDatabaseIds,
              });
          }
          if (
            (settlesPreviewDraft || args.browserSaveAttemptId) &&
            committedEditorSnapshot === null
          ) {
            const [snapshot] = await tx
              .select({
                title: schema.documents.title,
                content: schema.documents.content,
              })
              .from(schema.documents)
              .where(
                and(
                  eq(schema.documents.id, id),
                  eq(schema.documents.ownerEmail, historyBefore.ownerEmail),
                ),
              )
              .limit(1);
            committedEditorSnapshot = snapshot ?? null;
          }
          if (committedEditorSnapshot)
            await confirmBrowserSave(committedEditorSnapshot, updatedAt);
        };
        if (
          (favoriteChanged || args.isFavorite === false) &&
          !settlesPreviewDraft
        ) {
          const favoriteMutation = await setFavoriteAndOrder({
            db,
            userEmail: requestUserEmail as string,
            documentId: id,
            favorite: args.isFavorite as boolean,
            now: nextDocumentUpdatedAt(existing.updatedAt),
          });
          writeCommitted = favoriteMutation.result.changed;
          measurement.outcome = writeCommitted ? "written" : "unchanged";
        } else {
          try {
            await db.transaction(mutate);
            writeCommitted = documentFieldsApplied;
          } catch (error) {
            if (!args.browserSaveAttemptId || !browserSavePayload) throw error;
            const stored = await findBrowserSaveAttempt({
              db,
              documentId: id,
              actorEmail: (requestUserEmail as string).toLowerCase(),
              orgId: requestOrgId,
              attemptId: args.browserSaveAttemptId,
            });
            if (!stored) throw error;
            const receipt = readBrowserSaveAttempt(stored, browserSavePayload);
            measurement.outcome = "replayed";
            measurement.history_effect = "none";
            measurement.stale_base = "unknown";
            delete measurement.reason_code;
            if ("kind" in receipt) {
              preservationRequired = {
                reason: receipt.reason,
                checkpointId: receipt.checkpointId,
              };
            } else {
              browserSaveConfirmation = receipt;
              replayedBrowserSaveAttempt = true;
            }
          }
        }

        if (contentCasConflict && measurement.outcome !== "replayed")
          measurement.outcome = "conflict";
        measurement.settled = true;

        if (
          discardedEditorGeneration !== undefined ||
          replayedBrowserSaveAttempt ||
          preservationRequired ||
          contentCasConflict
        ) {
          const currentAccess = await resolveDocumentAccessForMutation(
            id,
            "id",
          );
          const current = currentAccess.resource;
          const currentOwnerEmail = current.ownerEmail as string;
          const currentFavorite = requestUserEmail
            ? (await favoriteDocumentIds(db, requestUserEmail, [id])).has(id)
            : parseDocumentFavorite(current.isFavorite);
          if (discardedEditorGeneration !== undefined) {
            return respond(
              {
                superseded: true,
                id,
                document: documentUpdateResponse(
                  current,
                  currentAccess.role,
                  currentFavorite,
                ),
                editorSessionId: args.editorSessionId as string,
                editGeneration: args.editorEditGeneration as number,
                discardedGeneration: discardedEditorGeneration,
              } satisfies DocumentUpdateSupersededResponse,
              currentOwnerEmail,
            );
          }

          if (replayedBrowserSaveAttempt && browserSaveConfirmation) {
            return respond(
              documentUpdateResponse(
                current,
                currentAccess.role,
                currentFavorite,
                browserSaveConfirmation.softDeletedDatabaseIds ?? [],
                browserSaveConfirmation,
              ),
              currentOwnerEmail,
            );
          }

          if (preservationRequired) {
            if (browserSaveMarkerState.provenBaseFallback) {
              const fallback = browserSaveMarkerState.provenBaseFallback;
              await markSnapshotAdoptedIfHeld(
                id,
                fallback.revision,
                fallback.body,
                {
                  requireNoExistingMarker: true,
                  holdsBody: (committedDoc) => {
                    const copy = new Y.Doc();
                    try {
                      Y.applyUpdate(copy, Y.encodeStateAsUpdate(committedDoc));
                      const live = materializeLiveBody(copy);
                      const parity = compareLiveBody(
                        live,
                        fallback.candidateContent,
                      );
                      return parity === "match" || parity === "equivalent";
                    } finally {
                      copy.destroy();
                    }
                  },
                },
              ).catch(() => {
                console.warn(
                  "update-document: failed to stamp proven base adoption marker",
                );
              });
            }
            return respond(
              {
                preservationRequired: true,
                id,
                document: documentUpdateResponse(
                  current,
                  currentAccess.role,
                  currentFavorite,
                ),
                reason: preservationRequired.reason,
                checkpointId: preservationRequired.checkpointId,
              } satisfies DocumentUpdatePreservationResponse,
              preservationRequired.mutationOwnerEmail ?? currentOwnerEmail,
            );
          }

          if (contentCasConflict) {
            if (isExternalCaller) {
              throw new ActionContractError(
                "Document update conflicted; no changes were saved. Read get-document and retry against its current metadata.",
                { errorCode: "DOCUMENT_UPDATE_CONFLICT", statusCode: 409 },
              );
            }
            if (isOutsideBodyWrite) throw staleBaseRevisionError(current);
            return respond(
              documentConflictResponse(
                current,
                currentAccess.role,
                currentFavorite,
              ),
              currentOwnerEmail,
            );
          }
        }

        if (
          browserSaveMarkerState.cleanBrowserSave &&
          browserSaveMarkerState.bodyRevision !== null &&
          content !== undefined
        ) {
          const savedRevision = documentRevisionToken(
            browserSaveMarkerState.bodyRevision,
            content,
          );
          const savedBodyText = content;
          const savedRevisionNum = browserSaveMarkerState.bodyRevision;
          await markSnapshotAdoptedIfHeld(id, savedRevision, savedBodyText, {
            isCurrent: async () => {
              const currentDoc = await resolveDocumentAccessForMutation(
                id,
                "id",
              );
              return (
                !currentDoc.resource.trashedAt &&
                documentRevisionToken(
                  currentDoc.resource.bodyRevision,
                  currentDoc.resource.content ?? "",
                ) === savedRevision
              );
            },
            isNewerRevision: (_candidate, existingRev) => {
              const parsed = parseDocumentRevisionToken(existingRev);
              return parsed !== null && savedRevisionNum > parsed.revision;
            },
            holdsBody: (committedDoc) => {
              const copy = new Y.Doc();
              try {
                Y.applyUpdate(copy, Y.encodeStateAsUpdate(committedDoc));
                const live = materializeLiveBody(copy);
                const parity = compareLiveBody(live, savedBodyText);
                return parity === "match" || parity === "equivalent";
              } finally {
                copy.destroy();
              }
            },
          }).catch(() => {
            console.warn(
              "update-document: failed to stamp collab adoption marker",
            );
          });
        } else if (browserSaveMarkerState.provenBaseFallback) {
          const fallback = browserSaveMarkerState.provenBaseFallback;
          await markSnapshotAdoptedIfHeld(
            id,
            fallback.revision,
            fallback.body,
            {
              requireNoExistingMarker: true,
              holdsBody: (committedDoc) => {
                const copy = new Y.Doc();
                try {
                  Y.applyUpdate(copy, Y.encodeStateAsUpdate(committedDoc));
                  const live = materializeLiveBody(copy);
                  const parity = compareLiveBody(
                    live,
                    fallback.candidateContent,
                  );
                  return parity === "match" || parity === "equivalent";
                } finally {
                  copy.destroy();
                }
              },
            },
          ).catch(() => {
            console.warn(
              "update-document: failed to stamp proven base adoption marker",
            );
          });
        }

        if (isAgentCaller && committedContentChanged) {
          try {
            agentTouchDocument(id, {
              edit: {
                descriptor: {
                  kind: "text",
                  quote: firstChangedQuote(
                    committedContentBefore,
                    content ?? "",
                  ),
                },
                label: (args.title ?? existing.title) || undefined,
              },
            });
          } catch {
            console.error("update-document: agent presence publish failed");
          }
        }
      }

      measurement.settled = true;
      let resolvingDocumentAccess = false;
      try {
        if (isAgentCaller && creativeContext) {
          await recordGenerationCreativeContext({
            appId: "content",
            artifactType: "document",
            artifactId: id,
            ...creativeContext,
          });
        }
        if (titleChanged) {
          await connectWikiLinksTo({
            ctx,
            spaceId: existing.spaceId ?? null,
            documentIds: [id],
          });
        }
        resolvingDocumentAccess = true;
        const finalAccess = await resolveDocumentAccessForMutation(id, "id");
        resolvingDocumentAccess = false;
        const doc = finalAccess.resource;
        const finalFavorite = requestUserEmail
          ? (await favoriteDocumentIds(db, requestUserEmail, [id])).has(id)
          : parseDocumentFavorite(doc.isFavorite);

        await writeAppState("refresh-signal", { ts: Date.now() });

        if (isAgentCaller && doc.content !== existing.content) {
          track(
            "ai_refine_used",
            {
              app_name: "content",
              template_name: "content",
              output_id: id,
              output_type: "document",
              edit_count: 1,
              refine_type: "full_update",
            },
            ctx,
          );
        }

        return respond(
          {
            ...documentUpdateResponse(
              doc,
              finalAccess.role,
              finalFavorite,
              softDeletedDatabaseIds,
              browserSaveConfirmation,
            ),
            ...(bodyIntentOutcome ? { bodyIntentOutcome } : {}),
            ...(liveCopyBodySave ? { bodySave: liveCopyBodySave } : {}),
            ...(creativeContext
              ? {
                  contextMode: creativeContext.contextMode,
                  contextPackId: creativeContext.contextPackId,
                  reuseLabels: creativeContext.reuseLabels,
                }
              : {}),
          } satisfies BrowserDocumentUpdateResponse,
          ownerEmail,
        );
      } catch (error) {
        if (!writeCommitted) throw error;
        if (
          resolvingDocumentAccess &&
          (error instanceof ForbiddenError ||
            (error instanceof ActionContractError &&
              error.errorCode === "DOCUMENT_NOT_FOUND"))
        ) {
          throw withCommittedActionAudit(
            new ActionContractError(
              "The update was saved, but the document is no longer accessible. Do not retry this write.",
              {
                errorCode: "DOCUMENT_SAVED_ACCESS_CHANGED",
                statusCode: error.statusCode,
                details: { id, saved: true },
              },
            ),
            scopeDocumentAudit({ id, saved: true }, ownerEmail),
          );
        }
        throw withCommittedActionAudit(
          new ActionContractError(
            "The update was saved, but its response could not be completed. Do not retry this write.",
            {
              errorCode: "DOCUMENT_SAVED_RESPONSE_FAILED",
              statusCode: 500,
              details: { id, saved: true },
            },
          ),
          scopeDocumentAudit({ id, saved: true }, ownerEmail),
        );
      }
    },
  ),
  link: ({ result }) => {
    if (!result.id) return null;
    return {
      url: buildDeepLink({
        app: "content",
        view: "editor",
        params: { documentId: result.id },
      }),
      label: "Open document",
      view: "editor",
    };
  },
});

export default {
  ...updateDocumentAction,
  run: scopeContentSaveAudit(updateDocumentAction.run),
};
