import {
  type ActionRunContext,
  defineAction,
  fail,
  resolveToolMaxResultChars,
} from "@agent-native/core/action";
import { buildDeepLink } from "@agent-native/core/server";
import {
  getRequestOrgId,
  getRequestUserEmail,
} from "@agent-native/core/server/request-context";
import {
  assertAccess,
  currentAccess,
  roleSatisfies,
  type Visibility,
} from "@agent-native/core/sharing";
import { track } from "@agent-native/core/tracking";
import { and, eq, isNull, ne } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import {
  agentDatabaseMembership,
  pagesAboveLeftOutFor,
} from "../server/lib/agent-leave-out.js";
import { readDocumentContextPath } from "../server/lib/document-context.js";
import { parseDocumentHideFromSearch } from "../server/lib/documents.js";
import { liveBodyWriterGate } from "../server/lib/live-body-writer.js";
import {
  privateMediaAgentLinks,
  type PrivateMediaAgentLinks,
  readsWithoutSessionCookie,
} from "../server/lib/private-media-agent-links.js";
import { agentLevelFromStored } from "../shared/agent-level.js";
import type {
  ContentContextPathEntry,
  ContentDatabaseBodyHydration,
  ContentDatabaseMembership,
  ContentDocumentBodyHydration,
  DocumentProperty,
} from "../shared/api.js";
import { GITHUB_REVIEW_WRITE_MODE } from "../shared/github-source.js";
import {
  privateMediaIdsInContent,
  privateMediaPath,
} from "../shared/private-media.js";
import { isPrimaryBlocksField } from "../shared/properties.js";
import {
  commentMediaBlocks,
  type CommentMediaBlock,
} from "./_comment-block-table-ids.js";
import { favoriteDocumentIds } from "./_content-favorites.js";
import {
  contentOutputContract,
  getDocumentOutputSchema,
} from "./_content-output-contracts.js";
import {
  getDatabaseByDocumentId,
  getBuilderBodyHydrationMembershipFromDatabaseItems,
  isSoftDeletedDatabaseDocument,
  listDatabaseItemsByDocumentId,
  serializeDatabaseMembership,
} from "./_database-utils.js";
import {
  accessibleDocumentIds,
  directDocumentAccessSql,
  resolveDocumentAccess,
} from "./_document-access.js";
import {
  type DocumentBodyHeading,
  type DocumentBodyPage,
  type DocumentBodyRead,
  pageDocumentBody,
  resultChars,
} from "./_document-body-page.js";
import {
  documentContentHash,
  documentRevisionToken,
} from "./_document-edit-mutation.js";
import { serializeDocumentSource } from "./_document-source.js";
import { refreshGitHubPageBeforeRead } from "./_github-source-freshness.js";
import { readGitHubRowStatus } from "./_github-source.js";
import {
  interactiveHtmlBlockLinks,
  type InteractiveHtmlBlockLink,
} from "./_interactive-html-blocks.js";
import { previewDocumentDraftAnswer } from "./_preview-document-draft.js";
import {
  propertyChangeIdsFor,
  propertyGenerationsFor,
  readPropertyTombstones,
  storedPropertyGenerations,
  type StoredPropertyChangeIds,
} from "./_property-generations.js";
import {
  getDatabaseById,
  listPropertiesForDocument,
  serializeDatabase,
} from "./_property-utils.js";
import {
  canSuggestDocument,
  documentHasInlineDatabase,
  hasSuggestionBodyTarget,
} from "./_suggestion-eligibility.js";
import { contentWidgetEditCapabilities } from "./_widget-edit-capabilities.js";

function canEditRole(role: string) {
  return role === "owner" || role === "admin" || role === "editor";
}

function canCommentRole(role: string) {
  return roleSatisfies(
    role as Parameters<typeof roleSatisfies>[0],
    "commenter",
  );
}

function canManageRole(role: string) {
  return role === "owner" || role === "admin";
}

/**
 * Callers whose reader is a model, which get agentReadProperty's fields. An
 * automation run's agent calls tools as "automation".
 */
const AGENT_READ_CALLERS = new Set<ActionRunContext["caller"]>([
  "tool",
  "mcp",
  "webmcp",
  "a2a",
  "automation",
]);

const PAGED_READ_CALLERS = new Set<ActionRunContext["caller"]>([
  "tool",
  "mcp",
  "webmcp",
  "a2a",
]);

