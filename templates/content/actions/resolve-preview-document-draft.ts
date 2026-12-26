import { ActionContractError } from "@agent-native/core";
import { defineAction } from "@agent-native/core/action";
import {
  CollabBaseVersionConflictError,
  loadAwarenessRowsStrict,
  readSnapshotAdoptionState,
  withPreparedYDocMutation,
  type PreparedYDocMutationLease,
} from "@agent-native/core/collab";
import { getDbExec } from "@agent-native/core/db";
import {
  getRequestOrgId,
  getRequestUserEmail,
} from "@agent-native/core/server";
import { assertAccess } from "@agent-native/core/sharing";
import { and, eq, inArray } from "drizzle-orm";
import * as Y from "yjs";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { isLiveBodyWriterPage } from "../server/lib/live-body-writer.js";
import { updateWithoutRejected } from "../server/lib/rejected-typing.js";
import { withContentRecoverySaveContext } from "./_content-save-outcomes.js";
import {
  assertAgentsMayEditPageText,
  keepAgentCallProvenance,
} from "./_document-agent-lock.js";
import { documentRevisionToken } from "./_document-edit-mutation.js";
import {
  fencePreviewDocumentDraftGeneration,
  lockPreviewDocumentDraftSettlement,
  settlePreviewDocumentDraft,
} from "./_preview-document-draft-settlement.js";
import createDocument from "./create-document.js";
import updateDocument from "./update-document.js";

const exactDraft = {
  documentId: z.string().min(1),
  expectedDraftVersion: z.number().int().positive(),
  expectedDraftTitle: z.string().max(10_000),
  expectedDraftContent: z.string(),
};

const durableClaimPayload = z.object({
  choice: z.enum(["keep_mine", "use_saved", "save_separately"]),
  status: z.enum(["claimed", "processing", "resolved"]),
  expectedDocumentUpdatedAt: z.string().optional(),
  processingToken: z.string().optional(),
  processingStartedAt: z.string().optional(),
  draftId: z.string().min(1),
  baseDocumentUpdatedAt: z.string().nullable(),
  baseContentHash: z.string().nullable().optional(),
  loadedContentWasEmpty: z.number().int(),
  deferredReason: z.string().nullable(),
  editorSessionId: z.string().nullable().optional(),
  editGeneration: z.number().int().nullable().optional(),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
});

const PROCESSING_LEASE_MS = 5 * 60_000;

function conflict(message: string, details?: Record<string, unknown>): never {
  throw new ActionContractError(message, {
    errorCode: "PREVIEW_DRAFT_RECOVERY_CONFLICT",
    statusCode: 409,
    details,
  });
}

function firstRow<T>(rows: readonly T[]): T | undefined {
  return rows[0];
}

async function recoveryDocumentId(args: {
  documentId: string;
  expectedDraftVersion: number;
  expectedDraftTitle: string;
  expectedDraftContent: string;
  expectedDocumentUpdatedAt: string;
  ownerEmail: string;
  orgId: string;
  includeDocumentVersion: boolean;
}): Promise<string> {
  const input = JSON.stringify([
    args.ownerEmail,
    args.orgId,
    args.documentId,
    args.expectedDraftVersion,
    args.expectedDraftTitle,
    args.expectedDraftContent,
    ...(args.includeDocumentVersion ? [args.expectedDocumentUpdatedAt] : []),
  ]);
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(input),
  );
  return `recovery-${Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  )
    .join("")
    .slice(0, 32)}`;
}

