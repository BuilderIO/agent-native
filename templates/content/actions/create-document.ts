import { AsyncLocalStorage } from "node:async_hooks";
import { createHash } from "node:crypto";

import { defineAction, embedApp } from "@agent-native/core";
import { ActionContractError } from "@agent-native/core/action";
import { writeAppState } from "@agent-native/core/application-state";
import {
  iconValueSchema,
  parseIconValue,
  serializeIconValue,
} from "@agent-native/core/icons";
import { buildDeepLink } from "@agent-native/core/server";
import {
  getRequestUserEmail,
  getRequestOrgId,
} from "@agent-native/core/server/request-context";
import {
  assertAccess,
  ForbiddenError,
  roleSatisfies,
  type ShareRole,
} from "@agent-native/core/sharing";
import { track } from "@agent-native/core/tracking";
import {
  getGenerationCreativeContext,
  recordGenerationCreativeContext,
  recordGenerationCreativeContextFromSnapshot,
  validateGenerationCreativeContext,
} from "@agent-native/creative-context/server";
import type {
  CreativeContextElementProvenance,
  CreativeContextReuseLabel,
} from "@agent-native/creative-context/types";
import { and, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { markdownWithWikiLinks } from "../server/lib/agent-wiki-links.js";
import {
  assertAnalyticsTablesFitAudience,
  sharesAudience,
  widerAudience,
} from "../server/lib/analytics-chart-sharing.js";
import { connectWikiLinksTo } from "../server/lib/connect-wiki-links.js";
import {
  documentCreationAttribution,
  requireDocumentRequestActor,
} from "../server/lib/document-attribution.js";
import {
  parseDocumentFavorite,
  parseDocumentHideFromSearch,
} from "../server/lib/documents.js";
import { assertInteractiveHtmlBlocks } from "../server/lib/interactive-html-blocks.js";
import {
  syncPrivateBodyReferences,
  syncPrivateIconReference,
  verifyPrivateIconAssignment,
} from "../server/lib/private-icon-references.js";
import { boundPrivateMediaAgentLinks } from "../server/lib/private-media-agent-links.js";
import { givenPageNames } from "../server/lib/wiki-link-targets.js";
import { isLocalSourceDirectoryId } from "../shared/local-source-directory.js";
import { requirePageView } from "../shared/page-view.js";
import { privateMediaIdsInContent } from "../shared/private-media.js";
import { ensureDocumentFilesMembership } from "./_content-files.js";
import { observeRecoveryDocumentCreate } from "./_content-save-outcomes.js";
import { resolveContentSpaceAccess } from "./_content-space-access.js";
import { resolveContentSpaceTarget } from "./_content-space-target.js";
import {
  documentContentHash,
  documentRevisionToken,
} from "./_document-edit-mutation.js";
import {
  NFM_CONTAINER_SYNTAX,
  NFM_INTERACTIVE_HTML_SYNTAX,
} from "./_nfm-syntax.js";
import {
  documentsPositionScope,
  nextAppendPosition,
  withPositionLock,
} from "./_position-utils.js";
import { lockParentOfNewPage } from "./_row-lock-order.js";

type CreationTransactionWrite = {
  documentId: string;
  write: (tx: ReturnType<typeof getDb>) => Promise<void>;
};

const creationTransactionWrite =
  new AsyncLocalStorage<CreationTransactionWrite>();

/**
 * Runs `create` so that `write` executes inside the transaction that inserts
 * page `documentId`, letting a caller's own rows commit or roll back with the
 * page itself. A request that replays an existing page inserts nothing, so
 * `write` doesn't run and `create` still resolves.
 */
export function withinDocumentCreation<T>(
  documentId: string,
  write: CreationTransactionWrite["write"],
  create: () => Promise<T>,
): Promise<T> {
  return creationTransactionWrite.run({ documentId, write }, create);
}

function nanoid(size = 12): string {
  const chars =
    "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
  let id = "";
  const bytes = crypto.getRandomValues(new Uint8Array(size));
  for (const byte of bytes) id += chars[byte % chars.length];
  return id;
}

function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(canonicalJson).join(",")}]`;
  }
  if (value && typeof value === "object") {
    return `{${Object.entries(value)
      .filter(([, entry]) => entry !== undefined)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, entry]) => `${JSON.stringify(key)}:${canonicalJson(entry)}`)
      .join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