/**
 * A field as an agent reads it. The page body's own field says valueIsContent
 * instead of repeating `content`, and a Blocks field keeps only the revision
 * of the editor's block map (list-content-database-blocks reads the blocks).
 * Display settings, timestamps and option colors go too. Descriptions stay:
 * agents follow them as guidance.
 */
function agentReadProperty({
  definition,
  value,
  blocksField,
  ...rest
}: DocumentProperty) {
  const { options } = definition;
  return {
    definition: {
      id: definition.id,
      databaseId: definition.databaseId,
      ...(definition.systemRole ? { systemRole: definition.systemRole } : {}),
      name: definition.name,
      type: definition.type,
      ...(definition.description !== undefined
        ? { description: definition.description }
        : {}),
      options: options.options
        ? {
            ...options,
            options: options.options.map(({ color, ...option }) => option),
          }
        : options,
    },
    ...(isPrimaryBlocksField(options)
      ? { valueIsContent: true as const }
      : { value }),
    ...rest,
    ...(blocksField
      ? {
          blocksField: {
            fieldId: blocksField.fieldId,
            revision: blocksField.revision,
          },
        }
      : {}),
  };
}

/**
 * Starts a read now but raises its failure only where the result is awaited,
 * so a read whose result a later check discards cannot fail the request.
 */
function deferFailure<T>(read: Promise<T>): () => Promise<T> {
  const settled = read.then(
    (value) => ({ ok: true as const, value }),
    (error: unknown) => ({ ok: false as const, error }),
  );
  return async () => {
    const result = await settled;
    if (!result.ok) throw result.error;
    return result.value;
  };
}

function mediaPaths(text: string): Set<string> {
  return new Set([...privateMediaIdsInContent(text)].map(privateMediaPath));
}

function pageMediaLinks(
  links: PrivateMediaAgentLinks | undefined,
  inBody: ReadonlySet<string>,
  page: string,
): PrivateMediaAgentLinks | undefined {
  if (!links) return undefined;
  const inPage = mediaPaths(page);
  const kept = links.links.filter(
    (link) => inPage.has(link.src) || !inBody.has(link.src),
  );
  return kept.length > 0 || links.omitted
    ? { ...links, links: kept }
    : undefined;
}

