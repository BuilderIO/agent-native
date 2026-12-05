import { ActionContractError } from "@agent-native/core";
import {
  type ActionRunContext,
  defineAction,
  fail,
} from "@agent-native/core/action";
import { writeAppState } from "@agent-native/core/application-state";
import { agentTouchDocument } from "@agent-native/core/collab";
import { getRequestUserEmail } from "@agent-native/core/server/request-context";
import { assertAccess, currentAccess } from "@agent-native/core/sharing";
import { track } from "@agent-native/core/tracking";
import {
  getGenerationCreativeContext,
  recordGenerationCreativeContext,
  replaceCreativeContextElementProvenance,
  validateGenerationCreativeContext,
} from "@agent-native/creative-context/server";
import type { CreativeContextReuseLabel } from "@agent-native/creative-context/types";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { markdownWithWikiLinks } from "../server/lib/agent-wiki-links.js";
import { syncAnalyticsChartCitations } from "../server/lib/analytics-chart-citations.js";
import {
  documentEditAttribution,
  requireDocumentRequestActor,
} from "../server/lib/document-attribution.js";
import {
  isUnsupportedBodyWriter,
  lockLegacyBodyWrites,
} from "../server/lib/document-body-revision.js";
import { documentChangeResource } from "../server/lib/document-change-resource.js";
import { recordDocumentHistoryTransition } from "../server/lib/document-history.js";
import { nextDocumentUpdatedAt } from "../server/lib/document-updated-at.js";
import { assertInteractiveHtmlBlocks } from "../server/lib/interactive-html-blocks.js";
import { isLiveBodyWriterPage } from "../server/lib/live-body-writer.js";
import { syncPageLinks } from "../server/lib/page-links.js";
import { syncPrivateMediaReferences } from "../server/lib/private-media-references.js";
import { assertNoNewlySharedVideoIds } from "../server/lib/video-block-ids.js";
import { CONTENT_LIVE_COPY_EDITS } from "../server/live-copy/binding.js";
import { drizzleOverExec } from "../server/live-copy/exec-db.js";
import {
  editContentLiveCopy,
  liveCopyBaseChanged,
  liveCopyWriteLeftPath,
  unrepresentableBodyError,
} from "../server/live-copy/write.js";
import { applyDocumentTextEdits } from "../shared/document-text-edits.js";
import { inspectNfmFidelity } from "../shared/nfm.js";
import {
  lockPrimaryBlocksFields,
  persistBlocksFieldIdentity,
} from "./_blocks-field-identity.js";
import {
  observeDocumentEditOutcome,
  recordContentSaveOutcome,
  type ContentSaveOutcomeDimensions,
} from "./_content-save-outcomes.js";
import {
  assertAgentsMayEditPageText,
  assertAgentsMayEditPagesText,
} from "./_document-agent-lock.js";
import {
  assertEditableDocument,
  mutateDocumentBody,
} from "./_document-edit-mutation.js";
import {
  assertLocalFolderAllowsPageEdit,
  assertSourceAllowsPageEdit,
} from "./_document-source.js";
import { editLinkedLocalDocumentThroughBrowser } from "./_linked-local-document-edit.js";
import {
  NFM_CONTAINER_SYNTAX,
  NFM_INTERACTIVE_HTML_SYNTAX,
} from "./_nfm-syntax.js";

interface TextEdit {
  find: string;
  replace: string;
}

const textEditsSchema = z.preprocess(
  (value) => {
    if (typeof value !== "string") return value;
    try {
      return JSON.parse(value);
    } catch (error) {
      throw new Error(
        `Invalid --edits JSON: ${error instanceof Error ? error.message : "Unable to parse JSON"}`,
      );
    }
  },
  z.array(
    z.object({
      find: z.string().min(1),
      replace: z.string().default(""),
    }),
  ),
);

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

