import {
  ActionContractError,
  defineAction,
  embedApp,
} from "@agent-native/core";
import type { ActionRunContext } from "@agent-native/core/action";
import { writeAppState } from "@agent-native/core/application-state";
import { buildDeepLink } from "@agent-native/core/server";
import {
  getRequestOrgId,
  getRequestUserEmail,
} from "@agent-native/core/server/request-context";
import {
  accessFilter,
  assertAccess,
  currentAccess,
  ForbiddenError,
  type ShareRole,
} from "@agent-native/core/sharing";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import {
  documentCreationAttribution,
  documentEditAttribution,
  requireDocumentRequestActor,
} from "../server/lib/document-attribution.js";
import {
  lockDocumentMetadataDatabase,
  nextDocumentMetadataUpdatedAt,
} from "../server/lib/document-metadata-updated-at.js";
import type {
  ContentDatabaseResponse,
  ContentDatabaseResponsePayload,
  CreateDatabaseRequest,
} from "../shared/api.js";
import { ensureDocumentFilesMembership } from "./_content-files.js";
import { resolveContentSpaceAccess } from "./_content-space-access.js";
import { resolveProvisionedContentSpaceAccess } from "./_content-space-target.js";
import {
  organizationContentSpaceId,
  personalContentSpaceId,
  provisionContentSpaces,
} from "./_content-spaces.js";
import { loadContext } from "./_database-row-mutation.js";
import {
  assertSetupAccess,
  claimSetupIntent,
  finishSetupIntent,
  replaySetupIntent,
  setupError,
  setupAuditSummary,
} from "./_database-setup-mutation.js";
import {
  contentDatabaseResponseForCaller,
  getContentDatabaseResponse,
} from "./_database-utils.js";
import { assertAgentsMayEditPageText } from "./_document-agent-lock.js";
import {
  documentsPositionScope,
  nextAppendPosition,
  withPositionLock,
} from "./_position-utils.js";
import {
  defaultDatabaseViewConfig,
  nanoid,
  seedDefaultBlocksField,
  serializeDatabaseViewConfig,
} from "./_property-utils.js";
import { lockParentOfNewPage } from "./_row-lock-order.js";

const createContentDatabaseSchema = z
  .object({
    idempotencyKey: z
      .string()
      .min(1)
      .max(200)
      .optional()
      .describe("Intent key for reliable creation in an exact space"),
    documentId: z
      .string()
      .optional()
      .describe("Existing document to convert into a collection page"),
    newDocumentId: z
      .string()
      .optional()
      .describe("Caller-provided document ID for a new collection page"),
    spaceId: z
      .string()
      .optional()
      .describe("Content space for a new top-level collection"),
    parentId: z
      .string()
      .nullish()
      .describe("Parent document for a new collection page"),
    title: z.string().optional().describe("Collection title"),
    description: z
      .string()
      .optional()
      .describe("Stable guidance describing what belongs in this collection"),
  })
  .strict();

const createDatabaseAgentSchema = z
  .object({
    spaceId: z
      .string()
      .min(1)
      .describe("Exact authorized Content space ID from list-content-spaces"),
    title: z
      .string()
      .trim()
      .min(1)
      .max(500)
      .describe("Name of the new ordinary collection"),
    description: z
      .string()
      .max(10000)
      .optional()
      .describe("Guidance describing what belongs in this collection"),
    parentId: z
      .string()
      .min(1)
      .optional()
      .describe("Optional editable parent Page in the same exact space"),
    idempotencyKey: z
      .string()
      .min(1)
      .max(200)
      .describe(
        "Unique creation intent; reuse unchanged after a lost response",
      ),
  })
  .strict();

const createDatabaseReliableSchema = createDatabaseAgentSchema.extend({
  newDocumentId: z.string().min(1).optional(),
  parentId: z.string().min(1).nullish(),
});

const createDatabaseInputSchema = createContentDatabaseSchema.superRefine(
  (args, context) => {
    if (args.idempotencyKey === undefined) return;
    const reliable = createDatabaseReliableSchema.safeParse(args);
    for (const issue of reliable.error?.issues ?? []) {
      context.addIssue({
        code: "custom",
        path: issue.path,
        message: issue.message,
      });
    }
  },
);