function creationRequestDigest(input: unknown): string {
  return createHash("sha256").update(canonicalJson(input)).digest("hex");
}

function documentIdConflict(): never {
  throw new ActionContractError("This document ID is already in use.", {
    errorCode: "DOCUMENT_ID_CONFLICT",
    statusCode: 409,
  });
}

function matchesDocumentCreationRequest(
  document: typeof schema.documents.$inferSelect | undefined,
  expected: {
    actor: string;
    ownerEmail: string;
    orgId: string | null;
    spaceId: string;
    parentId: string | null;
    requestDigest: string | null;
  },
): document is typeof schema.documents.$inferSelect {
  return Boolean(
    document &&
    !document.trashedAt &&
    document.createdBy === expected.actor &&
    document.ownerEmail === expected.ownerEmail &&
    document.orgId === expected.orgId &&
    document.spaceId === expected.spaceId &&
    document.parentId === expected.parentId &&
    (!expected.requestDigest ||
      document.creationRequestDigest === expected.requestDigest),
  );
}

type DocumentAccessRole = "owner" | ShareRole;

function canEditRole(role: DocumentAccessRole): boolean {
  return role === "owner" || roleSatisfies(role, "editor");
}

function canManageRole(role: DocumentAccessRole): boolean {
  return role === "owner" || role === "admin";
}

function canCommentRole(role: DocumentAccessRole): boolean {
  return role === "owner" || roleSatisfies(role, "commenter");
}

type DocumentCreationProvenance = {
  contextMode: "off" | "auto" | "pinned";
  contextPackId: string | null;
  reuseLabels: CreativeContextReuseLabel[];
};

function documentCreationElementProvenance(
  documentId: string,
  provenance: DocumentCreationProvenance,
): CreativeContextElementProvenance[] {
  return provenance.reuseLabels.length
    ? provenance.reuseLabels.map((label) => ({
        elementId: label.elementId ?? documentId,
        influence: label.influence ?? "reference-conditioned",
        ...(label.itemId ? { itemId: label.itemId } : {}),
        ...(label.itemVersionId ? { itemVersionId: label.itemVersionId } : {}),
        label: label.label,
      }))
    : [
        {
          elementId: documentId,
          influence: "generated",
          label: "Net-new document",
        },
      ];
}

async function recordDocumentCreationContextIfMissing(input: {
  artifactId: string;
  contextMode: DocumentCreationProvenance["contextMode"];
  contextPackId: DocumentCreationProvenance["contextPackId"];
  reuseLabels: DocumentCreationProvenance["reuseLabels"];
  elementProvenance: CreativeContextElementProvenance[];
}): Promise<void> {
  await recordGenerationCreativeContext({
    appId: "content",
    artifactType: "document",
    artifactId: input.artifactId,
    contextMode: input.contextMode,
    contextPackId: input.contextPackId,
    reuseLabels: input.reuseLabels,
    elementProvenance: input.elementProvenance,
    onlyIfMissing: true,
  });
}

async function readDocumentCreationContextProvenance(input: {
  artifactId: string;
  provenance: DocumentCreationProvenance | null;
  provenanceRequired: boolean;
  reuseLabels: CreativeContextReuseLabel[];
  contextModeOverride?: "off";
}): Promise<DocumentCreationProvenance | null> {
  if (input.provenance) return input.provenance;

  const readOptions =
    input.contextModeOverride === "off" ? { localOnly: true } : undefined;
  const existing = await getGenerationCreativeContext(
    {
      appId: "content",
      artifactType: "document",
      artifactId: input.artifactId,
    },
    readOptions,
  );
  if (!existing) {
    if (input.provenanceRequired) {
      throw new ActionContractError(
        "The committed document is missing its validated Creative Context snapshot; provenance cannot be reconstructed safely.",
        {
          errorCode: "CREATIVE_CONTEXT_PROVENANCE_MISSING",
          statusCode: 500,
        },
      );
    }
    return null;
  }

  return {
    contextMode: existing.contextMode,
    contextPackId: existing.contextPackId,
    reuseLabels: input.reuseLabels.map((label) => ({
      ...label,
      influence: label.influence ?? "reference-conditioned",
    })),
  };
}

