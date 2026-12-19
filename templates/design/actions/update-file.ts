import { defineAction, fail } from "@agent-native/core/action";
import {
  CollabBaseVersionConflictError,
  applyTextToYDoc,
  hasCollabState,
  type PreparedYDocMutationLease,
} from "@agent-native/core/collab";
import { nameTaken, nextFreeName } from "@agent-native/core/free-name/server";
import { getRequestContext } from "@agent-native/core/server/request-context";
import { accessFilter, assertAccess } from "@agent-native/core/sharing";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import {
  isOperationApplied,
  parseAppliedOperationRevisions,
  withAppliedOperationRevision,
  withLegacyOperationReceipt,
} from "../server/lib/content-operation-receipts.js";
import { designChangeResource } from "../server/lib/design-change-resource.js";
import { snapshotDesignBeforeAgentEdit } from "../server/lib/design-versions.js";
import { recordFrameElementEdits } from "../server/lib/frame-element-edits.js";
import {
  LegacyEmailFrameTypeNotStoredError,
  writeWithLegacyEmailFrameTypes,
} from "../server/lib/legacy-email-frame-type.js";
import {
  readDesignDataForUpdate,
  serializeFrameTypeChange,
} from "../server/lib/screen-frame-type-store.js";
import {
  assertVisualEditBoardDataSize,
  assertVisualEditBoardFileSize,
  assertVisualEditCapabilityDesign,
  visualEditCapabilityFileScope,
} from "../server/lib/visual-edit-capability.js";
import {
  affectedRowCount,
  getDesignSourceMutationExec,
  assertLiveFrameWritable,
  lockDesignFilesTable,
  readLiveSourceFile,
  readPreparedSourceText,
  SourceWorkspaceEditConflictError,
  withDesignSourceMutationTransaction,
  withPreparedSourceFileMutation,
  withSourceFileWriteLock,
  writeInlineSourceFile,
} from "../server/source-workspace.js";
import { parseDesignDataBlob } from "../shared/full-app.js";
import { designOutputWriteReceipt } from "../shared/generation-output-receipt.js";
import { assertDesignHtmlEditIntegrity } from "../shared/html-integrity.js";
import { assertHubSpotEmailFileType } from "../shared/hubspot-email-authoring.js";
import { isHubSpotEmailHtml } from "../shared/hubspot-email.js";
import { assertLockedLayersPreserved } from "../shared/locked-layers.js";
import { SAVE_ACTOR_CHANGED_ERROR_CODE } from "../shared/save-conflict.js";
import {
  frameTypeFromStored,
  resolveScreenFrameType,
  STORED_SCREEN_FRAME_TYPES,
} from "../shared/screen-frame-type.js";
import {
  applySourceContentPatch,
  sourceContentHash,
  type SourceContentPatch,
} from "../shared/source-workspace.js";
import {
  assertDesignWidgetWriteScope,
  designWidgetWriteDesignId,
} from "./widget-write-scope.js";

function logSaveConflictDebug(
  event: string,
  detail: Record<string, unknown>,
): void {
  console.warn(`[update-file:debug] ${event}`, detail);
}

function contentChangedConflict(): SourceWorkspaceEditConflictError {
  return new SourceWorkspaceEditConflictError(
    "File changed since it was read. Re-read the file and retry.",
  );
}

function contentFromPatch(
  liveContent: string,
  expectedVersionHash: string,
  patch: SourceContentPatch,
): string {
  const liveHash = sourceContentHash(liveContent);
  if (liveHash === patch.resultHash) return liveContent;
  if (liveHash !== expectedVersionHash) throw contentChangedConflict();
  const content = applySourceContentPatch(liveContent, patch);
  if (sourceContentHash(content) !== patch.resultHash) {
    fail("The content patch did not produce its result hash.", {
      errorCode: "content_patch_mismatch",
      statusCode: 422,
    });
  }
  return content;
}

function fileNotFound(id: string): Error & { statusCode?: number } {
  const err = new Error(`File not found: ${id}`) as Error & {
    statusCode?: number;
  };
  err.statusCode = 404;
  return err;
}