export default defineAction({
  description:
    "Create one ordinary Content collection in an exact authorized space with a default table and verified receipt. Retry a lost response with the same payload and idempotency key.",
  mcpTool: true,
  agentInputSchema: createDatabaseAgentSchema,
  audit: {
    recordInputs: false,
    target: (_args, result) => ({
      type: "content-database",
      id: (result as ContentDatabaseResponsePayload).database.id,
      visibility: "private",
    }),
    summary: (_args, result) =>
      setupAuditSummary(result, "Created Content database"),
  },
  schema: createDatabaseInputSchema,
  mcpApp: {
    structuredContent: true,
    compactCatalog: true,
    resource: embedApp({
      title: "Open database",
      description: "Open the collection page in the Content app.",
      iframeTitle: "Agent-Native Content",
      openLabel: "Open in Content",
      height: 900,
    }),
  },
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  run: async (args, context) => {
    if (context?.caller === "mcp") createDatabaseAgentSchema.parse(args);
    if (args.idempotencyKey !== undefined)
      return contentDatabaseResponseForCaller(
        await createReliableDatabase(createDatabaseReliableSchema.parse(args)),
        context,
      );
    const result = await createContentDatabaseCore(args, { ctx: context });
    await writeAppState("refresh-signal", { ts: Date.now() });
    return contentDatabaseResponseForCaller(result, context);
  },
  link: ({ result }) => {
    const documentId = (result as { database?: { documentId?: string } } | null)
      ?.database?.documentId;
    if (!documentId) return null;
    return {
      url: buildDeepLink({
        app: "content",
        view: "editor",
        params: { documentId },
      }),
      label: "Open database",
      view: "editor",
    };
  },
});

async function createReliableDatabase(
  args: z.infer<typeof createDatabaseReliableSchema>,
) {
  await resolveContentSpaceAccess(args.spaceId, "contributor");
  if (args.parentId) await assertAccess("document", args.parentId, "editor");
  const result = await getDb().transaction(async (transaction) => {
    const tx = transaction as unknown as ReturnType<typeof getDb>;
    await resolveContentSpaceAccess(args.spaceId, "contributor", { db: tx });
    const claim = await claimSetupIntent(
      tx,
      "create-content-database",
      args.spaceId,
      args.idempotencyKey,
      args,
    );
    const replay = replaySetupIntent<{
      databaseId: string;
      defaultViewId: string;
    }>(claim, { spaceId: args.spaceId });
    if (replay) {
      await assertSetupAccess(tx, replay.receipt.target);
      const context = await loadContext(
        replay.receipt.target,
        "editor",
        tx,
        true,
        true,
      );
      if (context.database.deletedAt)
        setupError(
          "DATABASE_TRASHED",
          "The original database was created and is now in Trash. Restore it instead of retrying creation.",
        );
      return replay;
    }
    const databaseId = await createContentDatabaseRecord(args, {
      db: tx,
      spaceId: args.spaceId,
    });
    const [database] = await tx
      .select()
      .from(schema.contentDatabases)
      .where(eq(schema.contentDatabases.id, databaseId));
    if (!database)
      setupError(
        "READBACK_UNAVAILABLE",
        "The new database could not be verified; creation was rolled back.",
      );
    const target = {
      spaceId: args.spaceId,
      databaseId,
      databaseDocumentId: database.documentId,
    };
    const after = await loadContext(target, "editor", tx, true);
    return finishSetupIntent(tx, claim, target, null, after, {
      outcome: "created",
      viewId: "default",
      value: { databaseId, defaultViewId: "default" },
    });
  });
  try {
    const response = await getContentDatabaseResponse(result.value.databaseId);
    await writeAppState("refresh-signal", { ts: Date.now() });
    return {
      ...response,
      receipt: result.receipt,
      defaultViewId: result.value.defaultViewId,
    };
  } catch {
    setupError(
      "READBACK_UNAVAILABLE",
      `Database creation committed (receipt ${result.receipt.receiptId}), but its response is unavailable. Retry the same input and idempotency key; do not create another database.`,
      503,
    );
  }
}