export default defineAction({
  description:
    "Resolve the current user's exact preview draft without losing either version.",
  agentTool: false,
  toolCallable: false,
  schema: z.discriminatedUnion("choice", [
    z.object({
      choice: z.literal("keep_mine"),
      ...exactDraft,
      expectedDocumentUpdatedAt: z.string().min(1),
    }),
    z.object({
      choice: z.literal("use_saved"),
      ...exactDraft,
      expectedDocumentUpdatedAt: z.string().min(1),
      // The Yjs client of the editor the choice was made in, if one is open.
      editorClientId: z.number().int().nonnegative().optional(),
    }),
    z.object({
      choice: z.literal("save_separately"),
      ...exactDraft,
      expectedDocumentUpdatedAt: z.string().min(1),
    }),
    // Nobody chose: History for the page's owner, a private page of their own
    // for anyone else. Decided here, since the role a client holds can be out
    // of date and a claim outside the page's History is one they can't reach.
    z.object({
      choice: z.literal("automatic"),
      ...exactDraft,
      expectedDocumentUpdatedAt: z.string().min(1),
    }),
  ]),
  run: async (input, ctx) => {
    const userEmail = getRequestUserEmail();
    const orgId = getRequestOrgId() ?? "";
    if (!userEmail) {
      throw new ActionContractError("Not authenticated.", {
        errorCode: "NOT_AUTHENTICATED",
        statusCode: 401,
      });
    }
    const access = await assertAccess("document", input.documentId, "editor");
    if (input.choice === "keep_mine")
      assertAgentsMayEditPageText(access.resource, ctx);
    const ownerEmail = access.resource.ownerEmail as string;
    const args =
      input.choice === "automatic"
        ? {
            ...input,
            choice:
              ownerEmail === userEmail
                ? ("use_saved" as const)
                : ("save_separately" as const),
          }
        : input;
    const db = getDb();
    type ClaimTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
    let recoveryId = await recoveryDocumentId({
      ...args,
      ownerEmail: userEmail,
      orgId,
      includeDocumentVersion: true,
    });
    let claimId = `draft-claim-${recoveryId.slice("recovery-".length)}`;
    let claimDocumentId = ownerEmail === userEmail ? args.documentId : claimId;
    const legacyRecoveryId = await recoveryDocumentId({
      ...args,
      ownerEmail: userEmail,
      orgId,
      includeDocumentVersion: false,
    });
    const legacyClaimId = `draft-claim-${legacyRecoveryId.slice(
      "recovery-".length,
    )}`;
    const [currentClaim] = await db
      .select({ id: schema.documentVersions.id })
      .from(schema.documentVersions)
      .where(
        and(
          eq(schema.documentVersions.id, claimId),
          eq(schema.documentVersions.ownerEmail, userEmail),
          eq(schema.documentVersions.documentId, claimDocumentId),
        ),
      )
      .limit(1);
    if (legacyClaimId !== claimId && !currentClaim) {
      const [legacyClaim] = await db
        .select({
          id: schema.documentVersions.id,
          chatContext: schema.documentVersions.chatContext,
        })
        .from(schema.documentVersions)
        .where(
          and(
            eq(schema.documentVersions.id, legacyClaimId),
            eq(schema.documentVersions.ownerEmail, userEmail),
            eq(
              schema.documentVersions.documentId,
              ownerEmail === userEmail ? args.documentId : legacyClaimId,
            ),
          ),
        )
        .limit(1);
      const [matchingDraft] = await db
        .select({ id: schema.documentPreviewDrafts.id })
        .from(schema.documentPreviewDrafts)
        .where(
          and(
            eq(schema.documentPreviewDrafts.ownerEmail, userEmail),
            eq(schema.documentPreviewDrafts.orgId, orgId),
            eq(schema.documentPreviewDrafts.documentId, args.documentId),
            eq(schema.documentPreviewDrafts.version, args.expectedDraftVersion),
            eq(schema.documentPreviewDrafts.title, args.expectedDraftTitle),
            eq(schema.documentPreviewDrafts.content, args.expectedDraftContent),
          ),
        )
        .limit(1);
      let legacyPayload: ReturnType<
        typeof durableClaimPayload.safeParse
      > | null = null;
      if (legacyClaim?.chatContext) {
        try {
          legacyPayload = durableClaimPayload.safeParse(
            JSON.parse(legacyClaim.chatContext),
          );
        } catch {
          legacyPayload = null;
        }
      }
      if (
        legacyClaim &&
        legacyPayload?.success &&
        (!matchingDraft || legacyPayload.data.draftId === matchingDraft.id)
      ) {
        recoveryId = legacyRecoveryId;
        claimId = legacyClaimId;
        claimDocumentId = ownerEmail === userEmail ? args.documentId : claimId;
      }
    }
    const processingToken = crypto.randomUUID();
    const draftFilter = and(
      eq(schema.documentPreviewDrafts.ownerEmail, userEmail),
      eq(schema.documentPreviewDrafts.orgId, orgId),
      eq(schema.documentPreviewDrafts.documentId, args.documentId),
      eq(schema.documentPreviewDrafts.version, args.expectedDraftVersion),
      eq(schema.documentPreviewDrafts.title, args.expectedDraftTitle),
      eq(schema.documentPreviewDrafts.content, args.expectedDraftContent),
    );
    const destinationId = recoveryId;
    const findOwnedRecovery = async (
      executor: Pick<ClaimTransaction, "select"> = db,
    ) => {
      const existing = await executor
        .select()
        .from(schema.documents)
        .where(
          and(
            eq(schema.documents.id, destinationId),
            eq(schema.documents.ownerEmail, userEmail),
          ),
        )
        .limit(1)
        .then(firstRow);
      return existing ?? null;
    };
    const findExistingRecovery = async (
      executor: Pick<ClaimTransaction, "select"> = db,
    ) => {
      const existing = await findOwnedRecovery(executor);
      return existing?.title === args.expectedDraftTitle &&
        existing.content === args.expectedDraftContent
        ? existing
        : null;
    };
    const claimGenerationInput = (
      tx: ClaimTransaction,
      payload: z.infer<typeof durableClaimPayload>,
      now: string,
    ) => {
      if (payload.editorSessionId == null || payload.editGeneration == null)
        return null;
      return {
        db: tx,
        ownerEmail: userEmail,
        orgId,
        documentId: args.documentId,
        editorSessionId: payload.editorSessionId,
        editGeneration: payload.editGeneration,
        now,
      };
    };
    const fenceClaimGeneration = async (
      tx: ClaimTransaction,
      payload: z.infer<typeof durableClaimPayload>,
      now = new Date().toISOString(),
    ) => {
      const input = claimGenerationInput(tx, payload, now);
      if (!input) return;
      if (payload.choice === "keep_mine")
        await lockPreviewDocumentDraftSettlement(input);
      else await fencePreviewDocumentDraftGeneration(input);
    };
    // Historical resolved claims may still need their settlement repaired.
    const settleClaimGeneration = async (
      tx: ClaimTransaction,
      payload: z.infer<typeof durableClaimPayload>,
      now = new Date().toISOString(),
    ) => {
      // A resolved claim outlives later edits to its recovered copy.
      if (
        payload.choice === "save_separately" &&
        !(await (payload.status === "resolved"
          ? findOwnedRecovery(tx)
          : findExistingRecovery(tx)))
      )
        conflict("The recovered copy could not be found.");
      const input = claimGenerationInput(tx, payload, now);
      if (!input) return;
      await settlePreviewDocumentDraft({
        ...input,
        discarded: payload.choice !== "keep_mine",
      });
    };
    // Recovery locks rows in one order, page, claim, settlement, draft, so a
    // choice, its retry and the tab's own draft writes can't deadlock.
    const claimExactDraft = async (live?: {
      lease: PreparedYDocMutationLease;
      held: string | null;
      mayTakeOut: (writer: number) => boolean;
    }) =>
      db.transaction(async (tx) => {
        const currentDocument = await tx
          .select()
          .from(schema.documents)
          .where(eq(schema.documents.id, args.documentId))
          .for("update")
          .limit(1)
          .then(firstRow);
        const claim = await tx
          .select()
          .from(schema.documentVersions)
          .where(
            and(
              eq(schema.documentVersions.id, claimId),
              eq(schema.documentVersions.ownerEmail, userEmail),
              eq(schema.documentVersions.documentId, claimDocumentId),
            ),
          )
          .for("update")
          .limit(1)
          .then(firstRow);
        let payload: z.infer<typeof durableClaimPayload> | undefined;
        if (claim) {
          if (
            claim.title !== args.expectedDraftTitle ||
            claim.content !== args.expectedDraftContent ||
            !claim.chatContext
          )
            conflict("The saved draft changed during recovery.");
          payload = durableClaimPayload.parse(JSON.parse(claim.chatContext));
          if (payload.choice !== args.choice)
            conflict("This draft was already resolved with another choice.");
          if (payload.status === "resolved") {
            // Historical resolved claims may have no fence. Repair it before
            // releasing the page lock or acquiring any draft row lock.
            await settleClaimGeneration(tx, payload);
            if (
              payload.editorSessionId == null ||
              payload.editGeneration == null
            ) {
              const draft = await tx
                .select({ id: schema.documentPreviewDrafts.id })
                .from(schema.documentPreviewDrafts)
                .where(draftFilter)
                .for("update")
                .limit(1)
                .then(firstRow);
              if (draft) {
                if (
                  payload.draftId !== draft.id ||
                  payload.expectedDocumentUpdatedAt !==
                    args.expectedDocumentUpdatedAt
                )
                  conflict("The saved draft changed during recovery.");
                if (
                  !currentDocument ||
                  currentDocument.updatedAt !== args.expectedDocumentUpdatedAt
                ) {
                  return {
                    status: "document_conflict" as const,
                    document: currentDocument ?? null,
                  };
                }
                await tx
                  .delete(schema.documentPreviewDrafts)
                  .where(draftFilter);
              }
            }
            return { status: "resolved" as const };
          }
        }
        const draft = await tx
          .select()
          .from(schema.documentPreviewDrafts)
          .where(draftFilter)
          .limit(1)
          .then(firstRow);
        if (!draft) {
          if (!claim || !payload) {
            conflict("The saved draft changed during recovery.");
          }
          const expectedUpdatedAt =
            payload.expectedDocumentUpdatedAt ?? args.expectedDocumentUpdatedAt;
          if (
            args.expectedDocumentUpdatedAt !== expectedUpdatedAt ||
            !currentDocument ||
            (currentDocument.updatedAt !== expectedUpdatedAt &&
              !(
                args.choice === "keep_mine" &&
                currentDocument.title === claim.title &&
                currentDocument.content === claim.content
              ))
          ) {
            return {
              status: "document_conflict" as const,
              document: currentDocument ?? null,
            };
          }
          await fenceClaimGeneration(tx, payload);
          return {
            status: "claimed" as const,
            draft: {
              id: payload.draftId,
              ownerEmail: userEmail,
              orgId,
              documentId: args.documentId,
              title: claim.title,
              content: claim.content,
              baseDocumentUpdatedAt: payload.baseDocumentUpdatedAt,
              baseContentHash: payload.baseContentHash ?? null,
              loadedContentWasEmpty: payload.loadedContentWasEmpty,
              deferredReason: payload.deferredReason,
              editorSessionId: payload.editorSessionId ?? null,
              editGeneration: payload.editGeneration ?? null,
              version: args.expectedDraftVersion,
              createdAt: payload.createdAt,
              updatedAt: payload.updatedAt,
            },
            acquired: false,
          };
        }
        if (
          !currentDocument ||
          currentDocument.updatedAt !== args.expectedDocumentUpdatedAt
        ) {
          return {
            status: "document_conflict" as const,
            document: currentDocument ?? null,
          };
        }
        // A peer can save the shared text after we fence the draft's writer.
        // Retire the reviewed Yjs items in the same transaction as the claim.
        // A retry must never retire new typing that happens to read the same.
        if (live && !claim) {
          await assertAccess("document", args.documentId, "editor");
          assertAgentsMayEditPageText(currentDocument, ctx);
          // The choice stands without this too, so a page it can't be done on
          // is no reason to refuse the choice.
          const update = updateWithoutRejected({
            live: live.lease.doc,
            draft: draft.content,
            held: live.held,
            saved: currentDocument.content,
            mayTakeOut: live.mayTakeOut,
          });
          if (update) {
            Y.applyUpdate(live.lease.doc, update);
            await live.lease.persist(getDbExec(), currentDocument.content);
          }
        }
        const now = new Date().toISOString();
        if (!claim) {
          payload = {
            choice: args.choice,
            status: "processing",
            expectedDocumentUpdatedAt: args.expectedDocumentUpdatedAt,
            processingToken,
            processingStartedAt: now,
            draftId: draft.id,
            baseDocumentUpdatedAt: draft.baseDocumentUpdatedAt,
            baseContentHash: draft.baseContentHash,
            loadedContentWasEmpty: draft.loadedContentWasEmpty,
            deferredReason: draft.deferredReason,
            editorSessionId: draft.editorSessionId,
            editGeneration: draft.editGeneration,
            createdAt: draft.createdAt,
            updatedAt: draft.updatedAt,
          };
          // A failed body save already filed this exact version. Choosing the
          // saved page must not file it again. Check under the page lock and
          // fence the writer before consuming only the reviewed draft.
          if (
            input.choice === "use_saved" &&
            ownerEmail === userEmail &&
            draft.editorSessionId &&
            draft.editGeneration !== null
          ) {
            const versions = schema.documentVersions;
            const checkpoint = await tx
              .select({ id: versions.id })
              .from(versions)
              .where(
                and(
                  eq(versions.documentId, args.documentId),
                  eq(versions.ownerEmail, userEmail),
                  eq(versions.actorEmail, userEmail),
                  eq(versions.checkpointKind, "recovery"),
                  inArray(versions.operation, [
                    "update-document-preservation",
                    "update-document-displaced",
                  ]),
                  eq(versions.content, draft.content),
                  eq(versions.title, draft.title),
                ),
              )
              .limit(1)
              .then(firstRow);
            if (checkpoint) {
              await fenceClaimGeneration(tx, payload, now);
              const lockedDraft = await tx
                .select()
                .from(schema.documentPreviewDrafts)
                .where(draftFilter)
                .for("update")
                .limit(1)
                .then(firstRow);
              if (
                !lockedDraft ||
                (Object.keys(draft) as (keyof typeof draft)[]).some(
                  (key) => lockedDraft[key] !== draft[key],
                )
              )
                conflict("The saved draft changed during recovery.");
              const deleted = await tx
                .delete(schema.documentPreviewDrafts)
                .where(
                  and(
                    draftFilter,
                    eq(schema.documentPreviewDrafts.id, draft.id),
                    eq(schema.documentPreviewDrafts.version, draft.version),
                    eq(
                      schema.documentPreviewDrafts.editorSessionId,
                      draft.editorSessionId,
                    ),
                    eq(
                      schema.documentPreviewDrafts.editGeneration,
                      draft.editGeneration,
                    ),
                  ),
                )
                .returning({ id: schema.documentPreviewDrafts.id });
              if (deleted.length !== 1)
                conflict("The saved draft changed during recovery.");
              await settleClaimGeneration(tx, payload, now);
              return { status: "resolved" as const };
            }
          }
          const inserted = await tx
            .insert(schema.documentVersions)
            .values({
              id: claimId,
              ownerEmail: userEmail,
              documentId: claimDocumentId,
              title: draft.title,
              content: draft.content,
              chatContext: JSON.stringify(payload),
              actorEmail: userEmail,
              actorKind: "human",
              origin: ctx?.caller ?? "frontend",
              groupKind: "operation",
              groupId: `draft-recovery:${draft.id}`,
              operation:
                args.choice === "use_saved"
                  ? "use-saved-preview-draft"
                  : `claim-preview-draft-${args.choice}`,
              checkpointKind: "recovery",
              createdAt: now,
              updatedAt: now,
            })
            .onConflictDoNothing()
            .returning({ id: schema.documentVersions.id });
          // The page lock serializes creation of this deterministic claim.
          if (inserted.length !== 1) conflict("The recovery claim was lost.");
        } else {
          if (!payload) conflict("The recovery claim was lost.");
          if (payload.draftId !== draft.id)
            conflict("The saved draft changed during recovery.");
          if (
            payload.status === "processing" &&
            (!payload.processingStartedAt ||
              Date.now() - Date.parse(payload.processingStartedAt) <
                PROCESSING_LEASE_MS)
          )
            conflict("This recovery choice is already being applied.");
          await tx
            .update(schema.documentVersions)
            .set({
              chatContext: JSON.stringify({
                ...payload,
                status: "processing",
                processingToken,
                processingStartedAt: now,
              }),
              updatedAt: now,
            })
            .where(eq(schema.documentVersions.id, claimId));
        }
        await fenceClaimGeneration(tx, payload, now);
        // The lineage read above takes no D lock: draft writers acquire S
        // first. Revalidate the whole snapshot once that order is established.
        const lockedDraft = await tx
          .select()
          .from(schema.documentPreviewDrafts)
          .where(draftFilter)
          .for("update")
          .limit(1)
          .then(firstRow);
        if (
          !lockedDraft ||
          (Object.keys(draft) as (keyof typeof draft)[]).some(
            (key) => lockedDraft[key] !== draft[key],
          )
        )
          conflict("The saved draft changed during recovery.");
        const deleted = await tx
          .delete(schema.documentPreviewDrafts)
          .where(draftFilter)
          .returning({ id: schema.documentPreviewDrafts.id });
        if (deleted.length !== 1)
          conflict("The saved draft changed during recovery.");
        return { status: "claimed" as const, draft, acquired: true };
      });
    const settleAndResolveClaim = async (
      tx: ClaimTransaction,
      chatContext: string,
      payload: z.infer<typeof durableClaimPayload>,
    ) => {
      const resolvedAt = new Date().toISOString();
      await settleClaimGeneration(tx, payload, resolvedAt);
      const resolved = await tx
        .update(schema.documentVersions)
        .set({
          chatContext: JSON.stringify({ ...payload, status: "resolved" }),
          updatedAt: resolvedAt,
        })
        .where(
          and(
            eq(schema.documentVersions.id, claimId),
            eq(schema.documentVersions.ownerEmail, userEmail),
            eq(schema.documentVersions.documentId, claimDocumentId),
            eq(schema.documentVersions.chatContext, chatContext),
          ),
        )
        .returning({ id: schema.documentVersions.id });
      return resolved.length === 1;
    };
    const acquireClaim = async () =>
      db.transaction(async (tx) => {
        const [currentDocument] = await tx
          .select({
            updatedAt: schema.documents.updatedAt,
            title: schema.documents.title,
            content: schema.documents.content,
          })
          .from(schema.documents)
          .where(eq(schema.documents.id, args.documentId))
          .for("update")
          .limit(1);
        const [claim] = await tx
          .select()
          .from(schema.documentVersions)
          .where(
            and(
              eq(schema.documentVersions.id, claimId),
              eq(schema.documentVersions.ownerEmail, userEmail),
              eq(schema.documentVersions.documentId, claimDocumentId),
            ),
          )
          .for("update")
          .limit(1);
        if (!claim?.chatContext) conflict("The recovery claim was lost.");
        const payload = durableClaimPayload.parse(
          JSON.parse(claim.chatContext),
        );
        if (payload.choice !== args.choice)
          conflict("This draft was already resolved with another choice.");
        if (payload.status === "resolved") {
          await settleClaimGeneration(tx, payload);
          return false;
        }
        if (
          !currentDocument ||
          (currentDocument.updatedAt !== args.expectedDocumentUpdatedAt &&
            !(
              args.choice === "keep_mine" &&
              currentDocument.title === claim.title &&
              currentDocument.content === claim.content
            ))
        ) {
          conflict("The page changed after this recovery choice was reviewed.");
        }
        if (payload.status === "processing") {
          const alreadyApplied =
            args.choice === "use_saved" ||
            (args.choice === "keep_mine" &&
              currentDocument.title === claim.title &&
              currentDocument.content === claim.content) ||
            (args.choice === "save_separately" &&
              (await findExistingRecovery(tx)) !== null);
          if (!alreadyApplied) {
            if (
              !payload.processingStartedAt ||
              Date.now() - Date.parse(payload.processingStartedAt) <
                PROCESSING_LEASE_MS
            ) {
              conflict("This recovery choice is already being applied.");
            }
          } else {
            if (!(await settleAndResolveClaim(tx, claim.chatContext, payload)))
              conflict("This recovery choice is already being applied.");
            return false;
          }
        }
        const now = new Date().toISOString();
        const acquired = await tx
          .update(schema.documentVersions)
          .set({
            chatContext: JSON.stringify({
              ...payload,
              status: "processing",
              processingToken,
              processingStartedAt: now,
            }),
            updatedAt: now,
          })
          .where(
            and(
              eq(schema.documentVersions.id, claimId),
              eq(schema.documentVersions.chatContext, claim.chatContext),
            ),
          )
          .returning({ id: schema.documentVersions.id });
        if (acquired.length !== 1)
          conflict("This recovery choice is already being applied.");
        return true;
      });
    const markClaimResolved = async () => {
      await db.transaction(async (tx) => {
        // The claim before the settlement row, in recovery's lock order.
        const [claim] = await tx
          .select({ chatContext: schema.documentVersions.chatContext })
          .from(schema.documentVersions)
          .where(
            and(
              eq(schema.documentVersions.id, claimId),
              eq(schema.documentVersions.ownerEmail, userEmail),
              eq(schema.documentVersions.documentId, claimDocumentId),
            ),
          )
          .for("update")
          .limit(1);
        if (!claim?.chatContext) conflict("The recovery claim was lost.");
        const payload = durableClaimPayload.parse(
          JSON.parse(claim.chatContext),
        );
        if (payload.choice !== args.choice) {
          conflict("This draft was already resolved with another choice.");
        }
        if (payload.status === "resolved") {
          await settleClaimGeneration(tx, payload);
          return;
        }
        if (payload.processingToken !== processingToken)
          conflict("This recovery choice is already being applied.");
        if (!(await settleAndResolveClaim(tx, claim.chatContext, payload)))
          conflict("The recovery claim was lost.");
      });
    };
    const restoreClaimedDraft = async (
      draft: typeof schema.documentPreviewDrafts.$inferSelect,
    ) => {
      await db.transaction(async (tx) => {
        const [claim] = await tx
          .select({ chatContext: schema.documentVersions.chatContext })
          .from(schema.documentVersions)
          .where(eq(schema.documentVersions.id, claimId))
          .for("update")
          .limit(1);
        if (!claim?.chatContext) conflict("The recovery claim was lost.");
        const payload = durableClaimPayload.parse(
          JSON.parse(claim.chatContext),
        );
        if (
          payload.status === "resolved" ||
          payload.processingToken !== processingToken
        )
          return;
        if (draft.editorSessionId !== null && draft.editGeneration !== null) {
          const settledGeneration = await lockPreviewDocumentDraftSettlement({
            db: tx,
            ownerEmail: userEmail,
            orgId,
            documentId: args.documentId,
            editorSessionId: draft.editorSessionId,
            now: new Date().toISOString(),
          });
          if (
            settledGeneration !== null &&
            draft.editGeneration <= settledGeneration &&
            (payload.choice !== "save_separately" ||
              (await findExistingRecovery(tx)) !== null)
          ) {
            await tx
              .update(schema.documentVersions)
              .set({
                chatContext: JSON.stringify({
                  ...payload,
                  status: "resolved",
                }),
                updatedAt: new Date().toISOString(),
              })
              .where(eq(schema.documentVersions.id, claimId));
            return;
          }
        }
        const restored = await tx
          .insert(schema.documentPreviewDrafts)
          .values(draft)
          .onConflictDoNothing()
          .returning({ id: schema.documentPreviewDrafts.id });
        if (restored.length === 1) {
          await tx
            .update(schema.documentVersions)
            .set({
              chatContext: JSON.stringify({ ...payload, status: "claimed" }),
              updatedAt: new Date().toISOString(),
            })
            .where(eq(schema.documentVersions.id, claimId));
          return;
        }

        conflict(
          "A newer draft replaced this recovery draft. The claimed version was preserved in Version History.",
          { recoveryVersionId: claimId },
        );
      });
    };
    if (args.choice === "keep_mine") {
      const claimed = await claimExactDraft();
      if (claimed.status === "document_conflict") return claimed;
      if (claimed.status === "resolved") {
        const [current] = await db
          .select()
          .from(schema.documents)
          .where(eq(schema.documents.id, args.documentId))
          .limit(1);
        return {
          status: "resolved" as const,
          choice: args.choice,
          document: current,
        };
      }
      if (!claimed.acquired && !(await acquireClaim())) {
        const [current] = await db
          .select()
          .from(schema.documents)
          .where(eq(schema.documents.id, args.documentId))
          .limit(1);
        return {
          status: "resolved" as const,
          choice: args.choice,
          document: current,
        };
      }
      const { draft } = claimed;
      try {
        const [current] = await db
          .select()
          .from(schema.documents)
          .where(eq(schema.documents.id, args.documentId))
          .limit(1);
        if (
          current?.title === draft.title &&
          current.content === draft.content
        ) {
          await markClaimResolved();
          return {
            status: "resolved" as const,
            choice: args.choice,
            document: current,
          };
        }
        if (!current) conflict("The document was removed during recovery.");
        if (current.updatedAt !== args.expectedDocumentUpdatedAt) {
          await restoreClaimedDraft(draft);
          return {
            status: "document_conflict" as const,
            document: current,
          };
        }
        const baseRevision = documentRevisionToken(
          current.bodyRevision,
          current.content,
        );
        const saved = await updateDocument.run(
          {
            id: args.documentId,
            title: draft.title,
            content: draft.content,
            baseUpdatedAt: args.expectedDocumentUpdatedAt,
            recoveryExpectedUpdatedAt: args.expectedDocumentUpdatedAt,
            baseRevision,
            baseTitle: current.title,
            authoredBaseRevision: baseRevision,
            authoredBaseContent: current.content,
            authoredCandidateContent: draft.content,
            browserSaveAttemptId: processingToken,
            loadedUpdatedAt: draft.baseDocumentUpdatedAt ?? undefined,
            loadedContentWasEmpty: draft.loadedContentWasEmpty === 1,
            historySessionId: `draft-recovery:${draft.id}`,
            editorSessionId: claimId,
            editorEditGeneration: 0,
            editorSnapshotTitle: draft.title,
            editorSnapshotContent: draft.content,
            preserveLeadingTitleHeading: true,
            reuseLabels: [],
          },
          keepAgentCallProvenance(
            withContentRecoverySaveContext({ ...ctx, caller: "frontend" }),
            ctx,
          ),
        );
        if ("conflict" in saved && saved.conflict === true) {
          const [winner] = await db
            .select()
            .from(schema.documents)
            .where(eq(schema.documents.id, args.documentId))
            .limit(1);
          if (
            winner?.title === draft.title &&
            winner.content === draft.content
          ) {
            await markClaimResolved();
            return {
              status: "resolved" as const,
              choice: args.choice,
              document: winner,
            };
          }
          await restoreClaimedDraft(draft);
          return {
            status: "document_conflict" as const,
            document: saved.document,
          };
        }
        const resultDocument = "document" in saved ? saved.document : saved;
        if (
          "preservationRequired" in saved ||
          "superseded" in saved ||
          ("bodyIntentOutcome" in saved &&
            saved.bodyIntentOutcome?.status === "displaced-preserved") ||
          resultDocument.title !== draft.title ||
          !("content" in resultDocument) ||
          resultDocument.content !== draft.content
        ) {
          await restoreClaimedDraft(draft);
          return {
            status: "document_conflict" as const,
            document: resultDocument,
          };
        }
        await markClaimResolved();
        return {
          status: "resolved" as const,
          choice: args.choice,
          document: saved,
        };
      } catch (error) {
        await restoreClaimedDraft(draft);
        throw error;
      }
    }

    // Takes the rejected typing out of the live copy with the choice. The choice
    // stands without that, so another write in between must not refuse it.
    const claimWithLiveCopy = async (editorClientId: number | undefined) => {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          return await withPreparedYDocMutation(
            args.documentId,
            undefined,
            async (lease) => {
              const state = await readSnapshotAdoptionState(args.documentId);
              const editors = await loadAwarenessRowsStrict(args.documentId);
              return claimExactDraft({
                lease,
                held: state?.adoptedBody ?? null,
                // The chooser's own editor, or one that said it closed and
                // isn't known to have been someone else's. An editor that
                // isn't listed can still be open, on a laptop that sleeps.
                mayTakeOut: (writer) => {
                  if (writer === editorClientId) return true;
                  const row = editors.find((some) => some.clientId === writer);
                  return (
                    row?.cleared === true &&
                    (row.actorEmail === null ||
                      row.actorEmail === userEmail.trim().toLowerCase())
                  );
                },
              });
            },
          );
        } catch (error) {
          if (!(error instanceof CollabBaseVersionConflictError)) throw error;
        }
      }
      return claimExactDraft();
    };

    if (args.choice === "use_saved") {
      const claimed =
        input.choice === "use_saved" &&
        !(await isLiveBodyWriterPage(args.documentId))
          ? await claimWithLiveCopy(input.editorClientId)
          : await claimExactDraft();
      if (claimed.status === "document_conflict") return claimed;
      if (claimed.status === "resolved")
        return { status: "resolved" as const, choice: args.choice };
      if (!claimed.acquired && !(await acquireClaim()))
        return { status: "resolved" as const, choice: args.choice };
      await markClaimResolved();
      return { status: "resolved" as const, choice: args.choice };
    }

    const claimed = await claimExactDraft();
    if (claimed.status === "document_conflict") return claimed;
    if (claimed.status === "resolved") {
      const existing = await findOwnedRecovery();
      if (!existing) conflict("The recovered copy could not be found.");
      return {
        status: "resolved" as const,
        choice: args.choice,
        document: existing,
        createdDocumentId: existing.id,
        urlPath: `/page/${existing.id}`,
      };
    }
    if (!claimed.acquired && !(await acquireClaim())) {
      const existing = await findOwnedRecovery();
      if (!existing) conflict("The recovered copy could not be found.");
      return {
        status: "resolved" as const,
        choice: args.choice,
        document: existing,
        createdDocumentId: existing.id,
        urlPath: `/page/${existing.id}`,
      };
    }
    const { draft } = claimed;
    const existingRecovery = await findExistingRecovery();
    if (existingRecovery) {
      await markClaimResolved();
      return {
        status: "resolved" as const,
        choice: args.choice,
        document: {
          id: existingRecovery.id,
          urlPath: `/page/${existingRecovery.id}`,
          title: existingRecovery.title,
          content: existingRecovery.content,
        },
        createdDocumentId: existingRecovery.id,
        urlPath: `/page/${existingRecovery.id}`,
      };
    }

    let created;
    try {
      try {
        created = await createDocument.run(
          {
            id: destinationId,
            title: draft.title,
            content: draft.content,
            preserveLeadingTitleHeading: true,
            reuseLabels: [],
          },
          withContentRecoverySaveContext({
            ...ctx,
            caller: ctx?.caller ?? "frontend",
          }),
        );
      } catch (error) {
        const existing = await findExistingRecovery();
        if (!existing) throw error;
        created = {
          id: existing.id,
          urlPath: `/page/${existing.id}`,
          title: existing.title,
          content: existing.content,
        };
      }
      await markClaimResolved();
      return {
        status: "resolved" as const,
        choice: args.choice,
        document: created,
        createdDocumentId: created.id,
        urlPath: `/page/${created.id}`,
      };
    } catch (error) {
      await restoreClaimedDraft(draft);
      throw error;
    }
  },
});