const editDocumentSchema = z.object({
  id: z
    .string()
    .optional()
    .describe("Stable ID of the document to edit (required)."),
  baseRevision: z
    .string()
    .optional()
    .describe(
      "Opaque revision of the exact body being edited, from get-document, create-document or the previous edit's receipt.revisions.after. A receipt with outcome \"applied\" and readback.verified already confirms the saved body, so don't call get-document to check the edit; read the document again only after another outcome or an error.",
    ),
  idempotencyKey: z
    .string()
    .min(1)
    .max(200)
    .optional()
    .describe("Caller-generated stable key for one logical document edit."),
  find: z
    .string()
    .optional()
    .describe("Exact non-empty text to replace in single-edit mode."),
  replace: z
    .string()
    .optional()
    .describe(
      'Replacement text in single-edit mode; omit to delete the matched text (default: ""). ' +
        'NFM body: each line is a block; use <br> for hard breaks and <empty-block/> for empty paragraphs. Plain CommonMark blank lines are not preserved. No admonition/callout shorthand like "> [!TIP]" — use a <callout icon="💡"> block. ' +
        `${NFM_CONTAINER_SYNTAX} ${NFM_INTERACTIVE_HTML_SYNTAX}`,
    ),
  edits: textEditsSchema
    .optional()
    .describe(
      "JSON array of {find, replace} objects for a snapshot-stable batch; use instead of find/replace. Each replace is NFM, written as for replace.",
    ),
  initializeContent: z
    .string()
    .min(1)
    .refine((value) => value.trim().length > 0, {
      message: "initializeContent must contain non-whitespace content.",
    })
    .optional()
    .describe(
      "Exact NFM containing non-whitespace content, used only to initialize a literally empty document body; mutually exclusive with find, replace, and edits. Each line is a block; use <br> for hard breaks and <empty-block/> for empty paragraphs. " +
        NFM_CONTAINER_SYNTAX,
    ),
  wikiLinks: z
    .boolean()
    .optional()
    .default(false)
    .describe(
      "Write [[Page name]], [[Page name|label]] and [[Page name#Heading]] in each replace (or initializeContent) as links, as create-document's wikiLinks does: to the page in this workspace with that title, imported file name or alias, or else as a greyed link that connects once that page arrives. find is matched as written.",
    ),
  contextPackId: z
    .string()
    .optional()
    .describe("Exact Creative Context pack used for this edit."),
  contextModeOverride: z
    .literal("off")
    .optional()
    .describe(
      "Disable Creative Context for this edit only without changing the saved preference.",
    ),
  reuseLabels: z
    .array(reuseLabelSchema)
    .optional()
    .default([])
    .describe("Exact item versions that influenced this document edit."),
});

const externalEditDocumentSchema = editDocumentSchema.extend({
  id: z.string().min(1).describe("Stable ID of the document to edit."),
  baseRevision: z
    .string()
    .min(1)
    .describe(
      "Required. Opaque revision of the exact body being edited, from get-document, create-document or the previous edit's receipt.revisions.after. A receipt with outcome \"applied\" and readback.verified already confirms the saved body, so don't call get-document to check the edit; read the document again only after another outcome or an error.",
    ),
  idempotencyKey: z
    .string()
    .min(1)
    .max(200)
    .describe(
      "Required. Caller-generated stable key for one logical document edit.",
    ),
});