export async function createContentDatabaseCore(
  args: CreateDatabaseRequest,
  options: Pick<
    NonNullable<Parameters<typeof createContentDatabaseRecord>[1]>,
    "db" | "ctx"
  > = {},
): Promise<ContentDatabaseResponse> {
  if (args.documentId && args.newDocumentId) {
    throw new Error("documentId and newDocumentId cannot both be provided");
  }
  if (args.newDocumentId !== undefined && !args.newDocumentId.trim()) {
    throw new Error("newDocumentId cannot be empty");
  }
  const db = options.db ?? getDb();
  const resolvedSpaceId = await resolveContentDatabaseSpace(args, db);
  let databaseId: string | null = null;
  if (options.db) {
    databaseId = await createContentDatabaseRecord(args, {
      db,
      spaceId: resolvedSpaceId,
      ctx: options.ctx,
    });
  } else {
    await db.transaction(async (tx: any) => {
      databaseId = await createContentDatabaseRecord(args, {
        db: tx,
        spaceId: resolvedSpaceId,
        ctx: options.ctx,
      });
    });
  }
  if (!databaseId) throw new Error("Content database was not created");
  return getContentDatabaseResponse(databaseId);
}

async function healLegacyDocumentSpace(db: any, resource: any) {
  const provisioned = await provisionContentSpaces(db, resource.ownerEmail);
  const spaceId = resource.orgId
    ? organizationContentSpaceId(resource.orgId)
    : provisioned.personalSpaceId;
  const [space] = await db
    .select({ id: schema.contentSpaces.id })
    .from(schema.contentSpaces)
    .where(eq(schema.contentSpaces.id, spaceId));
  if (!space) {
    throw new Error(`Unable to resolve a Content space for "${resource.id}"`);
  }
  const now = new Date().toISOString();
  await db
    .update(schema.documents)
    .set({ spaceId, updatedAt: now })
    .where(eq(schema.documents.id, resource.id));
  await ensureDocumentFilesMembership(db, resource.id, now);
  return spaceId;
}

export async function resolveContentDatabaseSpace(
  args: CreateDatabaseRequest,
  db: any,
): Promise<string> {
  if (args.documentId) {
    const access = await assertAccess("document", args.documentId, "editor");
    const spaceId =
      (access.resource.spaceId as string | null) ??
      (await healLegacyDocumentSpace(db, access.resource));
    if (args.spaceId && args.spaceId !== spaceId) {
      throw new Error(
        "A converted database must keep its document Content space",
      );
    }
    return spaceId;
  }
  if (args.parentId) {
    const access = await assertAccess("document", args.parentId, "editor");
    const spaceId =
      (access.resource.spaceId as string | null) ??
      (await healLegacyDocumentSpace(db, access.resource));
    if (args.spaceId && args.spaceId !== spaceId) {
      throw new Error("Nested databases must use their parent Content space");
    }
    return spaceId;
  }
  const userEmail = getRequestUserEmail();
  if (!userEmail) throw new Error("no authenticated user");
  const spaceId = args.spaceId ?? personalContentSpaceId(userEmail);
  await resolveProvisionedContentSpaceAccess({
    db,
    userEmail,
    spaceId,
    requiredRole: "contributor",
  });
  return spaceId;
}

async function assertDocumentEditorAccess(db: any, documentId: string) {
  const [document] = await db
    .select()
    .from(schema.documents)
    .where(
      and(
        eq(schema.documents.id, documentId),
        accessFilter(
          schema.documents,
          schema.documentShares,
          currentAccess(),
          "editor",
        ),
      ),
    );
  if (!document) {
    throw new ForbiddenError(`No editor access to document ${documentId}`);
  }
  return document;
}