const SOURCE_EDGE = /[\s()<>"'=]/;

function sourcePlaces(body: string, src: string): number[] {
  const places: number[] = [];
  for (let at = body.indexOf(src); at !== -1; at = body.indexOf(src, at + 1)) {
    const end = at + src.length;
    if (
      (at === 0 || SOURCE_EDGE.test(body.charAt(at - 1))) &&
      (end === body.length || SOURCE_EDGE.test(body.charAt(end)))
    )
      places.push(at);
  }
  return places;
}

function pageMediaBlocks(
  blocks: CommentMediaBlock[],
  body: string,
  start: number,
  end: number,
): CommentMediaBlock[] {
  const copies = new Map<string, number>();
  for (const { src } of blocks) copies.set(src, (copies.get(src) ?? 0) + 1);
  const places = new Map(
    [...copies.keys()].map((src) => [src, sourcePlaces(body, src)]),
  );
  const seen = new Map<string, number>();
  const onPage = (src: string, at: number) =>
    at >= start && at + src.length <= end;
  return blocks.filter(({ src }) => {
    const copy = seen.get(src) ?? 0;
    seen.set(src, copy + 1);
    const at = places.get(src) ?? [];
    if (at.length === 0) return true;
    if (at.length === copies.get(src)) return onPage(src, at[copy] ?? -1);
    return at.every((place) => onPage(src, place));
  });
}

type ResolvedDocument = NonNullable<
  Awaited<ReturnType<typeof resolveDocumentAccess>>
>;

type GetDocumentResult = {
  id: string;
  spaceId: string | null;
  deepLink: ReturnType<typeof buildDeepLink>;
  parentId: string | null;
  title: string;
  headings?: DocumentBodyHeading[];
  contentPage?: DocumentBodyPage;
  content: string;
  revision: string;
  baseRevision: string;
  bodyRevision: number;
  collabContentRevision: string | null;
  writePath: Awaited<ReturnType<typeof liveBodyWriterGate>>["writePath"];
  contentHash: string;
  privateMediaLinks?: NonNullable<
    Awaited<ReturnType<typeof privateMediaAgentLinks>>
  >;
  interactiveBlocks?: InteractiveHtmlBlockLink[];
  mediaBlocks?: CommentMediaBlock[];
  description: string;
  icon: string | null;
  position: number;
  isFavorite: boolean;
  hideFromSearch: boolean;
  agentTextLocked: boolean;
  agentLevel: ReturnType<typeof agentLevelFromStored>;
  fullWidth: boolean;
  visibility: Visibility;
  source: ReturnType<typeof serializeDocumentSource>;
  accessRole: ResolvedDocument["role"];
  canComment: boolean;
  canSuggest: boolean;
  canEdit: boolean;
  canManage: boolean;
  mcpDirectoryWidgetReadOnly?: true;
  mcpDirectoryWidgetCanEditDocument?: true;
  mcpDirectoryWidgetCanEditDatabaseRows?: true;
  database: ReturnType<typeof serializeDatabase> | undefined;
  databaseMembership: ContentDatabaseMembership | undefined;
  bodyHydration:
    | (ContentDocumentBodyHydration & {
        hydration: ContentDatabaseBodyHydration;
      })
    | undefined;
  createdAt: string;
  updatedAt: string;
  properties: DocumentProperty[];
  propertyGenerations: ReturnType<typeof propertyGenerationsFor>;
  propertyChangeIds: ReturnType<typeof propertyChangeIdsFor>;
  contextPath: ContentContextPathEntry[];
  parentNotShared?: true;
  pagesAboveLeftOut?: true;
  previewDraft?: NonNullable<
    Awaited<ReturnType<typeof previewDocumentDraftAnswer>>
  >;
};

export default defineAction({
  description:
    "Read one access-scoped document by its stable ID, including the Markdown body and description in MCP structuredContent; the text preview may be shortened. An agent gets a body too long for one result in pages that end at line breaks: contentPage then says which characters content holds and gives nextOffset to read on with offset, and the first page's headings lists the body's headings with the offset each starts at. Private images appear in the body as /api/private-media/<id>; privateMediaLinks gives each one a link that opens it without signing in for an hour. interactiveBlocks lists the body's interactive HTML blocks in order, each with its title, its block ID and the link that opens it full screen, so a link someone gives you names one of them. mediaBlocks lists the body's images and audio clips in order (a page of the body lists those it shows), each with the blockId add-comment takes to start a thread on it and that list-comments shows for its threads. Fields leave out display settings, option colors and block maps, and the page body's own field says valueIsContent instead of repeating the body; detail: \"full\" returns them. Use list-documents or search-documents first when the ID is unknown.",
  deferLoading: false,
  mcpTool: true,
  schema: z.object({
    id: z
      .string()
      .optional()
      .describe("Stable document ID returned by a Content discovery action."),
    databaseId: z
      .string()
      .optional()
      .describe(
        "Exact collection ID when reading membership-local properties for a collection item.",
      ),
    databaseDocumentId: z
      .string()
      .optional()
      .describe(
        "Backing collection document ID; only use with databaseId for the exact collection context.",
      ),
    includePreviewDraft: z
      .boolean()
      .optional()
      .describe(
        "Also return the current user's private unsaved draft of this page as previewDraft. The editor sets this when it opens a page; other callers omit it.",
      ),
    detail: z
      .enum(["full"])
      .optional()
      .describe(
        "Pass full to get every field as the editor reads it: display settings, timestamps, option colors, each Blocks field's block map, and the page body's own field value. Omit it otherwise.",
      ),
    offset: z.coerce
      .number()
      .int()
      .min(0)
      .optional()
      .describe(
        "Character in the body to start reading from: a previous read's contentPage.nextOffset, or a heading's offset from headings. Omit it to read from the start.",
      ),
  }),
  outputSchema: contentOutputContract<GetDocumentResult>(
    getDocumentOutputSchema,
  ),
  mcpOutputSchema: true,
  http: { method: "GET" },
  readOnly: true,
  publicAgent: { expose: true, readOnly: true, requiresAuth: true },
  mcpAnnotations: {
    readOnlyHint: true,
    destructiveHint: false,
    openWorldHint: false,
  },
  mcpScript: "read",
  run: async (args, ctx): Promise<GetDocumentResult> => {
    if (!args.id)
      fail("--id is required", { errorCode: "action_invalid_parameters" });

    let access = await resolveDocumentAccess(args.id);
    // A GitHub file's page says so; a pull request's row is an ordinary
    // page in its collection, so any page under a parent asks too.
    if (
      access &&
      !access.resource.trashedAt &&
      (access.resource.sourceMode === "github" ||
        (!access.resource.sourceMode && access.resource.parentId)) &&
      (await refreshGitHubPageBeforeRead(access.resource.id))
    ) {
      access = await resolveDocumentAccess(args.id);
    }
    if (!access || access.resource.trashedAt) {
      throw Object.assign(new Error(`Document "${args.id}" not found`), {
        statusCode: 404,
      });
    }
    const doc = access.resource;
    const body = doc.content ?? "";
    if (args.offset !== undefined && args.offset > 0) {
      if (args.offset >= body.length) {
        fail(
          `offset ${args.offset} is past the end of the body, which has ${body.length} characters.`,
          { errorCode: "action_invalid_parameters" },
        );
      }
      const previous = body.charCodeAt(args.offset - 1);
      const current = body.charCodeAt(args.offset);
      if (
        previous >= 0xd800 &&
        previous <= 0xdbff &&
        current >= 0xdc00 &&
        current <= 0xdfff
      ) {
        fail(
          `offset ${args.offset} falls inside a character; use a contentPage.nextOffset or a heading's offset.`,
          { errorCode: "action_invalid_parameters" },
        );
      }
    }
    const db = getDb();
    const userEmail = getRequestUserEmail();
    const source = serializeDocumentSource(doc);
    const hasInlineDatabase = documentHasInlineDatabase(doc.content ?? "");
    const mayBeExternallyLinked =
      canCommentRole(access.role) && !source?.mode && !hasInlineDatabase;
    const readsPreviewDraft = args.includePreviewDraft === true && !!userEmail;

    // These reads depend only on the document, so they run as one round of
    // parallel statements. The checks after them decide what is returned.
    const [
      softDeleted,
      memberships,
      database,
      databaseItems,
      favoriteIds,
      externalLink,
      previewDraft,
      githubRowStatus,
    ] = await Promise.all([
      isSoftDeletedDatabaseDocument(args.id),
      db
        .select({
          databaseId: schema.contentDatabases.id,
          databaseDocumentId: schema.contentDatabases.documentId,
          databaseTitle: schema.contentDatabases.title,
          systemRole: schema.contentDatabases.systemRole,
          primaryId: schema.documentPropertyDefinitions.id,
          databaseDocumentDescription: schema.documents.description,
          databaseDocumentDirectlyGranted: directDocumentAccessSql(
            schema.documents,
            currentAccess(),
          ),
        })
        .from(schema.contentDatabaseItems)
        .innerJoin(
          schema.contentDatabases,
          eq(
            schema.contentDatabases.id,
            schema.contentDatabaseItems.databaseId,
          ),
        )
        .leftJoin(
          schema.documents,
          eq(schema.documents.id, schema.contentDatabases.documentId),
        )
        .leftJoin(
          schema.documentPropertyDefinitions,
          and(
            eq(
              schema.documentPropertyDefinitions.id,
              schema.contentDatabases.primaryBlocksPropertyId,
            ),
            eq(
              schema.documentPropertyDefinitions.databaseId,
              schema.contentDatabases.id,
            ),
            eq(schema.documentPropertyDefinitions.type, "blocks"),
          ),
        )
        .where(
          and(
            eq(schema.contentDatabaseItems.documentId, doc.id),
            isNull(schema.contentDatabases.deletedAt),
          ),
        )
        .orderBy(schema.contentDatabases.id),
      getDatabaseByDocumentId(doc.id),
      listDatabaseItemsByDocumentId(doc.id),
      userEmail
        ? favoriteDocumentIds(db, userEmail, [doc.id])
        : new Set<string>(),
      mayBeExternallyLinked
        ? db
            .select({ documentId: schema.documentSyncLinks.documentId })
            .from(schema.documentSyncLinks)
            .where(
              and(
                eq(schema.documentSyncLinks.documentId, doc.id),
                ne(schema.documentSyncLinks.state, "unlinked"),
              ),
            )
            .limit(1)
        : [],
      readsPreviewDraft
        ? previewDocumentDraftAnswer(
            userEmail!,
            getRequestOrgId() ?? "",
            doc.id,
          ).catch(
            // coercion-ok: a failure here is no answer, not "nothing to
            // recover". This page's access can come from its space, which the
            // draft read never uses. Leaving previewDraft out sends the browser
            // to get-preview-document-draft, which asks again and reports it.
            () => undefined,
          )
        : undefined,
      source?.writeMode === GITHUB_REVIEW_WRITE_MODE
        ? readGitHubRowStatus(doc.id)
        : null,
    ]);
    const bodyHydrationTarget =
      getBuilderBodyHydrationMembershipFromDatabaseItems(doc.id, databaseItems);
    if (softDeleted) {
      throw Object.assign(new Error(`Document "${args.id}" not found`), {
        statusCode: 404,
      });
    }
    if (args.databaseDocumentId && !args.databaseId) {
      throw Object.assign(new Error("databaseDocumentId requires databaseId"), {
        statusCode: 404,
      });
    }

    const ordinaryMemberships = memberships.filter(
      (membership) => membership.systemRole === null,
    );
    const bodyHydrationMembership = bodyHydrationTarget?.membership;
    const readBodyHydrationAccess = deferFailure(
      bodyHydrationTarget?.hydrationSourceId
        ? resolveDocumentAccess(bodyHydrationMembership!.database.documentId, {
            skipResourceBody: true,
          })
        : Promise.resolve(null),
    );
    const accessibleDatabases = await accessibleDocumentIds(
      memberships.map((membership) => membership.databaseDocumentId),
    );
    accessibleDatabases.add(doc.id);
    const accessiblePrimaryMemberships = memberships.filter(
      (membership) =>
        membership.primaryId &&
        (membership.systemRole === null
          ? accessibleDatabases.has(membership.databaseDocumentId)
          : ordinaryMemberships.length === 0 &&
            membership.systemRole === "files"),
    );
    const selectedDatabaseId =
      args.databaseId ?? accessiblePrimaryMemberships[0]?.databaseId;
    const databaseMembership =
      (selectedDatabaseId
        ? databaseItems.find(
            (row) => row.item.databaseId === selectedDatabaseId,
          )
        : databaseItems[0]) ?? null;
    const contextMembership = (() => {
      const row = args.databaseId
        ? memberships.find(
            (membership) => membership.databaseId === args.databaseId,
          )
        : (memberships.find((membership) => membership.systemRole === null) ??
          memberships[0]);
      return row
        ? {
            database: {
              id: row.databaseId,
              documentId: row.databaseDocumentId,
              title: row.databaseTitle,
              systemRole: row.systemRole,
            },
            databaseDocumentDescription: row.databaseDocumentDescription,
            databaseDocumentDirectlyGranted:
              row.databaseDocumentDirectlyGranted,
          }
        : null;
    })();
    // The initial read wave proves the empty case; retain the resolver's
    // existing selection behavior when memberships are present.
    const propertyDatabase = selectedDatabaseId
      ? (databaseMembership?.database ??
        (database?.id === selectedDatabaseId
          ? database
          : await getDatabaseById(selectedDatabaseId)))
      : (database ?? databaseMembership?.database ?? null);
    const hasPropertyDatabaseAccess = Boolean(
      propertyDatabase && accessibleDatabases.has(propertyDatabase.documentId),
    );
    if (
      args.databaseId &&
      (!propertyDatabase ||
        (!hasPropertyDatabaseAccess && access.role === "owner") ||
        (propertyDatabase.documentId !== doc.id && !databaseMembership))
    ) {
      throw Object.assign(new Error("Database context not found"), {
        statusCode: 404,
      });
    }
    if (
      args.databaseDocumentId &&
      propertyDatabase?.documentId !== args.databaseDocumentId
    ) {
      throw Object.assign(new Error("Database context not found"), {
        statusCode: 404,
      });
    }
    if (selectedDatabaseId && !propertyDatabase) {
      throw new Error(`Database "${selectedDatabaseId}" not found`);
    }
    const bodyHydration = bodyHydrationMembership
      ? serializeDatabaseMembership(bodyHydrationMembership).bodyHydration
      : null;
    const contextPathLeftOut = await pagesAboveLeftOutFor(doc.id);
    const readContextPath =
      contextPathLeftOut || (!doc.parentId && !databaseMembership)
        ? null
        : deferFailure(
            readDocumentContextPath(doc, {
              databaseId: args.databaseId,
              preloaded: {
                membership: contextMembership,
                backingDatabaseExists: Boolean(database),
              },
            }),
          );
    const bodyHydrationAccess = await readBodyHydrationAccess();
    // Before the values: see readPropertyTombstones.
    const tombstones = await readPropertyTombstones(db, [doc.id]);
    const changeIds: StoredPropertyChangeIds = new Map();
    const [properties] = await Promise.all([
      listPropertiesForDocument(doc, selectedDatabaseId, {
        // A share authorizes the exact page and its membership-local fields,
        // not the private database document that owns those definitions.
        requireDatabaseAccess: hasPropertyDatabaseAccess,
        database: propertyDatabase,
        changeIds,
      }),
      // Reading the collection's own fields also takes resolveAccess on its
      // document, which can refuse a document accessibleDocumentIds admits.
      selectedDatabaseId && hasPropertyDatabaseAccess
        ? assertAccess(
            "document",
            propertyDatabase!.documentId,
            "viewer",
            undefined,
            { skipResourceBody: true },
          )
        : undefined,
    ]);
    const contextRead = readContextPath ? await readContextPath() : null;
    const contextPath = contextRead?.path ?? [];
    const parentNotShared = contextRead?.parentNotShared === true;
    let isExternallyLinked = false;
    let hasBodyTarget = true;
    if (mayBeExternallyLinked && !database) {
      isExternallyLinked = externalLink.length > 0;
      hasBodyTarget = hasSuggestionBodyTarget({
        hasDatabaseMembership: memberships.length > 0,
        hasPrimaryBlocksField: args.databaseId
          ? accessiblePrimaryMemberships.some(
              (item) => item.databaseId === args.databaseId,
            )
          : accessiblePrimaryMemberships.length > 0,
      });
    }
    const canSuggest = canSuggestDocument({
      canComment: canCommentRole(access.role),
      isDatabase: Boolean(database),
      hasBodyTarget,
      isExternallyLinked,
      isSourceOwned: Boolean(
        doc.sourceMode || doc.sourceKind || doc.sourcePath,
      ),
      hasInlineDatabase,
    });
    const revision = documentRevisionToken(doc.bodyRevision, doc.content ?? "");
    const widgetEditCapabilities = contentWidgetEditCapabilities(ctx, {
      id: doc.id,
      spaceId: doc.spaceId,
      databaseId: database?.id,
      databaseDocumentId: database?.documentId,
    });
    // The editor loads images with the sign-in cookie; agents get links.
    const privateMediaLinks = readsWithoutSessionCookie(ctx)
      ? await privateMediaAgentLinks({
          documentId: doc.id,
          content: doc.content,
        })
      : undefined;

    const agentCaller = !!ctx && AGENT_READ_CALLERS.has(ctx.caller);
    const interactiveBlocks = agentCaller
      ? await interactiveHtmlBlockLinks(doc.id, doc.content)
      : [];
    const mediaBlocks = agentCaller
      ? await commentMediaBlocks(doc.id, doc.content)
      : [];
    const agentRead = args.detail !== "full" && agentCaller;
    const readProperties = hasPropertyDatabaseAccess
      ? properties
      : properties.map((property) => ({
          ...property,
          definition: { ...property.definition, databaseId: null },
        }));

    track(
      "document_viewed",
      {
        app_name: "content",
        template_name: "content",
        output_id: doc.id,
        output_type: "document",
        is_owner: access.role === "owner",
      },
      ctx,
    );

    const { writePath } = await liveBodyWriterGate(doc.id);
    const result = (
      read: DocumentBodyRead,
      mediaLinks: typeof privateMediaLinks,
      media: CommentMediaBlock[] = mediaBlocks,
    ): GetDocumentResult => ({
      id: doc.id,
      spaceId: doc.spaceId,
      deepLink: buildDeepLink({
        app: "content",
        view: "editor",
        params: { documentId: doc.id },
      }),
      parentId:
        databaseMembership && !hasPropertyDatabaseAccess ? null : doc.parentId,
      title: doc.title,
      ...(read.headings ? { headings: read.headings } : {}),
      ...(read.contentPage ? { contentPage: read.contentPage } : {}),
      content: read.content,
      revision,
      baseRevision: revision,
      bodyRevision: doc.bodyRevision,
      collabContentRevision:
        doc.collabBodyRevision === doc.bodyRevision ? revision : null,
      writePath,
      contentHash: documentContentHash(body),
      ...(mediaLinks ? { privateMediaLinks: mediaLinks } : {}),
      ...(interactiveBlocks.length > 0 ? { interactiveBlocks } : {}),
      ...(media.length > 0 ? { mediaBlocks: media } : {}),
      description: doc.description,
      icon: doc.icon,
      position: doc.position,
      isFavorite: favoriteIds.has(doc.id),
      hideFromSearch: parseDocumentHideFromSearch(doc.hideFromSearch),
      agentTextLocked: Boolean(doc.agentTextLocked),
      agentLevel: agentLevelFromStored(doc.agentTextLocked),
      fullWidth: Boolean(doc.fullWidth),
      visibility: doc.visibility,
      source:
        source &&
        (githubRowStatus === "conflicted" || githubRowStatus === "taking-file")
          ? { ...source, syncState: githubRowStatus }
          : source,
      accessRole: access.role,
      canComment: canCommentRole(access.role),
      canSuggest,
      canEdit: canEditRole(access.role),
      canManage: canManageRole(access.role),
      ...(ctx?.mcpDirectoryWidgetReadOnly
        ? { mcpDirectoryWidgetReadOnly: true as const }
        : {}),
      ...(widgetEditCapabilities.canEditDocument
        ? { mcpDirectoryWidgetCanEditDocument: true as const }
        : {}),
      ...(widgetEditCapabilities.canEditDatabaseRows
        ? { mcpDirectoryWidgetCanEditDatabaseRows: true as const }
        : {}),
      database: database
        ? serializeDatabase(database, doc.description)
        : undefined,
      databaseMembership: databaseMembership
        ? hasPropertyDatabaseAccess
          ? agentDatabaseMembership(
              serializeDatabaseMembership(databaseMembership),
              {
                pagesAboveLeftOut: contextPathLeftOut,
                collectionReadable: true,
              },
            )
          : {
              databaseId: null,
              databaseDocumentId: null,
              databaseTitle: null,
              position: null,
            }
        : undefined,
      bodyHydration: bodyHydrationMembership
        ? {
            hydration: bodyHydrationAccess
              ? bodyHydration!
              : {
                  status: bodyHydration!.status,
                  attemptedAt: null,
                  error: null,
                  version: null,
                },
            ...(bodyHydrationAccess &&
            canEditRole(bodyHydrationAccess.role) &&
            bodyHydrationTarget?.hydrationSourceId
              ? {
                  provider: "builder" as const,
                  sourceId: bodyHydrationTarget.hydrationSourceId,
                  databaseDocumentId:
                    bodyHydrationMembership.database.documentId,
                }
              : {}),
          }
        : undefined,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
      // An agent's read goes to a model as JSON, never to the editor's typed
      // client, so it keeps the editor read's type.
      properties: agentRead
        ? (readProperties.map(
            agentReadProperty,
          ) as unknown as DocumentProperty[])
        : readProperties,
      propertyGenerations: propertyGenerationsFor(
        doc.id,
        properties,
        storedPropertyGenerations(changeIds, tombstones),
      ),
      propertyChangeIds: propertyChangeIdsFor(doc.id, properties, changeIds),
      contextPath,
      ...(parentNotShared ? { parentNotShared: true as const } : {}),
      ...(contextPathLeftOut ? { pagesAboveLeftOut: true as const } : {}),
      // The same answer get-preview-document-draft gives, so a page open
      // needs no second request before it can show the page.
      ...(previewDraft ? { previewDraft } : {}),
    });

    if (
      args.offset === undefined &&
      !(ctx && PAGED_READ_CALLERS.has(ctx.caller))
    ) {
      return result({ content: doc.content }, privateMediaLinks);
    }
    const inBody = privateMediaLinks ? mediaPaths(body) : new Set<string>();
    const pageResult = (read: DocumentBodyRead) =>
      read.contentPage
        ? result(
            read,
            pageMediaLinks(privateMediaLinks, inBody, read.content),
            pageMediaBlocks(
              mediaBlocks,
              body,
              read.contentPage.offset,
              read.contentPage.offset + read.content.length,
            ),
          )
        : result(read, privateMediaLinks);
    return pageResult(
      pageDocumentBody({
        documentId: doc.id,
        body,
        offset: args.offset ?? 0,
        maxChars: ctx?.maxResultChars ?? resolveToolMaxResultChars({}),
        measure: (read) => resultChars(pageResult(read)),
      }),
    );
  },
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