async function repairDocumentCreationContextProjection(input: {
  artifactId: string;
  provenance: DocumentCreationProvenance | null;
  provenanceRequired: boolean;
  reuseLabels: CreativeContextReuseLabel[];
  contextModeOverride?: "off";
}): Promise<DocumentCreationProvenance | null> {
  const identity = {
    appId: "content",
    artifactType: "document",
    artifactId: input.artifactId,
  };
  if (input.provenance) {
    const persisted = await recordGenerationCreativeContextFromSnapshot({
      ...identity,
      ...input.provenance,
      elementProvenance: documentCreationElementProvenance(
        input.artifactId,
        input.provenance,
      ),
      onlyIfMissing: true,
    });
    if (!persisted) return input.provenance;
    return {
      contextMode: persisted.contextMode,
      contextPackId: persisted.contextPackId,
      reuseLabels: input.provenance.reuseLabels.map((label) => ({
        ...label,
        influence: label.influence ?? "reference-conditioned",
      })),
    };
  }

  const readOptions =
    input.contextModeOverride === "off" ? { localOnly: true } : undefined;
  const existing = await getGenerationCreativeContext(identity, readOptions);
  if (!existing) {
    if (input.provenanceRequired) {
      throw new ActionContractError(
        "The committed document is missing its validated Creative Context snapshot; provenance cannot be reconstructed safely.",
        {
          errorCode: "CREATIVE_CONTEXT_PROVENANCE_MISSING",
          statusCode: 500,
        },
      );
    }
    return null;
  }

  // Keep the retry on the same local or isolated storage path as the persisted record.
  const repaired = await recordGenerationCreativeContext({
    ...identity,
    contextMode: existing.contextMode === "off" ? "off" : "auto",
    contextPackId: null,
    reuseLabels: [],
    elementProvenance: [],
    onlyIfMissing: true,
  });
  const persisted = repaired ?? existing;
  return {
    contextMode: persisted.contextMode,
    contextPackId: persisted.contextPackId,
    reuseLabels: input.reuseLabels.map((label) => ({
      ...label,
      influence: label.influence ?? "reference-conditioned",
    })),
  };
}

function documentCreationResult(
  doc: typeof schema.documents.$inferSelect,
  accessRole: DocumentAccessRole,
  creativeContextProvenance: DocumentCreationProvenance | null,
) {
  const revision = documentRevisionToken(doc.bodyRevision, doc.content ?? "");
  return {
    id: doc.id,
    spaceId: doc.spaceId,
    urlPath: `/page/${doc.id}`,
    deepLink: buildDeepLink({
      app: "content",
      view: "editor",
      params: { documentId: doc.id },
    }),
    parentId: doc.parentId,
    title: doc.title,
    content: doc.content,
    revision,
    bodyRevision: doc.bodyRevision,
    collabContentRevision:
      doc.collabBodyRevision === doc.bodyRevision ? revision : null,
    contentHash: documentContentHash(doc.content ?? ""),
    description: doc.description,
    icon: doc.icon,
    position: doc.position,
    isFavorite: parseDocumentFavorite(doc.isFavorite),
    hideFromSearch: parseDocumentHideFromSearch(doc.hideFromSearch),
    visibility: doc.visibility,
    accessRole,
    canComment: canCommentRole(accessRole),
    canEdit: canEditRole(accessRole),
    canManage: canManageRole(accessRole),
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    ...(creativeContextProvenance ?? {}),
  };
}