export async function createContentDatabaseRecord(
  args: CreateDatabaseRequest,
  options: {
    db?: any;
    spaceId?: string;
    resolveSpaceAccess?: typeof resolveContentSpaceAccess;
    ctx?: ActionRunContext;
  } = {},
): Promise<string> {
  const db = options.db ?? getDb();
  let now = new Date().toISOString();
  const actor = requireDocumentRequestActor();
  let title = args.title?.trim() || "";

  let documentId = args.documentId;
  let ownerEmail = getRequestUserEmail();
  if (!ownerEmail) throw new Error("no authenticated user");
  let orgId = getRequestOrgId() ?? null;
  let spaceId = options.spaceId ?? null;
  let inheritedShares: Array<{
    principalType: "user" | "group" | "org";
    principalId: string;
    role: ShareRole;
  }> = [];

  if (documentId) {
    const preflight = await assertDocumentEditorAccess(db, documentId);
    const lockedDatabaseId = await lockDocumentMetadataDatabase({
      db,
      documentId,
      ownerEmail: preflight.ownerEmail,
    });
    await db
      .select({ id: schema.documents.id })
      .from(schema.documents)
      .where(
        and(
          eq(schema.documents.id, documentId),
          eq(schema.documents.ownerEmail, preflight.ownerEmail),
        ),
      )
      .for("update");
    const document = await assertDocumentEditorAccess(db, documentId);
    if (
      document.ownerEmail !== preflight.ownerEmail ||
      document.spaceId !== preflight.spaceId
    ) {
      throw new ActionContractError(
        "The document's conversion scope changed. Read it again and retry.",
        { errorCode: "DOCUMENT_CONVERSION_SCOPE_CHANGED", statusCode: 409 },
      );
    }
    now = await nextDocumentMetadataUpdatedAt({
      db,
      documentId,
      ownerEmail: document.ownerEmail,
      currentUpdatedAt: document.updatedAt,
      lockedDatabaseId,
    });
    ownerEmail = document.ownerEmail as string;
    orgId = (document.orgId as string | null) ?? null;
    spaceId = (document.spaceId as string | null) ?? spaceId;
    if (!spaceId) {
      throw new Error(`Document "${documentId}" has no Content space`);
    }
    if (args.spaceId && args.spaceId !== spaceId) {
      throw new Error(
        "A converted database must keep its document Content space",
      );
    }
    title = databaseTitleForPage(title, document.title);

    const [existing] = await db
      .select()
      .from(schema.contentDatabases)
      .where(eq(schema.contentDatabases.documentId, documentId));
    if (existing) {
      if (existing.spaceId !== spaceId) {
        await db
          .update(schema.contentDatabases)
          .set({ spaceId, updatedAt: now })
          .where(eq(schema.contentDatabases.id, existing.id));
      }
      await ensureDocumentFilesMembership(db, documentId, now, {
        userEmail: getRequestUserEmail(),
        orgId: orgId ?? undefined,
      });
      return existing.id;
    }

    // Turning the page into a collection changes the page itself, title or not.
    assertAgentsMayEditPageText(document, options.ctx);
    const fillsTitle =
      title && title !== document.title && !document.title.trim();
    if (fillsTitle) {
      await db
        .update(schema.documents)
        .set({ title, updatedAt: now, ...documentEditAttribution(actor) })
        .where(eq(schema.documents.id, documentId));
    }
    if (args.description !== undefined) {
      await db
        .update(schema.documents)
        .set({
          description: args.description.trim(),
          updatedAt: now,
          ...documentEditAttribution(actor),
        })
        .where(eq(schema.documents.id, documentId));
    }
  } else {
    title = databaseTitleForPage(title);
    const parentId = args.parentId || null;
    let visibility: "private" | "org" | "public" = "private";
    let hideFromSearch = 0;
    let parentScope: Parameters<typeof lockParentOfNewPage>[2] | null = null;

    if (parentId) {
      const parent = await assertDocumentEditorAccess(db, parentId);
      ownerEmail = parent.ownerEmail as string;
      orgId = (parent.orgId as string | null) ?? null;
      spaceId = (parent.spaceId as string | null) ?? spaceId;
      if (!spaceId) {
        throw new Error(`Parent document "${parentId}" has no Content space`);
      }
      if (args.spaceId && args.spaceId !== spaceId) {
        throw new Error("Nested databases must use their parent Content space");
      }
      visibility = parent.visibility ?? "private";
      hideFromSearch = parent.hideFromSearch ?? 0;
      parentScope = {
        ownerEmail: parent.ownerEmail,
        spaceId: parent.spaceId ?? null,
        orgId,
        visibility: parent.visibility,
      };
      inheritedShares = await db
        .select({
          principalType: schema.documentShares.principalType,
          principalId: schema.documentShares.principalId,
          role: schema.documentShares.role,
        })
        .from(schema.documentShares)
        .where(eq(schema.documentShares.resourceId, parentId));
    } else {
      if (!spaceId) {
        throw new Error(
          "A top-level database requires a resolved Content space",
        );
      }
      const spaceAccess = await (
        options.resolveSpaceAccess ?? resolveContentSpaceAccess
      )(spaceId, "contributor", { db });
      if (spaceAccess.space.id !== spaceId) {
        throw new Error("Resolved Content space does not match the request");
      }
      ownerEmail = getRequestUserEmail() ?? ownerEmail;
      orgId = spaceAccess.space.orgId;
      visibility = orgId ? "org" : "private";
    }

    documentId = args.newDocumentId ?? nanoid();
    const resolvedOwnerEmail = ownerEmail;
    await withPositionLock(
      documentsPositionScope(resolvedOwnerEmail, parentId),
      async () => {
        const [maxPos] = await db
          .select({ max: sql<unknown>`COALESCE(MAX(position), -1)` })
          .from(schema.documents)
          .where(
            parentId
              ? and(
                  eq(schema.documents.ownerEmail, resolvedOwnerEmail),
                  eq(schema.documents.parentId, parentId),
                )
              : and(
                  eq(schema.documents.ownerEmail, resolvedOwnerEmail),
                  sql`parent_id IS NULL`,
                ),
          );

        await db.insert(schema.documents).values({
          id: documentId!,
          spaceId,
          ownerEmail: resolvedOwnerEmail,
          orgId,
          parentId,
          title,
          content: "",
          description: args.description?.trim() ?? "",
          icon: null,
          position: nextAppendPosition(maxPos?.max),
          isFavorite: 0,
          hideFromSearch,
          visibility,
          ...documentCreationAttribution(actor),
          createdAt: now,
          updatedAt: now,
        });
      },
    );

    if (inheritedShares.length > 0) {
      await db.insert(schema.documentShares).values(
        inheritedShares.map((share) => ({
          id: nanoid(),
          resourceId: documentId!,
          principalType: share.principalType,
          principalId: share.principalId,
          role: share.role,
          createdBy: getRequestUserEmail() ?? ownerEmail ?? "",
          createdAt: now,
        })),
      );
    }
    if (parentId && parentScope) {
      await lockParentOfNewPage(db, parentId, parentScope);
    }
  }

  const databaseId = nanoid();
  await db.insert(schema.contentDatabases).values({
    id: databaseId,
    spaceId,
    ownerEmail,
    orgId,
    documentId,
    title,
    createdAt: now,
    updatedAt: now,
  });

  const primaryBlocksPropertyId = await seedDefaultBlocksField({
    databaseId,
    ownerEmail,
    orgId,
    now,
    db,
  });
  if (primaryBlocksPropertyId) {
    await db
      .update(schema.contentDatabases)
      .set({
        viewConfigJson: serializeDatabaseViewConfig(
          defaultDatabaseViewConfig("table", {
            hiddenPropertyIds: [primaryBlocksPropertyId],
          }),
        ),
      })
      .where(eq(schema.contentDatabases.id, databaseId));
  }
  await ensureDocumentFilesMembership(db, documentId, now, {
    userEmail: getRequestUserEmail(),
    orgId: orgId ?? undefined,
  });

  return databaseId;
}

export function databaseTitleForPage(
  requestedTitle?: string | null,
  pageTitle?: string | null,
) {
  return requestedTitle?.trim() || pageTitle?.trim() || "Untitled collection";
}