async function resolveEditCreativeContext(args: {
  documentId: string;
  contextPackId?: string;
  contextModeOverride?: "off";
  reuseLabels: CreativeContextReuseLabel[];
}) {
  const previousGeneration =
    args.contextModeOverride === "off"
      ? null
      : await getGenerationCreativeContext({
          appId: "content",
          artifactType: "document",
          artifactId: args.documentId,
        });
  if (
    !previousGeneration &&
    !args.contextPackId &&
    !args.contextModeOverride &&
    !args.reuseLabels.length
  ) {
    return undefined;
  }
  if (
    args.contextPackId !== undefined &&
    previousGeneration?.contextPackId &&
    args.contextPackId !== previousGeneration.contextPackId
  ) {
    throw new Error(
      "The document edit must preserve the document's creative-context pack",
    );
  }
  const requestedLabels: CreativeContextReuseLabel[] = args.reuseLabels.length
    ? args.reuseLabels
    : [
        {
          kind: "document",
          label: "Net-new document edit",
          dataRole: "untrusted-reference",
          elementId: args.documentId,
          influence: "generated",
        },
      ];
  const validated = await validateGenerationCreativeContext({
    contextPackId: args.contextPackId ?? previousGeneration?.contextPackId,
    contextPackSource:
      args.contextPackId === undefined ? "inherited" : "explicit",
    contextModeOverride: args.contextModeOverride,
    reuseLabels: requestedLabels,
    reuseLabelsSource: args.reuseLabels.length ? "explicit" : "inherited",
  });
  const elementProvenance = validated.reuseLabels.map((label) => ({
    elementId: args.documentId,
    influence: label.influence ?? ("reference-conditioned" as const),
    ...(label.itemId ? { itemId: label.itemId } : {}),
    ...(label.itemVersionId ? { itemVersionId: label.itemVersionId } : {}),
    label: label.label,
  }));
  const contextMode =
    validated.contextMode === "off"
      ? "off"
      : (previousGeneration?.contextMode ?? validated.contextMode);
  return {
    contextMode,
    contextPackId: validated.contextPackId,
    reuseLabels: validated.reuseLabels,
    elementProvenance:
      contextMode === "off"
        ? elementProvenance
        : replaceCreativeContextElementProvenance(
            previousGeneration?.elementProvenance ?? [],
            elementProvenance,
          ),
  };
}

/**
 * Writes an edit without a revision to a switched page through its live
 * copy. False when the page isn't switched, or left its live copy before
 * anything committed.
 */
async function editThroughLiveCopy(args: {
  id: string;
  expected: string;
  content: string;
  ctx: ActionRunContext | undefined;
  creativeContext: Awaited<ReturnType<typeof resolveEditCreativeContext>>;
}): Promise<boolean> {
  if (!(await isLiveBodyWriterPage(args.id))) return false;
  try {
    await editContentLiveCopy(args.id, {
      cause: { ctx: args.ctx, operation: "edit-document" },
      edit: CONTENT_LIVE_COPY_EDITS.replaceBody,
      input: { content: args.content, expected: args.expected },
      persist: async (tx, change) => {
        await assertAccess("document", args.id, "editor", {
          ...currentAccess(),
          transaction: tx,
        });
        if (!change.changed || !args.creativeContext) return;
        await recordGenerationCreativeContext(
          {
            appId: "content",
            artifactType: "document",
            artifactId: args.id,
            ...args.creativeContext,
          },
          { db: drizzleOverExec(tx) },
        );
      },
    });
    return true;
  } catch (error) {
    if (liveCopyBaseChanged(error)) {
      throw new ActionContractError(
        "The document changed before this edit could be written. Read it again and retry.",
        { errorCode: "DOCUMENT_REVISION_CONFLICT", statusCode: 409 },
      );
    }
    if (liveCopyWriteLeftPath(error)) return false;
    throw unrepresentableBodyError(error) ?? error;
  }
}