const reuseLabelSchema = z
  .object({
    itemId: z.string().min(1).optional(),
    itemVersionId: z.string().min(1).optional(),
    kind: z.string().min(1),
    label: z.string().min(1),
    dataRole: z.literal("untrusted-reference").default("untrusted-reference"),
    elementId: z.string().min(1).optional(),
    influence: z
      .enum(["reused", "adapted", "reference-conditioned", "generated"])
      .optional(),
  })
  .superRefine((label, context) => {
    const influence = label.influence ?? "reference-conditioned";
    if (Boolean(label.itemId) !== Boolean(label.itemVersionId)) {
      context.addIssue({
        code: "custom",
        message: "itemId and itemVersionId must be provided together",
      });
    }
    if (influence !== "generated" && !label.itemId) {
      context.addIssue({
        code: "custom",
        message: "Only generated labels may omit context item ids",
      });
    }
  });

const documentCreationProvenanceSchema = z
  .object({
    contextMode: z.enum(["off", "auto", "pinned"]),
    contextPackId: z.string().nullable(),
    reuseLabels: z.array(reuseLabelSchema),
  })
  .strict();

function parseDocumentCreationProvenance(
  serialized: string | null | undefined,
): DocumentCreationProvenance | null {
  if (!serialized) return null;
  try {
    return documentCreationProvenanceSchema.parse(JSON.parse(serialized));
  } catch {
    throw new ActionContractError(
      "The committed document has unreadable Creative Context provenance.",
      {
        errorCode: "CREATIVE_CONTEXT_PROVENANCE_UNREADABLE",
        statusCode: 500,
      },
    );
  }
}