/** Set only by capture-screen-to-canvas's Refresh save; never agent-controllable. */
export type LiveFrameRefreshContext = { liveFrameRefresh?: boolean };

export default defineAction({
  description:
    "Update an existing file in a design project. " +
    "Only provided fields are updated; omitted fields are left unchanged. " +
    "Also updates the parent design's updatedAt timestamp.",
  schema: z
    .object({
      id: z.string().describe("File ID to update"),
      content: z.string().optional().describe("Updated file content"),
      contentPatch: z
        .object({
          start: z.number().int().nonnegative(),
          deleteCount: z.number().int().nonnegative(),
          text: z.string(),
          resultHash: z.string().min(1),
        })
        .optional()
        .describe(
          "Editor-only; agents send content instead. One splice applied to " +
            "the live content whose sourceContentHash is expectedVersionHash. " +
            "resultHash is the sourceContentHash of the content the splice " +
            "produces.",
        ),
      filename: z.string().optional().describe("New filename"),
      fileType: z
        .enum(["html", "css", "jsx", "asset"])
        .optional()
        .describe("Updated file type"),
      frameType: z
        .enum(STORED_SCREEN_FRAME_TYPES)
        .optional()
        .describe(
          'Set "hubspot-email" to make this HTML screen a HubSpot email frame, laid out 600px wide with no device variants, or "web" to make an email frame an ordinary screen with the design\'s breakpoints again. Omit to keep the current type.',
        ),
      syncCollab: z
        .boolean()
        .optional()
        .default(true)
        .describe(
          "Whether to mirror content updates into the live collaboration document.",
        ),
      identityOnly: z
        .boolean()
        .optional()
        .describe(
          "Accept only the server-verified source node identity annotations for the current HTML document.",
        ),
      expectedActorEmail: z.string().trim().min(1).nullable().optional(),
      expectedVersionHash: z
        .string()
        .optional()
        .describe(
          "Optimistic-concurrency guard for content updates: the " +
            "sourceContentHash of the live content this write was computed " +
            "from (same semantics as apply-source-edit / read-source-file). " +
            "When provided and the file changed since that read, the write " +
            "fails loud instead of silently merging a stale full document " +
            "into the collaboration state. Required for content updates from " +
            "a scoped Design widget.",
        ),
      operationSource: z
        .string()
        .min(1)
        .max(256)
        .optional()
        .describe(
          "Stable client/tab id for monotonic content-save ordering. Must be paired with operationRevision.",
        ),
      operationRevision: z
        .number()
        .int()
        .positive()
        .max(Number.MAX_SAFE_INTEGER)
        .optional()
        .describe(
          "Monotonic per-file revision allocated when the client queues the save. Must be paired with operationSource.",
        ),
    })
    .superRefine((value, ctx) => {
      if (
        (value.operationSource === undefined) !==
        (value.operationRevision === undefined)
      ) {
        ctx.addIssue({
          code: "custom",
          message:
            "operationSource and operationRevision must be provided together.",
          path:
            value.operationSource === undefined
              ? ["operationSource"]
              : ["operationRevision"],
        });
      }
      if (value.contentPatch !== undefined) {
        if (value.content !== undefined || value.identityOnly === true) {
          ctx.addIssue({
            code: "custom",
            message:
              "contentPatch replaces content and cannot be an identity-only update.",
            path: ["contentPatch"],
          });
        }
        if (!value.expectedVersionHash) {
          ctx.addIssue({
            code: "custom",
            message: "contentPatch requires expectedVersionHash.",
            path: ["expectedVersionHash"],
          });
        }
        if (value.syncCollab === false) {
          ctx.addIssue({
            code: "custom",
            message:
              "contentPatch cannot be combined with syncCollab: false. Send the full content for a write that skips collaboration sync.",
            path: ["syncCollab"],
          });
        }
      }
      if (value.identityOnly === true) {
        if (value.content === undefined || !value.expectedVersionHash) {
          ctx.addIssue({
            code: "custom",
            message:
              "Identity-only updates require content and expectedVersionHash.",
            path:
              value.content === undefined
                ? ["content"]
                : ["expectedVersionHash"],
          });
        }
        if (
          value.filename !== undefined ||
          value.fileType !== undefined ||
          value.frameType !== undefined ||
          value.syncCollab === false
        ) {
          ctx.addIssue({
            code: "custom",
            message:
              "Identity-only updates cannot change file metadata or disable collaboration sync.",
            path: ["identityOnly"],
          });
        }
        if (
          value.operationSource === undefined ||
          value.operationRevision === undefined
        ) {
          ctx.addIssue({
            code: "custom",
            message:
              "Identity-only updates require operationSource and operationRevision.",
            path:
              value.operationSource === undefined
                ? ["operationSource"]
                : ["operationRevision"],
          });
        }
      }
    }),
  capabilityScopes: ["visual-edit"],
  run: async (
    {
      id,
      content: requestedContent,
      contentPatch,
      filename,
      fileType,
      frameType,
      syncCollab,
      identityOnly,
      expectedActorEmail,
      expectedVersionHash,
      operationSource,
      operationRevision,
    },
    context,
  ) => {
    if (
      expectedActorEmail !== undefined &&
      (expectedActorEmail?.toLowerCase() ?? null) !==
        (getRequestContext()?.userEmail?.toLowerCase() ?? null)
    ) {
      fail("The account changed before this file could be saved.", {
        errorCode: SAVE_ACTOR_CHANGED_ERROR_CODE,
        statusCode: 412,
      });
    }
    if (
      filename &&
      (filename.includes("..") ||
        filename.includes("/") ||
        filename.includes("\\"))
    ) {
      fail("Invalid filename: path traversal not allowed", {
        errorCode: "invalid_filename",
        statusCode: 400,
      });
    }

    const widgetDesignId = designWidgetWriteDesignId(context, "update-file");
    const db = getDb();
    const now = new Date().toISOString();

    const [file] = await db
      .select({
        id: schema.designFiles.id,
        designId: schema.designFiles.designId,
        filename: schema.designFiles.filename,
        fileType: schema.designFiles.fileType,
        content: schema.designFiles.content,
        createdAt: schema.designFiles.createdAt,
        updatedAt: schema.designFiles.updatedAt,
      })
      .from(schema.designFiles)
      .innerJoin(
        schema.designs,
        eq(schema.designFiles.designId, schema.designs.id),
      )
      .where(
        and(
          eq(schema.designFiles.id, id),
          ...(widgetDesignId
            ? [eq(schema.designFiles.designId, widgetDesignId)]
            : []),
          visualEditCapabilityFileScope(
            accessFilter(schema.designs, schema.designShares),
          ),
        ),
      )
      .limit(1);

    if (!file) {
      // The row is gone or out of access scope — retry can't succeed.
      throw fileNotFound(id);
    }

    assertDesignWidgetWriteScope(file.designId, context, {
      actionName: "update-file",
      content: requestedContent ?? contentPatch?.text,
      expectedVersionHash,
      syncCollab,
    });

    assertVisualEditCapabilityDesign(file.designId);
    assertVisualEditBoardFileSize(requestedContent);
    const access = await assertAccess("design", file.designId, "editor");
    // Only a non-HTML file can fail the check, so HTML saves skip parsing the
    // design data.
    const targetFileType = fileType ?? file.fileType;
    if (targetFileType !== "html") {
      assertHubSpotEmailFileType({
        fileType: targetFileType,
        frameType:
          frameType === undefined
            ? resolveScreenFrameType({
                designData: parseDesignDataBlob(
                  (access.resource as { data?: unknown }).data,
                ),
                fileId: file.id,
                content: requestedContent ?? file.content,
              })
            : frameTypeFromStored(frameType),
      });
    }
    await snapshotDesignBeforeAgentEdit(file.designId, context);
    const writesContent =
      requestedContent !== undefined || contentPatch !== undefined;

    if (identityOnly === true) {
      if (
        requestedContent === undefined ||
        !expectedVersionHash ||
        filename !== undefined ||
        fileType !== undefined ||
        frameType !== undefined ||
        syncCollab === false ||
        !operationSource ||
        !Number.isSafeInteger(operationRevision) ||
        (operationRevision ?? 0) <= 0
      ) {
        fail(
          "Identity-only updates require a source version and operation lineage, and cannot change file metadata or disable collaboration sync.",
          { errorCode: "identity_update_invalid", statusCode: 400 },
        );
      }
      const write = await writeInlineSourceFile({
        designId: file.designId,
        file,
        content: requestedContent,
        expectedVersionHash,
        identityOnly: true,
        operationSource,
        operationRevision,
      });
      return {
        id,
        designId: file.designId,
        updated: true,
        versionHash: write.versionHash,
        _receipt: designOutputWriteReceipt(
          file.designId,
          write.changed ? 1 : 0,
        ),
      };
    }

    // Optimistic-concurrency guard (cross-pipeline write-race fix): a content
    // update here is a FULL-document write that, when syncCollab runs, is
    // char-diffed against the live collaboration text (applyText). If the
    // caller computed `content` from a since-stale read — e.g. a base Fill
    // style commit queued while a shader apply-source-edit landed for the
    // same file — that silent diff-merge is exactly how the shader/fill
    // interleave corrupted or lost screen content. When the caller supplies
    // the hash of the content it based this write on, verify the file still
    // matches before writing and fail loud otherwise, mirroring
    // writeInlineSourceFile's expectedVersionHash contract.
    //
    // TOCTOU fix: the hash check alone is NOT enough — two concurrent
    // update-file calls can each read the same live text, each pass the hash
    // check, and then both proceed to write, with the second one silently
    // winning over a base it never actually re-validated against. Route the
    // whole hash-check -> write -> collab-sync critical section through the
    // SAME per-file in-process lock writeInlineSourceFile uses
    // (withSourceFileWriteLock, server/source-workspace.ts), keyed by file
    // id, so a second guarded caller's hash check runs AFTER the first
    // caller's write has fully landed and observes the true current state
    // (and is rejected by the hash guard instead of interleaving). Callers
    // that don't pass a hash keep today's last-write-wins behavior for the
    // VALUE they write, but the write itself is still serialized under the
    // same lock so it can't interleave with a concurrent guarded writer's own
    // read-check-write.
    let skippedStaleMirror = false;
    let skippedStaleOperation = false;
    const receipt = { alreadyApplied: false };
    let exactOperationAlreadyPersisted = false;
    let outputChanged = false;
    let persistedVersionHash: string | undefined;
    let persistedUpdatedAt: string | undefined;

    let storedLegacyEmailIds: ReadonlySet<string> = new Set();
    const runMutation = (lease?: PreparedYDocMutationLease) =>
      withDesignSourceMutationTransaction(file.designId, async (tx) => {
        await assertLiveFrameWritable(tx, {
          designId: file.designId,
          fileId: id,
          filename: file.filename,
          refresh:
            (context as LiveFrameRefreshContext | undefined)
              ?.liveFrameRefresh === true,
        });
        // An explicit frame type commits with the content write, so a failed
        // write leaves neither behind. A skipped write passes null for
        // previousContent: its request lost to a newer one, so its type must
        // not land either. A non-HTML file rechecks the type here, under the
        // row lock, so a concurrent switch to email cannot slip past the
        // check made before the transaction.
        const touchDesign = async (
          previousContent: string | null,
          nextContent: string,
          persistedFileType: string | null,
          storedContent: string | null,
        ) => {
          const lockedFileType = fileType ?? persistedFileType ?? file.fileType;
          const changesType =
            frameType !== undefined && previousContent !== null;
          const current =
            changesType || lockedFileType !== "html"
              ? await readDesignDataForUpdate(tx, file.designId)
              : undefined;
          if (current && lockedFileType !== "html") {
            assertHubSpotEmailFileType({
              fileType: lockedFileType,
              frameType:
                frameType === undefined
                  ? resolveScreenFrameType({
                      designData: current,
                      fileId: id,
                      content: nextContent,
                    })
                  : frameTypeFromStored(frameType),
            });
          }
          const data =
            current && changesType
              ? serializeFrameTypeChange(current, {
                  fileId: id,
                  frameType,
                  previousContent,
                })
              : undefined;
          if (data !== undefined) assertVisualEditBoardDataSize(data);
          await tx
            .update(schema.designs)
            .set({ updatedAt: now, ...(data === undefined ? {} : { data }) })
            .where(eq(schema.designs.id, file.designId));
          // Diffed against the stored row: with collab on, the live text
          // already holds a user's edit before the save arrives.
          if (previousContent !== null && storedContent !== null) {
            await recordFrameElementEdits(tx, {
              designId: file.designId,
              frameId: id,
              before: storedContent,
              after: nextContent,
            });
          }
        };
        await lockDesignFilesTable(tx);
        for (let attempt = 0; attempt < 4; attempt += 1) {
          skippedStaleMirror = false;
          skippedStaleOperation = false;
          receipt.alreadyApplied = false;
          outputChanged = false;
          exactOperationAlreadyPersisted = false;
          persistedUpdatedAt = undefined;
          const [persistedFile] = await tx
            .select({
              content: schema.designFiles.content,
              filename: schema.designFiles.filename,
              fileType: schema.designFiles.fileType,
              contentOperationSource: schema.designFiles.contentOperationSource,
              contentOperationRevision:
                schema.designFiles.contentOperationRevision,
              contentOperationResultHash:
                schema.designFiles.contentOperationResultHash,
              contentOperationRevisions:
                schema.designFiles.contentOperationRevisions,
            })
            .from(schema.designFiles)
            .where(eq(schema.designFiles.id, id))
            .limit(1);
          if (!persistedFile) {
            throw fileNotFound(id);
          }
          const appliedRevisions = parseAppliedOperationRevisions(
            persistedFile.contentOperationRevisions,
          );

          outputChanged =
            (filename !== undefined && filename !== persistedFile.filename) ||
            (fileType !== undefined && fileType !== persistedFile.fileType);

          const persistedContentHash = sourceContentHash(persistedFile.content);
          persistedVersionHash = persistedContentHash;
          let collabExists = false;
          let needsCollabSeed = false;
          let liveContent: string;
          if (lease) {
            collabExists = await hasCollabState(id);
            needsCollabSeed = !collabExists || lease.baseVersion === null;
            if (needsCollabSeed) {
              applyTextToYDoc(
                lease.doc,
                "content",
                persistedFile.content,
                "agent",
              );
            }
            liveContent = readPreparedSourceText(lease);
          } else if (writesContent) {
            collabExists = await hasCollabState(id);
            liveContent = (
              await readLiveSourceFile({
                ...file,
                content: persistedFile.content,
                fileType: persistedFile.fileType ?? file.fileType ?? "html",
              })
            ).content;
          } else {
            liveContent = persistedFile.content;
          }
          const content =
            contentPatch && expectedVersionHash
              ? contentFromPatch(liveContent, expectedVersionHash, contentPatch)
              : requestedContent;
          if (
            frameType === undefined &&
            writesContent &&
            !storedLegacyEmailIds.has(id) &&
            (isHubSpotEmailHtml(liveContent) ||
              isHubSpotEmailHtml(persistedFile.content))
          ) {
            throw new LegacyEmailFrameTypeNotStoredError(id);
          }
          if (content !== undefined) {
            // A patch is checked by the file it produces, not by its text.
            assertVisualEditBoardFileSize(content);
            assertDesignHtmlEditIntegrity({
              previousContent: liveContent,
              nextContent: content,
              fileType:
                fileType ?? persistedFile.fileType ?? file.fileType ?? "html",
            });
          }
          if (content !== undefined && context?.caller !== "frontend") {
            assertLockedLayersPreserved(liveContent, content);
          }
          const hasVersionedContentOperation =
            content !== undefined &&
            operationSource !== undefined &&
            operationRevision !== undefined;
          const requestedOperationRevision = operationRevision ?? null;
          const sameOperationSource =
            hasVersionedContentOperation &&
            persistedFile.contentOperationSource === operationSource &&
            typeof persistedFile.contentOperationRevision === "number";

          if (
            sameOperationSource &&
            requestedOperationRevision !== null &&
            requestedOperationRevision <=
              persistedFile.contentOperationRevision!
          ) {
            skippedStaleOperation = true;
            exactOperationAlreadyPersisted =
              requestedOperationRevision ===
                persistedFile.contentOperationRevision &&
              content !== undefined &&
              persistedContentHash === sourceContentHash(content) &&
              persistedFile.contentOperationResultHash === persistedContentHash;
          }
          // The session's later saves, or another writer's, replaced the file
          // after this save landed, so the last-writer check above cannot see
          // it. A save the file already took is skipped, never re-applied.
          if (
            !skippedStaleOperation &&
            hasVersionedContentOperation &&
            appliedRevisions !== null &&
            requestedOperationRevision !== null &&
            isOperationApplied(
              appliedRevisions,
              operationSource,
              requestedOperationRevision,
            )
          ) {
            skippedStaleOperation = true;
            receipt.alreadyApplied = true;
          }

          // A versioned mirror-only save still needs a conflict when a live
          // editor moved past its base. Returning a successful skipped result
          // would let the save queue acknowledge content that was never stored.
          // Keep the legacy unversioned mirror-tip behavior below; queued editor
          // saves carry an operation source and revision and take the loud path.
          //
          // Own-edit false-positive fix: a single client's own edit reaches the
          // live collab doc via TWO independent, unordered paths — the Yjs
          // update (~80ms client debounce, applied to the server's in-memory doc
          // as soon as its POST lands) and this guarded update-file call (~400ms
          // client debounce). The Yjs path usually wins the race, so by the time
          // this call's hash check runs, `liveContent` often already equals the
          // very `content` this call is trying to write — that is NOT a
          // divergent concurrent edit, it's the same edit having arrived early
          // by a different transport. Comparing hashes first would reject that
          // as "stale" and permanently skip the SQL mirror write (there is no
          // background job that later reconciles design_files.content from the
          // live collab doc — see hasCollabState below), silently losing writes
          // on every edit after the first in a session. Check content equality
          // BEFORE the hash comparison so this exact-match case always proceeds
          // as a normal write instead of hitting either the skip or throw path.
          let skipContentWrite = skippedStaleOperation;
          if (
            !skippedStaleOperation &&
            expectedVersionHash !== undefined &&
            content !== undefined
          ) {
            if (
              liveContent !== content &&
              sourceContentHash(liveContent) !== expectedVersionHash
            ) {
              if (
                syncCollab === false &&
                collabExists &&
                !hasVersionedContentOperation
              ) {
                if (persistedContentHash !== expectedVersionHash) {
                  skipContentWrite = true;
                  skippedStaleMirror = true;
                }
              } else {
                logSaveConflictDebug("content-conflict", {
                  id,
                  caller: context?.caller,
                  syncCollab,
                  operationRevision: operationRevision ?? null,
                  expectedVersionHash,
                  sentContentHash: sourceContentHash(content),
                  liveContentHash: sourceContentHash(liveContent),
                  persistedMirrorHash: persistedContentHash,
                });
                throw contentChangedConflict();
              }
            }
          }

          const updates: Record<string, unknown> = { updatedAt: now };
          if (content !== undefined && !skipContentWrite) {
            updates.content = content;
            outputChanged =
              outputChanged ||
              sourceContentHash(content) !== sourceContentHash(liveContent);
            persistedVersionHash = sourceContentHash(content);
            // This write replaces the scalar receipt of the writer before it, so
            // that receipt is kept in the map. An unreadable map restarts empty:
            // the receipts it held are lost, which only means older copies merge
            // instead of being skipped.
            const receiptsBefore = appliedRevisions ?? {};
            const receipts = withLegacyOperationReceipt(
              receiptsBefore,
              persistedFile.contentOperationSource,
              persistedFile.contentOperationRevision,
            );
            if (
              operationSource !== undefined &&
              operationRevision !== undefined
            ) {
              updates.contentOperationSource = operationSource;
              updates.contentOperationRevision = operationRevision;
              updates.contentOperationResultHash = persistedVersionHash;
              updates.contentOperationRevisions = JSON.stringify(
                withAppliedOperationRevision(
                  receipts,
                  operationSource,
                  operationRevision,
                ),
              );
            } else {
              updates.contentOperationSource = null;
              updates.contentOperationRevision = null;
              updates.contentOperationResultHash = null;
              if (receipts !== receiptsBefore) {
                updates.contentOperationRevisions = JSON.stringify(receipts);
              }
            }
          }
          if (filename !== undefined) updates.filename = filename;
          if (fileType !== undefined) updates.fileType = fileType;

          const requiresContentCas =
            hasVersionedContentOperation && !skipContentWrite;
          const contentCasWhere = requiresContentCas
            ? and(
                eq(schema.designFiles.content, persistedFile.content),
                persistedFile.contentOperationSource == null
                  ? isNull(schema.designFiles.contentOperationSource)
                  : eq(
                      schema.designFiles.contentOperationSource,
                      persistedFile.contentOperationSource,
                    ),
                persistedFile.contentOperationRevision == null
                  ? isNull(schema.designFiles.contentOperationRevision)
                  : eq(
                      schema.designFiles.contentOperationRevision,
                      persistedFile.contentOperationRevision,
                    ),
                persistedFile.contentOperationResultHash == null
                  ? isNull(schema.designFiles.contentOperationResultHash)
                  : eq(
                      schema.designFiles.contentOperationResultHash,
                      persistedFile.contentOperationResultHash,
                    ),
              )
            : undefined;

          if (
            content !== undefined &&
            !syncCollab &&
            lease !== undefined &&
            lease.baseVersion !== null
          ) {
            if (!lease) {
              throw new Error(
                "Mirror-only content writes require a prepared source document.",
              );
            }
            try {
              await lease.persist(
                getDesignSourceMutationExec(tx),
                readPreparedSourceText(lease),
              );
            } catch (error) {
              if (error instanceof CollabBaseVersionConflictError) {
                throw new SourceWorkspaceEditConflictError(
                  "File changed while its live collaboration document was being saved. Re-read the file and retry.",
                );
              }
              throw error;
            }
          }

          let updateResult: unknown;

          if (filename !== undefined) {
            const [collision] = await tx
              .select({ id: schema.designFiles.id })
              .from(schema.designFiles)
              .where(
                and(
                  eq(schema.designFiles.designId, file.designId),
                  eq(schema.designFiles.filename, filename),
                ),
              )
              .limit(1);
            if (collision && collision.id !== id) {
              const taken = new Set(
                (
                  await tx
                    .select({
                      id: schema.designFiles.id,
                      filename: schema.designFiles.filename,
                    })
                    .from(schema.designFiles)
                    .where(eq(schema.designFiles.designId, file.designId))
                )
                  .filter((sibling) => sibling.id !== id)
                  .map((sibling) => sibling.filename),
              );
              throw nameTaken("file", filename, nextFreeName(filename, taken));
            }
            updateResult = await tx
              .update(schema.designFiles)
              .set(updates)
              .where(and(eq(schema.designFiles.id, id), contentCasWhere));
          } else {
            updateResult = await tx
              .update(schema.designFiles)
              .set(updates)
              .where(and(eq(schema.designFiles.id, id), contentCasWhere));
          }

          if (requiresContentCas && affectedRowCount(updateResult) === 0) {
            throw new SourceWorkspaceEditConflictError(
              "File changed while it was being saved. Re-read the file and retry.",
            );
          }

          if (
            requiresContentCas &&
            affectedRowCount(updateResult) === undefined
          ) {
            const [confirmed] = await tx
              .select({
                content: schema.designFiles.content,
                contentOperationSource:
                  schema.designFiles.contentOperationSource,
                contentOperationRevision:
                  schema.designFiles.contentOperationRevision,
                contentOperationResultHash:
                  schema.designFiles.contentOperationResultHash,
              })
              .from(schema.designFiles)
              .where(eq(schema.designFiles.id, id))
              .limit(1);
            if (!confirmed) throw fileNotFound(id);
            const confirmedHash = sourceContentHash(confirmed.content);
            const exactOperationPersisted =
              confirmed.contentOperationSource === operationSource &&
              confirmed.contentOperationRevision === operationRevision &&
              confirmed.contentOperationResultHash === persistedVersionHash &&
              confirmedHash === persistedVersionHash;
            if (!exactOperationPersisted) {
              if (
                confirmed.contentOperationSource === operationSource &&
                typeof confirmed.contentOperationRevision === "number" &&
                operationRevision !== undefined &&
                confirmed.contentOperationRevision >= operationRevision
              ) {
                skippedStaleOperation = true;
                persistedVersionHash = confirmedHash;
                await touchDesign(
                  null,
                  confirmed.content,
                  persistedFile.fileType,
                  null,
                );
                return;
              }
              throw new SourceWorkspaceEditConflictError(
                "File changed while it was being saved. Re-read the file and retry.",
              );
            }
          }

          const shouldConvergePersistedRetry =
            exactOperationAlreadyPersisted && syncCollab;
          if (
            content !== undefined &&
            (!skipContentWrite || shouldConvergePersistedRetry) &&
            syncCollab
          ) {
            if (!lease) {
              throw new Error(
                "Collaboration writes require a prepared source document.",
              );
            }
            applyTextToYDoc(lease.doc, "content", content, "agent");
            await lease.persist(getDesignSourceMutationExec(tx), content);
          }
          await touchDesign(
            skippedStaleOperation || skippedStaleMirror ? null : liveContent,
            content !== undefined && !skipContentWrite ? content : liveContent,
            persistedFile.fileType,
            persistedFile.content,
          );
          persistedUpdatedAt = now;
          return;
        }
        logSaveConflictDebug("retry-exhausted", {
          id,
          caller: context?.caller,
          operationSource: operationSource ?? null,
          operationRevision: operationRevision ?? null,
          expectedVersionHash,
        });
        throw new SourceWorkspaceEditConflictError(
          "File changed repeatedly while it was being saved. Re-read the file and retry.",
        );
      });

    try {
      await writeWithLegacyEmailFrameTypes({
        designId: file.designId,
        markedFileIds:
          frameType === undefined &&
          writesContent &&
          isHubSpotEmailHtml(file.content)
            ? [id]
            : [],
        write: (stored) => {
          storedLegacyEmailIds = stored;
          return writesContent
            ? withPreparedSourceFileMutation(
                id,
                syncCollab
                  ? context?.requestHeaders?.get("x-request-source") || "agent"
                  : undefined,
                runMutation,
              )
            : withSourceFileWriteLock(id, runMutation);
        },
      });
    } catch (error) {
      if (error instanceof CollabBaseVersionConflictError) {
        throw new SourceWorkspaceEditConflictError(
          "File changed while its live collaboration document was being saved. Re-read the file and retry.",
        );
      }
      throw error;
    }

    if (skippedStaleMirror) {
      return {
        id,
        designId: file.designId,
        updated: true,
        skippedStaleMirror: true,
        _receipt: designOutputWriteReceipt(
          file.designId,
          outputChanged ? 1 : 0,
        ),
      };
    }
    if (operationSource !== undefined && operationRevision !== undefined) {
      return {
        id,
        designId: file.designId,
        updated: true,
        ...(skippedStaleOperation ? { skippedStaleOperation: true } : {}),
        ...(receipt.alreadyApplied ? { operationAlreadyApplied: true } : {}),
        versionHash: persistedVersionHash,
        _receipt: designOutputWriteReceipt(
          file.designId,
          outputChanged ? 1 : 0,
        ),
        ...(persistedUpdatedAt ? { updatedAt: persistedUpdatedAt } : {}),
      };
    }
    return {
      id,
      designId: file.designId,
      updated: true,
      _receipt: designOutputWriteReceipt(file.designId, outputChanged ? 1 : 0),
    };
  },
  // A call that threw has no result, and the input names only the file, so
  // its change reaches the caller alone; naming the design would need a read.
  changeResource: (_input, result) =>
    designChangeResource(result?.designId, result),
});