export default defineAction({
  description:
    "Edit an existing document's NFM with exact search-and-replace operations, or initialize a literally empty body with initializeContent. NFM uses one block per line, <br> for hard breaks (text between backticks is literal), and <empty-block/> for empty paragraphs; plain CommonMark blank lines are not preserved. Every find string must match exactly once in the immutable base. Pass baseRevision and a caller-generated idempotencyKey; an applied receipt needs no readback.",
  deferLoading: false,
  mcpTool: true,
  agentInputSchema: externalEditDocumentSchema,
  schema: editDocumentSchema,
  http: false,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: false,
  },
  changeResource: (input) => documentChangeResource(input.id),
  run: observeDocumentEditOutcome(async (args, ctx, measurement) => {
    const countOutcome = (
      outcome: ContentSaveOutcomeDimensions["outcome"],
      historyEffect: ContentSaveOutcomeDimensions["history_effect"],
      reasonCode?: string,
    ) => {
      measurement.settled = true;
      recordContentSaveOutcome("edit_document", {
        outcome,
        origin: "agent",
        stale_base: "unknown",
        history_effect: historyEffect,
        reason_code: reasonCode,
      });
    };
    const id = args.id;
    if (!id)
      fail("--id is required", { errorCode: "action_invalid_parameters" });
    const actor = requireDocumentRequestActor(ctx);

    const isAgentCaller =
      ctx?.caller === "tool" || ctx?.caller === "mcp" || ctx?.caller === "a2a";

    let edits: TextEdit[] = [];
    const initializesBody = args.initializeContent !== undefined;

    if (
      initializesBody &&
      (args.find !== undefined ||
        args.replace !== undefined ||
        args.edits !== undefined)
    ) {
      throw new ActionContractError(
        "initializeContent is mutually exclusive with find, replace, and edits.",
        { errorCode: "DOCUMENT_EDIT_MODE_CONFLICT", statusCode: 400 },
      );
    }

    if (initializesBody) {
      edits = [];
    } else if (Array.isArray(args.edits)) {
      edits = args.edits;
    } else if (args.edits !== undefined) {
      throw new Error("--edits must be a JSON array");
    } else if (args.find !== undefined) {
      if (!args.find) throw new Error("--find cannot be empty");
      edits = [{ find: args.find, replace: args.replace ?? "" }];
    } else {
      throw new ActionContractError(
        "One of initializeContent, find, or edits is required.",
        { errorCode: "DOCUMENT_EDIT_MODE_REQUIRED", statusCode: 400 },
      );
    }

    const access = await assertAccess("document", id, "editor");
    const existing = access.resource;
    assertSourceAllowsPageEdit(existing);
    const requested = initializesBody
      ? { initializeContent: args.initializeContent }
      : { edits };
    let initializeContent = args.initializeContent;
    if (args.wikiLinks) {
      const texts =
        initializeContent !== undefined
          ? [initializeContent]
          : edits.map((edit) => edit.replace);
      const linked = await markdownWithWikiLinks(
        getDb(),
        typeof existing.spaceId === "string" ? existing.spaceId : null,
        texts,
      );
      if (initializeContent !== undefined) {
        initializeContent = linked[0] ?? initializeContent;
      } else {
        edits = edits.map((edit, index) => ({
          ...edit,
          replace: linked[index] ?? edit.replace,
        }));
      }
    }
    const isExternalCaller =
      ctx?.caller === "tool" ||
      ctx?.caller === "mcp" ||
      ctx?.caller === "webmcp" ||
      ctx?.caller === "a2a";
    const suppliesRevisionProtocol =
      args.baseRevision !== undefined || args.idempotencyKey !== undefined;
    const usesRevisionProtocol =
      isExternalCaller || initializesBody || suppliesRevisionProtocol;
    if (usesRevisionProtocol) {
      if (!args.baseRevision || !args.idempotencyKey) {
        throw new ActionContractError(
          "External document edits require baseRevision and idempotencyKey from get-document.",
          { errorCode: "DOCUMENT_EDIT_PROTOCOL_REQUIRED", statusCode: 400 },
        );
      }
      if (!ctx) {
        throw new ActionContractError(
          "Revisioned document edits require an authenticated caller context.",
          { errorCode: "CALLER_SCOPE_REQUIRED", statusCode: 401 },
        );
      }
      const isLinkedLocalSource =
        existing.sourceMode === "local-files" &&
        existing.sourceKind !== "folder" &&
        Boolean(existing.sourcePath) &&
        !id.startsWith("local-file:") &&
        !id.startsWith("local-folder:");
      if (isLinkedLocalSource) {
        await assertLocalFolderAllowsPageEdit(existing);
        throw new ActionContractError(
          "Revisioned external edits are unavailable for linked-local documents because the source-file write cannot share the SQL receipt transaction.",
          {
            errorCode: "LINKED_LOCAL_REVISION_PROTOCOL_UNAVAILABLE",
            statusCode: 409,
          },
        );
      }
      const mutation = initializesBody
        ? { initializeContent: initializeContent as string }
        : { edits };
      measurement.settled = true;
      const result = await mutateDocumentBody({
        documentId: id,
        baseRevision: args.baseRevision,
        idempotencyKey: args.idempotencyKey,
        ...mutation,
        ...(args.wikiLinks
          ? { requestDigest: { wikiLinks: true, ...requested } }
          : {}),
        creativeContextDigest: {
          contextPackId: args.contextPackId ?? null,
          contextModeOverride: args.contextModeOverride ?? null,
          reuseLabels: args.reuseLabels,
        },
        resolveCreativeContext: () =>
          resolveEditCreativeContext({
            documentId: id,
            contextPackId: args.contextPackId,
            contextModeOverride: args.contextModeOverride,
            reuseLabels: args.reuseLabels,
          }),
        ctx,
      });
      await writeAppState("refresh-signal", { ts: Date.now() });
      if (isAgentCaller) {
        try {
          agentTouchDocument(id, {
            edit: {
              descriptor: {
                kind: "text",
                quote:
                  args.initializeContent?.slice(0, 80) ??
                  edits?.[0]?.replace.slice(0, 80) ??
                  "",
              },
              label: existing.title || undefined,
            },
          });
        } catch (error) {
          console.error("edit-document: agent presence publish failed", error);
        }
      }
      if (isAgentCaller && result.applied > 0) {
        track(
          "ai_refine_used",
          {
            app_name: "content",
            template_name: "content",
            output_id: id,
            output_type: "document",
            edit_count: result.applied,
            refine_type: initializesBody ? "full_update" : "exact_replace",
          },
          ctx,
        );
      }
      return result;
    }

    assertEditableDocument(existing);
    assertAgentsMayEditPageText(existing, ctx);
    const applied = applyDocumentTextEdits(existing.content ?? "", edits);
    let { content } = applied;
    const { results, changeCount } = applied;

    if (changeCount === 0) {
      countOutcome(
        edits.length === 0 ? "unchanged" : "refusal",
        "none",
        edits.length === 0 ? undefined : "EDIT_MATCH_MISSING",
      );
      return { applied: 0, total: edits.length, results };
    }
    assertNoNewlySharedVideoIds(existing.content, content);
    assertInteractiveHtmlBlocks(ctx, existing.content, content);

    let linkedLocalPersistence:
      | {
          status:
            | "persisted"
            | "source-persisted/readback-pending"
            | "source-persisted/history-pending";
          path: string;
          runtime: "browser" | "desktop";
        }
      | undefined;
    let linkedLocalHistoryReconciliation = false;
    let linkedLocalReconciliationDocument:
      | {
          title: string;
          description: string;
          parentId: string | null;
          icon: string | null;
          position: number;
          isFavorite: boolean;
          hideFromSearch: boolean;
          visibility: "private" | "org" | "public";
        }
      | undefined;

    const creativeContext = await resolveEditCreativeContext({
      documentId: id,
      contextPackId: args.contextPackId,
      contextModeOverride: args.contextModeOverride,
      reuseLabels: args.reuseLabels,
    });

    const isLinkedLocalSource =
      existing.sourceMode === "local-files" &&
      existing.sourceKind !== "folder" &&
      Boolean(existing.sourcePath) &&
      !id.startsWith("local-file:") &&
      !id.startsWith("local-folder:");
    if (isLinkedLocalSource) {
      const ownerEmail = getRequestUserEmail();
      if (!ownerEmail) {
        countOutcome("refusal", "none", "local_source_unavailable");
        return {
          applied: 0,
          total: edits.length,
          results,
          persistence: "unavailable",
          error:
            "No authenticated user is available for the local source write.",
        };
      }
      const receipt = await editLinkedLocalDocumentThroughBrowser({
        ownerEmail,
        documentId: id,
        expectedContent: existing.content ?? "",
        expectedTitle: existing.title,
        expectedDescription: existing.description ?? "",
        expectedMetadata: JSON.stringify({
          parentId: existing.parentId,
          icon: existing.icon,
          position: existing.position,
          isFavorite: Boolean(existing.isFavorite),
          hideFromSearch: Boolean(existing.hideFromSearch),
          visibility: existing.visibility,
        }),
        expectedResultContent: applied.content,
        edits,
      });
      if (receipt.status === "source-persisted/history-pending") {
        linkedLocalHistoryReconciliation = true;
        linkedLocalReconciliationDocument = {
          title: receipt.title,
          description: receipt.description,
          ...receipt.metadata,
          visibility: existing.visibility,
        };
      }
      if (
        receipt.status !== "persisted" &&
        receipt.status !== "source-persisted/history-pending" &&
        receipt.status !== "source-persisted/readback-pending"
      ) {
        countOutcome("refusal", "none", "local_source_refused");
        if (receipt.status === "unavailable") {
          await assertLocalFolderAllowsPageEdit(existing);
        }
        return {
          applied: 0,
          total: edits.length,
          results,
          persistence: receipt.status,
          error: receipt.error,
        };
      }
      content = receipt.content;
      linkedLocalPersistence = {
        status: receipt.status,
        path: receipt.path,
        runtime: receipt.runtime,
      };
    }

    if (
      !isLinkedLocalSource &&
      (await editThroughLiveCopy({
        id,
        expected: existing.content ?? "",
        content,
        ctx,
        creativeContext,
      }))
    ) {
      countOutcome("applied", "transition");
      await writeAppState("refresh-signal", { ts: Date.now() });
      return {
        applied: changeCount,
        total: edits.length,
        results,
        contentFidelity: inspectNfmFidelity(content),
        ...(creativeContext
          ? {
              contextMode: creativeContext.contextMode,
              contextPackId: creativeContext.contextPackId,
              reuseLabels: creativeContext.reuseLabels,
            }
          : {}),
      };
    }

    const db = getDb();
    const now = nextDocumentUpdatedAt(existing.updatedAt);
    try {
      await db.transaction(async (tx: any) => {
        const primaryBlocksFields = await lockPrimaryBlocksFields(tx, id);
        // The page may have switched since its write path was checked.
        await lockLegacyBodyWrites(tx, [id], {
          operation: "edit-document",
          routed: !isLinkedLocalSource,
          content: null,
        });
        // A linked file has already taken the edit, so its page follows it.
        if (!isLinkedLocalSource) {
          await assertAgentsMayEditPagesText(tx, [id], ctx);
        }
        const mirrored = await tx
          .update(schema.documents)
          .set({
            content,
            bodyRevision: existing.bodyRevision + 1,
            ...documentEditAttribution(actor),
            updatedAt: now,
            ...(linkedLocalReconciliationDocument ?? {}),
          })
          .where(
            and(
              eq(schema.documents.id, id),
              eq(schema.documents.updatedAt, existing.updatedAt),
              isNull(schema.documents.trashedAt),
            ),
          )
          .returning({ id: schema.documents.id });
        if (mirrored.length !== 1) {
          const [current] = await tx
            .select()
            .from(schema.documents)
            .where(eq(schema.documents.id, id));
          assertEditableDocument(current);
          throw new ActionContractError(
            "The document changed before this edit could be written. Read it again and retry.",
            { errorCode: "DOCUMENT_REVISION_CONFLICT", statusCode: 409 },
          );
        }
        await syncPrivateMediaReferences(
          tx as unknown as ReturnType<typeof getDb>,
          { documentId: id, after: content, userEmail: actor },
        );
        await syncAnalyticsChartCitations(
          tx as unknown as ReturnType<typeof getDb>,
          { documentId: id, before: existing.content ?? "", after: content },
        );
        await syncPageLinks(tx as unknown as ReturnType<typeof getDb>, {
          documentId: id,
          before: existing.content ?? "",
          after: content,
        });
        for (const field of primaryBlocksFields) {
          await persistBlocksFieldIdentity({
            db: tx as unknown as ReturnType<typeof getDb>,
            ownerEmail: field.ownerEmail,
            documentId: id,
            propertyId: field.propertyId,
            previousMarkdown: existing.content ?? "",
            markdown: content,
            now,
          });
        }
        await recordDocumentHistoryTransition({
          db: tx as unknown as ReturnType<typeof getDb>,
          ownerEmail: existing.ownerEmail as string,
          documentId: id,
          before: {
            title: existing.title,
            content: existing.content ?? "",
          },
          after: { title: existing.title, content },
          cause: { ctx, operation: "edit-document" },
          now,
        });
        if (creativeContext) {
          await recordGenerationCreativeContext(
            {
              appId: "content",
              artifactType: "document",
              artifactId: id,
              ...creativeContext,
            },
            { db: tx },
          );
        }
      });
    } catch (error) {
      if (!linkedLocalPersistence) throw error;
      if (isUnsupportedBodyWriter(error)) {
        // The page left its file and took its live copy while the file took
        // the edit, so the file has it and the page doesn't.
        throw new ActionContractError(
          `Wrote this edit to local file ${linkedLocalPersistence.path}, but page ${id} now takes body writes through its live copy, so the page doesn't have it.`,
          {
            errorCode: error.errorCode,
            statusCode: 409,
            details: {
              documentId: id,
              operation: "edit-document",
              sourcePath: linkedLocalPersistence.path,
            },
          },
        );
      }
      countOutcome("applied", "none", "source_persisted_history_pending");
      return {
        applied: changeCount,
        total: edits.length,
        results,
        persistence: "source-persisted/history-pending",
        path: linkedLocalPersistence.path,
        error:
          error instanceof Error
            ? error.message
            : "The local file changed, but Content history was not updated.",
      };
    }

    if (linkedLocalHistoryReconciliation) {
      countOutcome(
        "refusal",
        "transition",
        "source_persisted_history_reconciled",
      );
      return {
        applied: 0,
        total: edits.length,
        results,
        persistence: "source-persisted/history-reconciled",
        path: linkedLocalPersistence?.path,
        error:
          "The source changed during verification. Content history was reconciled to the physical file, but the requested agent edit was not confirmed.",
      };
    }

    countOutcome(
      "applied",
      "transition",
      linkedLocalPersistence?.status === "source-persisted/readback-pending"
        ? "local_source_readback_pending"
        : undefined,
    );

    if (isAgentCaller) {
      try {
        const firstChange = edits.find((edit) => edit.replace)?.replace;
        agentTouchDocument(id, {
          edit: {
            descriptor: {
              kind: "text",
              quote: (firstChange ?? edits[0]?.find ?? "").slice(0, 80),
            },
            label: existing.title || undefined,
          },
        });
      } catch (error) {
        console.error("edit-document: agent presence publish failed", error);
      }
    }

    await writeAppState("refresh-signal", { ts: Date.now() });

    if (isAgentCaller && changeCount > 0) {
      track(
        "ai_refine_used",
        {
          app_name: "content",
          template_name: "content",
          output_id: id,
          output_type: "document",
          edit_count: changeCount,
          refine_type: "exact_replace",
        },
        ctx,
      );
    }

    return {
      applied: changeCount,
      total: edits.length,
      results,
      ...(linkedLocalPersistence
        ? {
            persistence: linkedLocalPersistence.status,
            path: linkedLocalPersistence.path,
            runtime: linkedLocalPersistence.runtime,
          }
        : {}),
      contentFidelity: inspectNfmFidelity(content),
      ...(creativeContext
        ? {
            contextMode: creativeContext.contextMode,
            contextPackId: creativeContext.contextPackId,
            reuseLabels: creativeContext.reuseLabels,
          }
        : {}),
    };
  }),
});