export default defineAction({
  searchHints: ["new page", "write a doc", "notes page"],
  description:
    "Create and persist a new Markdown document in Content. Use parentId to nest it, or spaceId/spaceName to choose the workspace for a top-level page; with none of them the page is created in the caller's Personal workspace. Returns the stable document ID, resolved spaceId, the saved body and its revision; pass that revision to edit-document as baseRevision, with no get-document call in between. It also returns the urlPath to link the page by its title in your reply. If creativeContextProjectionStatus is pending, the document is committed; retry the same arguments with the returned id to repair its projection without creating a duplicate.",
  deferLoading: false,
  mcpTool: true,
  schema: z.object({
    id: z
      .string()
      .refine((id) => !isLocalSourceDirectoryId(id), {
        message: "That ID is reserved for linked folder rows.",
      })
      .optional()
      .describe(
        "Optional pre-generated document ID for optimistic UI. When replaying a create result with creativeContextProjectionStatus pending, use its returned id and the same arguments.",
      ),
    spaceId: z
      .string()
      .optional()
      .describe("Content workspace ID for a new top-level document."),
    spaceName: z
      .string()
      .optional()
      .describe(
        "Content workspace name for a new top-level document, when the user named a workspace instead of giving its ID. Fails when the name matches no authorized workspace; it never falls back to Personal.",
      ),
    title: z.string().describe("Title for the new document."),
    content: z
      .string()
      .optional()
      .describe(
        "Initial Markdown body; omit to create an empty document. Plain Markdown, no admonition/callout " +
          'shorthand like "> [!TIP]" — use a <callout icon="💡"> block. ' +
          `${NFM_CONTAINER_SYNTAX} ${NFM_INTERACTIVE_HTML_SYNTAX}`,
      ),
    wikiLinks: z
      .boolean()
      .optional()
      .default(false)
      .describe(
        "Write [[Page name]], [[Page name|label]] and [[Page name#Heading]] in content as links, the way Markdown import does: to the page in the same workspace whose title, imported file name or alias is that name, or else as a greyed link that connects by itself once a page with that name arrives. Links in code stay as written. Use it for Markdown from a wiki-linked notes app such as Obsidian; leave it off otherwise.",
      ),
    names: z
      .array(z.string().trim().min(1).max(500))
      .max(50)
      .optional()
      .describe(
        "Other names this page answers to in [[wiki links]], such as the file name it came from (without .md) or its aliases. Its title counts too. Greyed links to these names elsewhere in the workspace connect to it.",
      ),
    preserveLeadingTitleHeading: z
      .boolean()
      .optional()
      .default(false)
      .describe(
        "Preserve a leading H1 that matches the title when reproducing an exact saved body.",
      ),
    description: z
      .string()
      .optional()
      .describe(
        "Stable guidance describing why this page exists and what belongs in it",
      ),
    parentId: z
      .string()
      .nullish()
      .describe(
        "Actual parent page ID for nesting; use spaceId or spaceName for a top-level root page. A workspace Files document ID is accepted as a top-level target for compatibility.",
      ),
    icon: z
      .union([z.string(), iconValueSchema])
      .optional()
      .describe("Optional emoji, Tabler icon, or uploaded image icon."),
    contextPackId: z
      .string()
      .optional()
      .describe("Immutable pack returned by pre-generation context search"),
    contextModeOverride: z
      .literal("off")
      .optional()
      .describe(
        "Disable Creative Context for this document generation only without changing the saved preference.",
      ),
    reuseLabels: z
      .array(reuseLabelSchema)
      .optional()
      .default([])
      .describe("Exact context item versions used to draft this document"),
  }),
  mcpApp: {
    compactCatalog: true,
    structuredContent: true,
    resource: embedApp({
      source: "result",
      title: "Open document",
      description:
        "Shows the new page and opens it in Content, where the user can revise, format, organize, and publish it.",
      iframeTitle: "Agent-Native Content",
      openLabel: "Open in Content",
      height: 900,
      route: "/view/page",
      data: async ({ result }) => {
        const page = requirePageView(result);
        const links = await boundPrivateMediaAgentLinks({
          documentId: page.id,
          mediaIds: privateMediaIdsInContent(page.content),
        });
        return links
          ? {
              ...page,
              privateMediaLinks: {
                expiresAt: links.expiresAt,
                links: links.links,
              },
            }
          : page;
      },
      read: {
        tool: "get-document",
        args: { id: ["input.id", "result.id", "link.documentId"] },
      },
    }),
  },
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  run: observeRecoveryDocumentCreate(async (args, ctx, measurement) => {
    const title = args.title;
    let content = args.content || "";
    const description = args.description?.trim() ?? "";
    if (title && content && !args.preserveLeadingTitleHeading) {
      const h1Match = content.match(/^#\s+(.+?)(\r?\n|$)/);
      if (
        h1Match &&
        h1Match[1].trim().toLowerCase() === title.trim().toLowerCase()
      ) {
        content = content.slice(h1Match[0].length).trimStart();
      }
    }
    assertInteractiveHtmlBlocks(ctx, null, content);

    let parentId = args.parentId || null;
    const icon = args.icon
      ? serializeIconValue(parseIconValue(args.icon))
      : null;
    const currentUserEmail = getRequestUserEmail();
    if (!currentUserEmail) {
      throw new ActionContractError("Not authenticated.", {
        errorCode: "NOT_AUTHENTICATED",
        statusCode: 401,
      });
    }
    const actor = requireDocumentRequestActor(ctx);
    const hasCallerSuppliedId = Boolean(args.id);
    const id = args.id || nanoid();
    const requestDigest = creationRequestDigest({
      id,
      actor,
      parentId: args.parentId ?? null,
      spaceId: args.spaceId ?? null,
      spaceName: args.spaceName?.trim() ?? null,
      title,
      content,
      description,
      icon,
      preserveLeadingTitleHeading: args.preserveLeadingTitleHeading,
      contextPackId: args.contextPackId ?? null,
      contextModeOverride: args.contextModeOverride ?? null,
      reuseLabels: args.reuseLabels ?? [],
      ...(args.wikiLinks ? { wikiLinks: true } : {}),
      ...(args.names?.length ? { names: args.names } : {}),
    });
    const hasCreativeContextInput = Boolean(
      args.contextPackId ||
      args.contextModeOverride ||
      args.reuseLabels.length > 0,
    );
    const db = getDb();

    let existingAccess: Awaited<ReturnType<typeof assertAccess>> | undefined;
    if (hasCallerSuppliedId) {
      const [existing] = await db
        .select({
          createdBy: schema.documents.createdBy,
          creationRequestDigest: schema.documents.creationRequestDigest,
          trashedAt: schema.documents.trashedAt,
        })
        .from(schema.documents)
        .where(eq(schema.documents.id, id))
        .limit(1);
      if (
        existing &&
        (existing.createdBy !== actor ||
          existing.creationRequestDigest !== requestDigest ||
          existing.trashedAt)
      ) {
        documentIdConflict();
      }
      if (existing) {
        existingAccess = await assertAccess("document", id, "viewer");
      }
    }

    if (existingAccess) {
      const storedProvenance = parseDocumentCreationProvenance(
        (existingAccess.resource as typeof schema.documents.$inferSelect)
          .creationCreativeContext,
      );
      const explicitOffProvenance =
        !storedProvenance &&
        args.contextModeOverride === "off" &&
        !args.contextPackId &&
        args.reuseLabels.every(
          (label) =>
            label.influence === "generated" &&
            !label.itemId &&
            !label.itemVersionId,
        )
          ? {
              contextMode: "off" as const,
              contextPackId: null,
              reuseLabels: args.reuseLabels.map((label) => ({
                ...label,
                influence: "generated" as const,
              })),
            }
          : null;
      const persistedCreativeContext = await (
        canEditRole(existingAccess.role)
          ? repairDocumentCreationContextProjection
          : readDocumentCreationContextProvenance
      )({
        artifactId: id,
        provenance: storedProvenance ?? explicitOffProvenance,
        provenanceRequired: hasCreativeContextInput,
        reuseLabels: args.reuseLabels,
        contextModeOverride: args.contextModeOverride,
      });
      measurement.outcome = "replayed";
      measurement.settled = true;
      await writeAppState("refresh-signal", { ts: Date.now() });
      return documentCreationResult(
        existingAccess.resource as typeof schema.documents.$inferSelect,
        existingAccess.role,
        persistedCreativeContext,
      );
    }

    const validatedCreativeContext = hasCreativeContextInput
      ? await validateGenerationCreativeContext({
          contextPackId: args.contextPackId,
          contextModeOverride: args.contextModeOverride,
          reuseLabels: args.reuseLabels,
        })
      : null;
    const creativeContextProvenance = validatedCreativeContext
      ? {
          contextMode: validatedCreativeContext.contextMode,
          contextPackId: validatedCreativeContext.contextPackId,
          reuseLabels: validatedCreativeContext.reuseLabels,
        }
      : null;
    let ownerEmail = currentUserEmail;
    let orgId = getRequestOrgId() ?? null;
    let visibility: "private" | "org" | "public" = "private";
    let hideFromSearch = 0;
    let rootSpaceId: string | null = null;
    let inheritedShares: Array<{
      principalType: "user" | "group" | "org";
      principalId: string;
      role: ShareRole;
    }> = [];

    if (parentId) {
      const [filesTarget] = await db
        .select({ spaceId: schema.contentDatabases.spaceId })
        .from(schema.contentDatabases)
        .where(
          and(
            eq(schema.contentDatabases.documentId, parentId),
            eq(schema.contentDatabases.systemRole, "files"),
            isNull(schema.contentDatabases.deletedAt),
          ),
        )
        .limit(1);
      if (filesTarget?.spaceId) {
        let canContribute = false;
        try {
          await resolveContentSpaceAccess(filesTarget.spaceId, "contributor", {
            db,
          });
          canContribute = true;
        } catch (error) {
          if (
            !(error instanceof ActionContractError) ||
            !["FORBIDDEN", "SPACE_NOT_FOUND"].includes(error.errorCode)
          ) {
            throw error;
          }
          // An unauthorized Files target must behave like any other parent so
          // its system role cannot be discovered through a conflict response.
        }
        if (canContribute) {
          if (args.spaceId || args.spaceName) {
            const explicitTarget = await resolveContentSpaceTarget({
              db,
              userEmail: currentUserEmail,
              spaceId: args.spaceId,
              spaceName: args.spaceName,
            });
            if (explicitTarget.spaceId !== filesTarget.spaceId) {
              throw new ActionContractError(
                "The Files document and workspace target must refer to the same Content space.",
                { errorCode: "SPACE_TARGET_CONFLICT", statusCode: 409 },
              );
            }
          }
          rootSpaceId = filesTarget.spaceId;
          parentId = null;
        } else {
          await assertAccess("document", parentId, "editor");
          throw new ForbiddenError(`No access to document ${parentId}`);
        }
      }
    }

    if (parentId) {
      const parentAccess = await assertAccess("document", parentId, "editor");
      const parent = parentAccess.resource;
      ownerEmail = parent.ownerEmail as string;
      orgId = (parent.orgId as string | null) ?? null;
      visibility = parent.visibility ?? "private";
      hideFromSearch = parent.hideFromSearch ?? 0;
      inheritedShares = await db
        .select({
          principalType: schema.documentShares.principalType,
          principalId: schema.documentShares.principalId,
          role: schema.documentShares.role,
        })
        .from(schema.documentShares)
        .where(eq(schema.documentShares.resourceId, parentId));
    }

    let spaceId: string;
    if (parentId) {
      const [parent] = await db
        .select({ spaceId: schema.documents.spaceId })
        .from(schema.documents)
        .where(eq(schema.documents.id, parentId));
      if (!parent?.spaceId) {
        throw new Error(`Parent document "${parentId}" has no Content space`);
      }
      if (args.spaceId && args.spaceId !== parent.spaceId) {
        throw new Error("Nested documents must use their parent Content space");
      }
      if (args.spaceName) {
        throw new Error(
          "Nested documents inherit their parent Content space; omit spaceName",
        );
      }
      spaceId = parent.spaceId;
    } else {
      if (rootSpaceId) {
        spaceId = rootSpaceId;
      } else {
        const target = await resolveContentSpaceTarget({
          db,
          userEmail: currentUserEmail,
          spaceId: args.spaceId,
          spaceName: args.spaceName,
        });
        spaceId = target.spaceId;
      }
      const spaceAccess = await resolveContentSpaceAccess(
        spaceId,
        "contributor",
      );
      ownerEmail = currentUserEmail;
      orgId = spaceAccess.space.orgId;
      visibility = orgId ? "org" : "private";
    }

    if (args.wikiLinks && content) {
      content =
        (await markdownWithWikiLinks(db, spaceId, [content]))[0] ?? content;
    }

    // A new page takes its place's sharing, so a table copied from an
    // Analytics dashboard (in a duplicate, say) can't reach more people than
    // the dashboard, nor than the parent's shares reach.
    await assertAnalyticsTablesFitAudience(content, async () =>
      widerAudience(visibility, await sharesAudience(orgId, inheritedShares)),
    );

    const now = new Date().toISOString();
    await verifyPrivateIconAssignment({
      icon,
      userEmail: currentUserEmail,
      orgId,
    });

    const creationScope = {
      actor,
      ownerEmail,
      orgId,
      spaceId,
      parentId,
      requestDigest,
    };
    const created = await withPositionLock(
      documentsPositionScope(ownerEmail, parentId),
      async () => {
        const maxPos = await db
          .select({ max: sql<unknown>`COALESCE(MAX(position), -1)` })
          .from(schema.documents)
          .where(
            parentId
              ? and(
                  eq(schema.documents.ownerEmail, ownerEmail),
                  eq(schema.documents.parentId, parentId),
                )
              : and(
                  eq(schema.documents.ownerEmail, ownerEmail),
                  sql`parent_id IS NULL`,
                ),
          );

        const position = nextAppendPosition(maxPos[0]?.max);

        const insertedDocument = await db.transaction(async (tx) => {
          const [inserted] = await tx
            .insert(schema.documents)
            .values({
              id,
              spaceId,
              ownerEmail,
              orgId,
              parentId,
              title,
              content,
              description,
              icon,
              position,
              isFavorite: 0,
              hideFromSearch,
              visibility,
              creationRequestDigest: requestDigest,
              creationCreativeContext: creativeContextProvenance
                ? JSON.stringify(creativeContextProvenance)
                : null,
              ...documentCreationAttribution(actor),
              createdAt: now,
              updatedAt: now,
            })
            .onConflictDoNothing({ target: schema.documents.id })
            .returning({ id: schema.documents.id });
          if (!inserted) {
            const [existing] = await tx
              .select()
              .from(schema.documents)
              .where(eq(schema.documents.id, id))
              .limit(1);
            if (
              !hasCallerSuppliedId ||
              !matchesDocumentCreationRequest(existing, creationScope)
            ) {
              documentIdConflict();
            }
            return false;
          }

          await syncPrivateIconReference(
            tx as unknown as ReturnType<typeof getDb>,
            {
              elementType: "document",
              elementId: id,
              documentId: id,
              icon,
              ownerEmail,
              orgId,
            },
          );
          await syncPrivateBodyReferences(
            tx as unknown as ReturnType<typeof getDb>,
            {
              documentId: id,
              before: "",
              after: content,
              userEmail: currentUserEmail,
              ownerEmail,
              orgId,
            },
          );
          const names = givenPageNames(id, args.names ?? []);
          if (names.length) {
            await tx
              .insert(schema.pageNames)
              .values(names)
              .onConflictDoNothing();
          }

          if (inheritedShares.length > 0) {
            await tx.insert(schema.documentShares).values(
              inheritedShares.map((share) => ({
                id: nanoid(),
                resourceId: id,
                principalType: share.principalType,
                principalId: share.principalId,
                role: share.role,
                createdBy: currentUserEmail,
                createdAt: now,
              })),
            );
          }
          await ensureDocumentFilesMembership(tx, id, now, {
            userEmail: currentUserEmail,
            orgId: orgId ?? undefined,
          });
          const scoped = creationTransactionWrite.getStore();
          if (scoped?.documentId === id) {
            await scoped.write(tx as unknown as ReturnType<typeof getDb>);
          }
          if (parentId) {
            // Last, after the import lock the write above can take, which
            // undo-import holds while it locks pages.
            await lockParentOfNewPage(
              tx as unknown as ReturnType<typeof getDb>,
              parentId,
              { ownerEmail, spaceId, orgId, visibility },
            );
          }
          return true;
        });
        measurement.outcome = insertedDocument ? "written" : "replayed";
        measurement.settled = true;
        return insertedDocument;
      },
    );

    const [doc] = await db
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, id))
      .limit(1);
    if (!matchesDocumentCreationRequest(doc, creationScope)) {
      documentIdConflict();
    }

    if (created) {
      track(
        "document_created",
        {
          app_name: "content",
          template_name: "content",
          output_id: doc.id,
          output_type: "document",
          content_present: Boolean(content),
        },
        ctx,
      );
      await connectWikiLinksTo({
        ctx,
        spaceId: doc.spaceId,
        documentIds: [doc.id],
      });
    }

    let creativeContextProjectionStatus: "pending" | undefined;
    if (creativeContextProvenance) {
      try {
        await recordDocumentCreationContextIfMissing({
          artifactId: doc.id,
          ...creativeContextProvenance,
          elementProvenance: documentCreationElementProvenance(
            doc.id,
            creativeContextProvenance,
          ),
        });
      } catch (error) {
        creativeContextProjectionStatus = "pending";
        console.error(
          `Could not write the Creative Context projection for committed Content document ${doc.id}.`,
          error,
        );
      }
    }

    await writeAppState("refresh-signal", { ts: Date.now() });

    const access = await assertAccess("document", doc.id, "viewer");
    return {
      ...documentCreationResult(
        access.resource as typeof schema.documents.$inferSelect,
        access.role,
        creativeContextProvenance,
      ),
      ...(creativeContextProjectionStatus
        ? { creativeContextProjectionStatus }
        : {}),
    };
  }),
  link: ({ result }) => {
    const id = (result as { id?: string } | null)?.id;
    if (!id) return null;
    return {
      url: buildDeepLink({
        app: "content",
        view: "editor",
        params: { documentId: id },
      }),
      label: "Open document",
      view: "editor",
    };
  },
});
