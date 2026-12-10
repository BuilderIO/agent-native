import { createHash } from "node:crypto";

import { ActionContractError, isActionContractError } from "@agent-native/core";
import type { ActionRunContext } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server/request-context";
import {
  accessFilter,
  assertAccess,
  ForbiddenError,
} from "@agent-native/core/sharing";
import { and, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import {
  announceContentRecordsCreated,
  contentRecordOrigin,
  type ContentRecordOrigin,
  type ContentRecordOriginContext,
} from "../server/lib/content-record-events.js";
import {
  enqueuePropertyChangeRuleRuns,
  enqueueRowAddedRuleRuns,
  withContentRuleRuns,
} from "../server/lib/content-rule-outbox.js";
import {
  documentCreationAttribution,
  documentEditAttribution,
  requireDocumentRequestActor,
} from "../server/lib/document-attribution.js";
import { syncPrivateMediaReferences } from "../server/lib/private-media-references.js";
import type {
  ContentDatabaseMutationContract,
  ContentDatabaseReceiptReplay,
  ContentDatabaseRowMutationReceipt,
  ContentDatabaseRowMutationResult,
  ContentDatabaseRowPatchBatchResult,
  ContentDatabaseRowPatchReceipt,
} from "../shared/api.js";
import {
  isBlockingProperty,
  isBlocksPropertyType,
  isComputedPropertyType,
  isUrlPropertyValue,
  parsePropertyOptions,
  parsePropertyValue,
  serializePropertyValue,
  type DocumentPropertyDateValue,
  type DocumentPropertyType,
  type DocumentPropertyValue,
} from "../shared/properties.js";
import {
  contentDatabaseSourceManagedPropertyIds,
  contentDatabaseSourceWritebackPropertyIds,
  contentDatabaseSourceWritebackValueError,
} from "../shared/source-field-policy.js";
import {
  lockContentDatabaseMutation,
  touchContentDatabase,
} from "./_content-database-mutation-lock.js";
import { ensureDocumentFilesMembership } from "./_content-files.js";
import {
  enqueuePropertyChangeWebhooks,
  enqueueRowCreatedWebhooks,
  withContentWebhookDelivery,
  type PropertyChangeForWebhooks,
} from "./_content-webhooks.js";
import { lockExistingDatabaseMemberships } from "./_database-membership-lock.js";
import {
  normalizeDatabasePropertyInput,
  type DatabasePropertyEntry,
} from "./_database-property-input.js";
import {
  assertAgentsMayEditPageText,
  type CallProvenance,
} from "./_document-agent-lock.js";
import {
  assertCollectionAcceptsNewRows,
  assertLocalFolderAllowsPageEdit,
  assertLocalFolderAllowsPagesEdit,
  assertSourceAllowsPageEdit,
} from "./_document-source.js";
import {
  databaseItemsPositionScope,
  documentsPositionScope,
  nextAppendPosition,
  withPositionLock,
} from "./_position-utils.js";
import {
  assertPropertyGenerations,
  propertyChangeIdsFor,
  propertyGenerationConflictError,
  propertyGenerationConflicts,
  propertyGenerationsFor,
  propertyNotGuardableError,
  readPropertyTombstones,
  recordPropertyChangeIds,
  unguardablePropertyIds,
  unlockedPropertyGenerationConflicts,
  type PropertyGenerations,
} from "./_property-generations.js";
import {
  nanoid,
  sourceAllowsValueEdit,
  sourceSavesValueEdits,
} from "./_property-utils.js";
import { lockDocumentRows } from "./_row-lock-order.js";

const databaseMutationAuthorityScopeSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("personal"), id: z.string().min(1) }),
  z.object({ kind: z.literal("organization"), id: z.string().min(1) }),
]);

export const databaseMutationTargetSchema = z.object({
  authorityScope: databaseMutationAuthorityScopeSchema,
  spaceId: z.string().min(1).describe("Exact Content space ID"),
  databaseId: z.string().min(1).describe("Exact Content collection ID"),
  databaseDocumentId: z
    .string()
    .min(1)
    .describe("Exact page ID backing the Content collection"),
});

export const databaseMutationTargetInputSchema = z.object({
  authorityScope: databaseMutationAuthorityScopeSchema
    .optional()
    .describe(
      "Optional. Copy it unchanged from the read that returned this target, or leave it out: the server derives authority from the collection and refuses a scope that is not the collection's own.",
    ),
  spaceId: z
    .string()
    .min(1)
    .describe("Exact Content space ID returned by collection discovery"),
  databaseId: z
    .string()
    .min(1)
    .describe(
      "Exact Content collection ID returned by collection discovery; never derive it from a title or number in the request",
    ),
  databaseDocumentId: z
    .string()
    .min(1)
    .describe(
      "Exact page ID backing the collection, returned by collection discovery",
    ),
});

export const databaseMutationAgentTargetSchema =
  databaseMutationTargetInputSchema.omit({ authorityScope: true });

export function assertDatabaseWidgetWriteTarget(
  target: Pick<
    DatabaseMutationTargetInput,
    "spaceId" | "databaseId" | "databaseDocumentId"
  >,
  actionName: "add-database-item" | "update-database-item",
  context: ActionRunContext | undefined,
): void {
  if (context?.caller !== "mcp-widget-write") return;

  const grant = context?.mcpDirectoryWidgetWrite;
  if (
    !grant ||
    grant.appId !== "content" ||
    !grant.actionNames.includes(actionName) ||
    grant.resourceIds.databaseId !== target.databaseId ||
    grant.resourceIds.spaceId !== target.spaceId ||
    grant.resourceIds.databaseDocumentId !== target.databaseDocumentId
  ) {
    throw new ActionContractError(
      "This Content widget write capability is missing or scoped to a different collection or action.",
      { errorCode: "mcp_widget_write_scope_mismatch", statusCode: 403 },
    );
  }
}

export const databaseMutationEnvelopeSchema = z.object({
  target: databaseMutationTargetInputSchema,
  expectedSchemaRevision: z
    .string()
    .min(1)
    .describe("Schema revision returned by get-content-database"),
  idempotencyKey: z.string().min(1).max(200),
});

export type DatabaseMutationTarget = z.infer<
  typeof databaseMutationTargetSchema
>;
export type DatabaseMutationTargetInput = z.infer<
  typeof databaseMutationTargetInputSchema
>;

type DatabaseRow = typeof schema.contentDatabases.$inferSelect;
type DefinitionRow = typeof schema.documentPropertyDefinitions.$inferSelect;
type Db = ReturnType<typeof getDb>;

/** Binds the private images in written property values to their pages. */
async function syncPropertyValueMedia(
  tx: Db,
  actor: string,
  writes: Iterable<{ documentId: string; valueJson: string }>,
): Promise<void> {
  for (const write of writes) {
    await syncPrivateMediaReferences(tx, {
      documentId: write.documentId,
      after: write.valueJson,
      userEmail: actor,
    });
  }
}

export interface MutationContext {
  database: DatabaseRow;
  databaseDocument: typeof schema.documents.$inferSelect;
  definitions: DefinitionRow[];
  sourceManagedPropertyIds: Set<string>;
  sourceWritebackPropertyIds: Set<string>;
  schemaRevision: string;
}

export interface RowSnapshot {
  item: typeof schema.contentDatabaseItems.$inferSelect;
  document: typeof schema.documents.$inferSelect;
  values: Map<string, string>;
  /**
   * Each stored value's change ID, from the same row as the value. A stored
   * value's generation is its change ID; see _property-generations.ts.
   */
  changeIds: Map<string, number>;
  /** The generations of this row's cleared values. */
  tombstones: Map<string, number>;
  revision: string;
}

/** A property's generation in a snapshot: its value's change ID, else its tombstone's. */
function snapshotGeneration(snapshot: RowSnapshot, propertyId: string) {
  return (
    snapshot.changeIds.get(propertyId) ??
    snapshot.tombstones.get(propertyId) ??
    0
  );
}

export type DatabaseRowMutationOperation = "create" | "update" | "upsert";

export interface CreateDatabaseRowMutationInput {
  target: DatabaseMutationTargetInput;
  expectedSchemaRevision: string;
  idempotencyKey: string;
  title?: string;
  propertyValues?: Record<string, unknown>;
  propertyTypeAssertions?: Record<string, string>;
}

export interface UpdateDatabaseRowMutationInput extends CreateDatabaseRowMutationInput {
  itemId: string;
  documentId: string;
  expectedRowRevision: string;
  expectedPropertyGenerations?: PropertyGenerations;
}

export interface UpsertDatabaseRowMutationInput extends CreateDatabaseRowMutationInput {
  keyValue: string;
  expectedRowRevision: string | null;
}

export const DATABASE_ROW_PATCH_LIMIT = 250;

export interface DatabaseRowPatchInput {
  itemId: string;
  documentId: string;
  expectedRowRevision: string;
  expectedPropertyGenerations?: PropertyGenerations | undefined;
  title?: string | undefined;
  propertyEntries?: DatabasePropertyEntry[] | undefined;
  propertyValues?: Record<string, unknown> | undefined;
}

export interface PatchDatabaseRowsMutationInput {
  target: DatabaseMutationTargetInput;
  expectedSchemaRevision: string;
  idempotencyKey: string;
  rows: DatabaseRowPatchInput[];
}

function canonical(value: unknown): string {
  if (value === undefined) return "null";
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  return `{${Object.entries(value as Record<string, unknown>)
    .filter(([, entry]) => entry !== undefined)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, entry]) => `${JSON.stringify(key)}:${canonical(entry)}`)
    .join(",")}}`;
}

export function digest(value: unknown): string {
  return `sha256:${createHash("sha256").update(canonical(value)).digest("hex")}`;
}

export function databaseRowRevision(args: {
  itemId: string;
  documentId: string;
  title: string;
  values: Array<{ propertyId: string; value: DocumentPropertyValue }>;
}) {
  return digest({
    itemId: args.itemId,
    documentId: args.documentId,
    title: args.title,
    values: args.values
      .filter((entry) => entry.value !== null)
      .sort((left, right) => left.propertyId.localeCompare(right.propertyId)),
  });
}

function conflict(
  errorCode: string,
  message: string,
  details?: Record<string, unknown>,
): never {
  throw new ActionContractError(message, { errorCode, details });
}

export const CLOSED_KEY_OPERATION = "closed-key";

export function assertReceiptKeyOpen(
  stored: { operation: string },
  idempotencyKey: string,
): void {
  if (stored.operation !== CLOSED_KEY_OPERATION) return;
  conflict(
    "IDEMPOTENCY_KEY_CLOSED",
    "This idempotency key was closed because a script's write sent with it could not be confirmed. Nothing was written with it; send the change again with a new idempotency key.",
    { idempotencyKey },
  );
}

function invalidProperty(
  definition: Pick<DefinitionRow, "id" | "name" | "type">,
  reason: string,
): never {
  throw new ActionContractError(
    `Invalid value for property "${definition.name}": ${reason}`,
    {
      errorCode: "INVALID_PROPERTY_VALUE",
      details: {
        propertyId: definition.id,
        propertyName: definition.name,
        propertyType: definition.type,
        reason,
      },
      statusCode: 400,
    },
  );
}

type SourcePropertySets = Pick<
  MutationContext,
  "sourceManagedPropertyIds" | "sourceWritebackPropertyIds"
>;

function schemaPayload(
  database: DatabaseRow,
  definitions: DefinitionRow[],
  sets: SourcePropertySets,
) {
  return {
    naturalKeyPropertyId: database.naturalKeyPropertyId,
    properties: definitions
      .map((definition) => ({
        id: definition.id,
        name: definition.name,
        type: definition.type,
        description: definition.description,
        systemRole: definition.systemRole,
        visibility: definition.visibility,
        options: parsePropertyOptions(definition.optionsJson),
        sourceManaged: sets.sourceManagedPropertyIds.has(definition.id),
        ...(sourceSavesValueEdits(sets, definition.id, definition.type)
          ? { sourceWriteback: true }
          : {}),
      }))
      .sort((left, right) => left.id.localeCompare(right.id)),
  };
}

function schemaRevisionFor(
  database: DatabaseRow,
  definitions: DefinitionRow[],
  sets: SourcePropertySets,
) {
  return digest(schemaPayload(database, definitions, sets));
}

function acceptedShape(type: DocumentPropertyType): string {
  switch (type) {
    case "number":
      return "finite number or null";
    case "checkbox":
      return "boolean or null";
    case "multi_select":
      return "array of option IDs or exact labels, or null";
    case "person":
      return "array of person identifiers, or null";
    case "files_media":
      return "array of http/https URLs, or null";
    case "date":
      return "ISO date/date-time string or { start, end?, includeTime? }, or null";
    case "select":
    case "status":
      return "option ID, exact option label, or null";
    default:
      return "string or null";
  }
}

export function systemDatabaseMutationMessage(systemRole: string) {
  switch (systemRole) {
    case "workspaces":
      return "This is the Workspaces catalog, which only lists workspaces. A workspace row here is not the workspace's collection: to add pages inside a workspace, call create-document with that workspace's spaceId or spaceName (see list-content-spaces), and to add rows to a collection inside it, target that collection's databaseId.";
    case "files":
      return "This is a workspace's Files collection. Create pages in it with create-document using the workspace spaceId rather than a row mutation.";
    case "favorites":
      return "This is the Favorites collection, whose rows follow the favorite flag on each page. Change a page's favorite state instead of creating rows here.";
    default:
      return "Reliable row mutations are supported only for ordinary Content collections.";
  }
}

/** Database state the caller already read in this request. */
export type LoadedDatabaseSchema = {
  database: DatabaseRow;
  definitions: DefinitionRow[];
  sourceManagedPropertyIds: Set<string>;
  sourceWritebackPropertyIds: Set<string>;
};

export async function loadContext(
  target: DatabaseMutationTargetInput,
  role: "viewer" | "editor",
  db: Db = getDb(),
  accessAlreadyResolved = false,
  includeDeleted = false,
  loaded?: LoadedDatabaseSchema,
): Promise<MutationContext> {
  const [database] = loaded
    ? [loaded.database].filter(
        (candidate) =>
          candidate.id === target.databaseId &&
          (includeDeleted || !candidate.deletedAt),
      )
    : await db
        .select()
        .from(schema.contentDatabases)
        .where(
          and(
            eq(schema.contentDatabases.id, target.databaseId),
            includeDeleted
              ? undefined
              : isNull(schema.contentDatabases.deletedAt),
          ),
        );
  if (!database) {
    throw new ActionContractError("Content database not found.", {
      errorCode: "DATABASE_NOT_FOUND",
      statusCode: 404,
    });
  }
  const databaseDocument = accessAlreadyResolved
    ? (
        await db
          .select()
          .from(schema.documents)
          .where(
            and(
              eq(schema.documents.id, database.documentId),
              includeDeleted ? undefined : isNull(schema.documents.trashedAt),
            ),
          )
      )[0]
    : (await assertAccess("document", database.documentId, role)).resource;
  if (!databaseDocument) {
    throw new ActionContractError("Content database backing page not found.", {
      errorCode: "DATABASE_NOT_FOUND",
      statusCode: 404,
    });
  }
  if (!database.spaceId) {
    throw new ActionContractError(
      "This database does not belong to a Content space.",
      { errorCode: "DATABASE_SPACE_REQUIRED", statusCode: 400 },
    );
  }
  const authorityScope = database.orgId
    ? { kind: "organization" as const, id: database.orgId }
    : { kind: "personal" as const, id: database.ownerEmail };
  if (
    (target.authorityScope !== undefined &&
      (target.authorityScope.kind !== authorityScope.kind ||
        target.authorityScope.id !== authorityScope.id)) ||
    database.spaceId !== target.spaceId ||
    database.documentId !== target.databaseDocumentId ||
    databaseDocument.spaceId !== target.spaceId ||
    databaseDocument.id !== target.databaseDocumentId
  ) {
    conflict("TARGET_MISMATCH", "The Content database target tuple changed.", {
      target,
    });
  }
  if (database.systemRole) {
    throw new ActionContractError(
      systemDatabaseMutationMessage(database.systemRole),
      { errorCode: "SYSTEM_DATABASE_UNSUPPORTED", statusCode: 400 },
    );
  }
  if (loaded) {
    return {
      database,
      databaseDocument,
      definitions: loaded.definitions,
      sourceManagedPropertyIds: loaded.sourceManagedPropertyIds,
      sourceWritebackPropertyIds: loaded.sourceWritebackPropertyIds,
      schemaRevision: schemaRevisionFor(database, loaded.definitions, loaded),
    };
  }
  const definitions = await db
    .select()
    .from(schema.documentPropertyDefinitions)
    .where(eq(schema.documentPropertyDefinitions.databaseId, database.id));
  const sourceFields = await db
    .select({
      propertyId: schema.contentDatabaseSourceFields.propertyId,
      writeOwner: schema.contentDatabaseSourceFields.writeOwner,
      readOnly: schema.contentDatabaseSourceFields.readOnly,
      mappingType: schema.contentDatabaseSourceFields.mappingType,
      sourceFieldKey: schema.contentDatabaseSourceFields.sourceFieldKey,
      sourceType: schema.contentDatabaseSources.sourceType,
      sourceTable: schema.contentDatabaseSources.sourceTable,
      sourceMetadataJson: schema.contentDatabaseSources.metadataJson,
    })
    .from(schema.contentDatabaseSourceFields)
    .innerJoin(
      schema.contentDatabaseSources,
      eq(
        schema.contentDatabaseSources.id,
        schema.contentDatabaseSourceFields.sourceId,
      ),
    )
    .where(eq(schema.contentDatabaseSources.databaseId, database.id));
  const sets: SourcePropertySets = {
    sourceManagedPropertyIds:
      contentDatabaseSourceManagedPropertyIds(sourceFields),
    sourceWritebackPropertyIds:
      contentDatabaseSourceWritebackPropertyIds(sourceFields),
  };
  return {
    database,
    databaseDocument,
    definitions,
    ...sets,
    schemaRevision: schemaRevisionFor(database, definitions, sets),
  };
}

export async function getDatabaseMutationContract(
  target: DatabaseMutationTarget,
  options: {
    accessAlreadyResolved?: boolean;
    loaded?: LoadedDatabaseSchema;
  } = {},
): Promise<ContentDatabaseMutationContract> {
  const context = await loadContext(
    target,
    "viewer",
    getDb(),
    options.accessAlreadyResolved,
    false,
    options.loaded,
  );
  return {
    target: {
      authorityScope: context.database.orgId
        ? { kind: "organization", id: context.database.orgId }
        : { kind: "personal", id: context.database.ownerEmail },
      spaceId: context.database.spaceId!,
      databaseId: context.database.id,
      databaseDocumentId: context.database.documentId,
    },
    schemaRevision: context.schemaRevision,
    naturalKeyPropertyId: context.database.naturalKeyPropertyId,
    properties: context.definitions
      .map((definition) => {
        const type = definition.type as DocumentPropertyType;
        const sourceManaged = context.sourceManagedPropertyIds.has(
          definition.id,
        );
        const writable =
          !definition.systemRole &&
          sourceAllowsValueEdit(context, definition.id, type) &&
          type !== "relation" &&
          !isComputedPropertyType(type) &&
          !isBlocksPropertyType(type);
        return {
          id: definition.id,
          name: definition.name,
          type,
          writable,
          sourceManaged,
          systemRole: definition.systemRole ?? null,
          acceptedShape: writable ? acceptedShape(type) : null,
          options: parsePropertyOptions(definition.optionsJson),
        };
      })
      .sort((left, right) => left.id.localeCompare(right.id)),
  };
}

function resolveOption(definition: DefinitionRow, candidate: unknown): string {
  if (typeof candidate !== "string") {
    invalidProperty(definition, "expected an option ID or exact label");
  }
  const options = parsePropertyOptions(definition.optionsJson).options ?? [];
  const byId = options.find((option) => option.id === candidate);
  if (byId) return byId.id;
  const matches = options.filter((option) => option.name === candidate);
  if (matches.length !== 1) {
    invalidProperty(
      definition,
      matches.length > 1 ? "option label is ambiguous" : "unknown option",
    );
  }
  return matches[0]!.id;
}

function strictDate(
  definition: DefinitionRow,
  value: unknown,
): DocumentPropertyDateValue {
  const date =
    typeof value === "string"
      ? { start: value }
      : value && typeof value === "object" && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : null;
  if (!date || typeof date.start !== "string") {
    invalidProperty(definition, "expected an ISO date or date range object");
  }
  const start = date.start.trim();
  const end = typeof date.end === "string" ? date.end.trim() : undefined;
  const includeTime = date.includeTime;
  const validIso = (candidate: string) => {
    if (
      !/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})?)?$/.test(
        candidate,
      ) ||
      Number.isNaN(Date.parse(candidate))
    ) {
      return false;
    }
    const datePart = candidate.slice(0, 10);
    return new Date(`${datePart}T00:00:00.000Z`)
      .toISOString()
      .startsWith(datePart);
  };
  if (
    start !== date.start ||
    (typeof date.end === "string" && end !== date.end) ||
    !validIso(start) ||
    (end !== undefined && !validIso(end))
  ) {
    invalidProperty(definition, "date is not a valid ISO date/date-time");
  }
  if (end && Date.parse(end) < Date.parse(start)) {
    invalidProperty(definition, "date range ends before it starts");
  }
  if (includeTime !== undefined && typeof includeTime !== "boolean") {
    invalidProperty(definition, "includeTime must be boolean");
  }
  return {
    start,
    ...(end ? { end } : {}),
    ...(includeTime === undefined ? {} : { includeTime }),
  };
}

export async function strictValue(
  definition: DefinitionRow,
  value: unknown,
): Promise<DocumentPropertyValue> {
  if (value === null) return null;
  const type = definition.type as DocumentPropertyType;
  switch (type) {
    case "number":
      if (typeof value !== "number" || !Number.isFinite(value))
        invalidProperty(definition, "expected a finite number");
      return value;
    case "checkbox":
      if (typeof value !== "boolean")
        invalidProperty(definition, "expected a boolean");
      return value;
    case "select":
    case "status":
      return resolveOption(definition, value);
    case "multi_select":
      if (!Array.isArray(value))
        invalidProperty(definition, "expected an array of options");
      return [
        ...new Set(
          value.map((candidate) => resolveOption(definition, candidate)),
        ),
      ];
    case "date":
      return strictDate(definition, value);
    case "person":
      if (
        !Array.isArray(value) ||
        value.some(
          (entry) =>
            typeof entry !== "string" || !entry || entry !== entry.trim(),
        )
      )
        invalidProperty(definition, "expected an array of person identifiers");
      return [...new Set(value)];
    case "files_media": {
      if (
        !Array.isArray(value) ||
        value.some((entry) => typeof entry !== "string")
      )
        invalidProperty(definition, "expected an array of file URLs");
      const urls = value.map((entry) => entry.trim());
      if (
        value.some((entry, index) => entry !== urls[index]) ||
        urls.some((entry) => {
          try {
            const url = new URL(entry);
            return url.protocol !== "http:" && url.protocol !== "https:";
          } catch {
            return true;
          }
        })
      ) {
        invalidProperty(definition, "files must use http or https URLs");
      }
      return [...new Set(urls)];
    }
    case "url": {
      if (typeof value !== "string" || value !== value.trim())
        invalidProperty(definition, "expected a URL");
      if (!isUrlPropertyValue(value))
        invalidProperty(
          definition,
          "expected an http or https URL, or a t3-thread link",
        );
      return value;
    }
    case "email":
      if (
        typeof value !== "string" ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
      )
        invalidProperty(definition, "expected an email address");
      return value;
    case "text":
    case "place":
    case "phone":
      if (typeof value !== "string")
        invalidProperty(definition, "expected a string");
      return value;
    default:
      invalidProperty(definition, `property type "${type}" is not writable`);
  }
}

async function normalizePatch(
  context: MutationContext,
  propertyValues: Record<string, unknown> | undefined,
) {
  const definitionsById = new Map(
    context.definitions.map((definition) => [definition.id, definition]),
  );
  const normalized = new Map<string, string>();
  for (const [propertyId, input] of Object.entries(propertyValues ?? {})) {
    const definition = definitionsById.get(propertyId);
    if (!definition) {
      throw new ActionContractError(`Unknown property "${propertyId}".`, {
        errorCode: "UNKNOWN_PROPERTY",
        details: { propertyId },
        statusCode: 400,
      });
    }
    const type = definition.type as DocumentPropertyType;
    if (
      definition.systemRole ||
      !sourceAllowsValueEdit(context, propertyId, type) ||
      type === "relation" ||
      isComputedPropertyType(type) ||
      isBlocksPropertyType(type)
    ) {
      throw new ActionContractError(
        `Property "${definition.name}" is not writable by database row mutations.`,
        {
          errorCode: "PROPERTY_NOT_WRITABLE",
          details: { propertyId, propertyType: type },
          statusCode: 400,
        },
      );
    }
    const value = await strictValue(definition, input);
    const writebackReason = context.sourceWritebackPropertyIds.has(propertyId)
      ? contentDatabaseSourceWritebackValueError(
          type,
          value,
          parsePropertyOptions(definition.optionsJson).options,
        )
      : null;
    if (writebackReason) invalidProperty(definition, writebackReason);
    normalized.set(propertyId, serializePropertyValue(value));
    if (
      propertyId === context.database.naturalKeyPropertyId &&
      (typeof input !== "string" || !input.trim())
    ) {
      invalidProperty(definition, "natural key must be a non-empty string");
    }
  }
  return normalized;
}

export async function ensureNaturalKeyClaim(
  db: Db,
  context: {
    database: Pick<
      DatabaseRow,
      "id" | "naturalKeyPropertyId" | "ownerEmail" | "orgId"
    >;
  },
  args: {
    itemId: string;
    documentId: string;
    values: Map<string, string>;
    now: string;
  },
) {
  const propertyId = context.database.naturalKeyPropertyId;
  if (!propertyId) return;
  const keyValueJson = args.values.get(propertyId);
  if (keyValueJson === undefined) return;
  const [existing] = await db
    .select({
      keyValueJson: schema.contentDatabaseItemKeyClaims.keyValueJson,
    })
    .from(schema.contentDatabaseItemKeyClaims)
    .where(
      and(
        eq(schema.contentDatabaseItemKeyClaims.databaseId, context.database.id),
        eq(schema.contentDatabaseItemKeyClaims.propertyId, propertyId),
        eq(schema.contentDatabaseItemKeyClaims.documentId, args.documentId),
      ),
    )
    .limit(1);
  if (existing && existing.keyValueJson !== keyValueJson) {
    conflict(
      "NATURAL_KEY_IMMUTABLE",
      "A claimed database natural key cannot be changed. Create a new row instead.",
      { propertyId, itemId: args.itemId, documentId: args.documentId },
    );
  }
  await db
    .insert(schema.contentDatabaseItemKeyClaims)
    .values({
      id: nanoid(),
      ownerEmail: context.database.ownerEmail,
      orgId: context.database.orgId,
      databaseId: context.database.id,
      propertyId,
      keyValueJson,
      itemId: args.itemId,
      documentId: args.documentId,
      createdAt: args.now,
      updatedAt: args.now,
    })
    .onConflictDoNothing();
  const [claim] = await db
    .select({
      itemId: schema.contentDatabaseItemKeyClaims.itemId,
      documentId: schema.contentDatabaseItemKeyClaims.documentId,
    })
    .from(schema.contentDatabaseItemKeyClaims)
    .where(
      and(
        eq(schema.contentDatabaseItemKeyClaims.databaseId, context.database.id),
        eq(schema.contentDatabaseItemKeyClaims.propertyId, propertyId),
        eq(schema.contentDatabaseItemKeyClaims.keyValueJson, keyValueJson),
      ),
    );
  if (
    !claim ||
    claim.itemId !== args.itemId ||
    claim.documentId !== args.documentId
  ) {
    conflict("NATURAL_KEY_CONFLICT", "The natural key is already in use.", {
      propertyId,
    });
  }
}

export async function rowSnapshot(
  db: Db,
  databaseId: string,
  itemId: string,
  documentId: string,
  revisionPropertyIds: Set<string>,
): Promise<RowSnapshot | null> {
  const snapshots = await rowSnapshots(
    db,
    databaseId,
    [{ itemId, documentId }],
    revisionPropertyIds,
  );
  return snapshots.get(itemId) ?? null;
}

export async function rowSnapshots(
  db: Db,
  databaseId: string,
  rows: ReadonlyArray<{ itemId: string; documentId: string }>,
  revisionPropertyIds: Set<string>,
): Promise<Map<string, RowSnapshot>> {
  if (rows.length === 0) return new Map();
  const requested = new Map(rows.map((row) => [row.itemId, row.documentId]));
  const items = (
    await db
      .select()
      .from(schema.contentDatabaseItems)
      .where(
        and(
          inArray(schema.contentDatabaseItems.id, [...requested.keys()]),
          eq(schema.contentDatabaseItems.databaseId, databaseId),
        ),
      )
  ).filter((item) => requested.get(item.id) === item.documentId);
  // DbExec returns objects; a join of both complete rows has duplicate column
  // names, which cannot be mapped back to Drizzle's positional result.
  // guard:allow-unscoped — exact memberships of an access-checked collection; mutation callers also resolve row access.
  const documents =
    items.length === 0
      ? []
      : await db
          .select()
          .from(schema.documents)
          .where(
            and(
              inArray(
                schema.documents.id,
                items.map((item) => item.documentId),
              ),
              isNull(schema.documents.trashedAt),
            ),
          );
  const documentsById = new Map(
    documents.map((document) => [document.id, document]),
  );
  const found = items.flatMap((item) => {
    const document = documentsById.get(item.documentId);
    return document ? [{ item, document }] : [];
  });
  // Before the values: see readPropertyTombstones.
  const tombstones =
    revisionPropertyIds.size === 0 || found.length === 0
      ? new Map<string, Map<string, number>>()
      : await readPropertyTombstones(
          db,
          found.map((row) => row.item.documentId),
          { propertyIds: [...revisionPropertyIds] },
        );
  const values =
    revisionPropertyIds.size === 0 || found.length === 0
      ? []
      : await db
          .select()
          .from(schema.documentPropertyValues)
          .where(
            and(
              inArray(
                schema.documentPropertyValues.documentId,
                found.map((row) => row.item.documentId),
              ),
              inArray(schema.documentPropertyValues.propertyId, [
                ...revisionPropertyIds,
              ]),
            ),
          );
  const valuesByDocument = new Map<string, Map<string, string>>();
  for (const value of values) {
    let valueMap = valuesByDocument.get(value.documentId);
    if (!valueMap) {
      valueMap = new Map();
      valuesByDocument.set(value.documentId, valueMap);
    }
    valueMap.set(value.propertyId, value.valueJson);
  }
  const changeIds = recordPropertyChangeIds(new Map(), values);
  const snapshots = new Map<string, RowSnapshot>();
  for (const row of found) {
    const valueMap = valuesByDocument.get(row.item.documentId) ?? new Map();
    const revision = databaseRowRevision({
      itemId: row.item.id,
      documentId: row.item.documentId,
      title: row.document.title,
      values: [...valueMap.entries()].map(([propertyId, valueJson]) => ({
        propertyId,
        value: parsePropertyValue(valueJson),
      })),
    });
    snapshots.set(row.item.id, {
      ...row,
      values: valueMap,
      changeIds: changeIds.get(row.item.documentId) ?? new Map(),
      tombstones: tombstones.get(row.item.documentId) ?? new Map(),
      revision,
    });
  }
  return snapshots;
}

/** The collection's properties in the shape the generation helpers read. */
function snapshotProperties(context: MutationContext) {
  return context.definitions.map((definition) => ({
    definition: {
      id: definition.id,
      type: definition.type as DocumentPropertyType,
      systemRole: definition.systemRole,
      optionsJson: definition.optionsJson,
    },
  }));
}

/**
 * A row's generation and change ID for every stored-value property, cleared
 * ones included, as reads list them.
 */
function snapshotGenerationMaps(
  context: MutationContext,
  snapshot: RowSnapshot,
) {
  const properties = snapshotProperties(context);
  return {
    propertyGenerations: propertyGenerationsFor(
      snapshot.document.id,
      properties,
      { of: (_, propertyId) => snapshotGeneration(snapshot, propertyId) },
    ),
    propertyChangeIds: propertyChangeIdsFor(
      snapshot.document.id,
      properties,
      new Map([[snapshot.document.id, snapshot.changeIds]]),
    ),
  };
}

export function revisionPropertyIds(context: MutationContext) {
  return new Set(
    context.definitions
      .filter(
        (definition) =>
          !isBlocksPropertyType(definition.type as DocumentPropertyType) &&
          !isComputedPropertyType(definition.type as DocumentPropertyType) &&
          !isBlockingProperty({
            type: definition.type,
            options: parsePropertyOptions(definition.optionsJson),
          }),
      )
      .map((definition) => definition.id),
  );
}

/** The committed value changes of one row, in the shape webhooks report. */
function webhookPropertyChanges(
  context: MutationContext,
  before: RowSnapshot,
  changedPropertyIds: string[],
  values: Map<string, string>,
): PropertyChangeForWebhooks[] {
  return changedPropertyIds.flatMap((propertyId) => {
    const definition = context.definitions.find(
      (candidate) => candidate.id === propertyId,
    );
    const newValueJson = values.get(propertyId);
    return definition && newValueJson !== undefined
      ? [
          {
            definition,
            oldValueJson: before.values.get(propertyId),
            newValueJson,
          },
        ]
      : [];
  });
}

export function databaseMutationPayloadDigest(
  operation: DatabaseRowMutationOperation,
  input:
    | CreateDatabaseRowMutationInput
    | UpdateDatabaseRowMutationInput
    | UpsertDatabaseRowMutationInput,
) {
  const {
    propertyTypeAssertions: _propertyTypeAssertions,
    target,
    ...canonicalInput
  } = input;
  const { authorityScope: _authorityScope, ...stableTarget } = target ?? {};
  return digest({ operation, ...canonicalInput, target: stableTarget });
}

export function legacyDatabaseMutationPayloadDigest(
  operation: DatabaseRowMutationOperation,
  input:
    | CreateDatabaseRowMutationInput
    | UpdateDatabaseRowMutationInput
    | UpsertDatabaseRowMutationInput,
  authorityScope = input.target.authorityScope,
) {
  const { propertyTypeAssertions: _propertyTypeAssertions, ...legacyInput } =
    input;
  return digest({
    operation,
    ...legacyInput,
    target: { ...legacyInput.target, authorityScope },
  });
}

function authorityScopeForContext(context: MutationContext) {
  return context.database.orgId
    ? ({ kind: "organization", id: context.database.orgId } as const)
    : ({ kind: "personal", id: context.database.ownerEmail } as const);
}

function assertPropertyTypeAssertions(
  context: MutationContext,
  assertions: Record<string, string> | undefined,
) {
  if (!assertions) return;
  const definitionsById = new Map(
    context.definitions.map((definition) => [definition.id, definition]),
  );
  for (const [propertyId, assertedType] of Object.entries(assertions)) {
    const definition = definitionsById.get(propertyId);
    if (!definition) {
      throw new ActionContractError(
        `Unknown property definition "${propertyId}".`,
        {
          errorCode: "UNKNOWN_PROPERTY",
          details: { propertyId },
          statusCode: 400,
        },
      );
    }
    if (definition.type !== assertedType) {
      invalidProperty(
        definition,
        `typed entry declared propertyType "${assertedType}" but the discovered property type is "${definition.type}"`,
      );
    }
  }
}

function resultForReceipt(
  operation: DatabaseRowMutationOperation,
  outcome: "created" | "updated" | "unchanged",
  context: MutationContext,
  snapshot: RowSnapshot,
  args: {
    receiptId: string;
    idempotencyKey: string;
    payloadDigest: string;
    preRowRevision: string | null;
    affectedPropertyIds: string[];
    titleAffected: boolean;
    idempotencyResult: "applied" | "replayed";
  },
): ContentDatabaseRowMutationResult {
  const target = {
    authorityScope: authorityScopeForContext(context),
    spaceId: context.database.spaceId!,
    databaseId: context.database.id,
    databaseDocumentId: context.database.documentId,
  };
  const receipt: ContentDatabaseRowMutationReceipt = {
    receiptId: args.receiptId,
    operation,
    outcome,
    target,
    schemaRevision: context.schemaRevision,
    row: {
      itemId: snapshot.item.id,
      documentId: snapshot.document.id,
      urlPath: `/page/${encodeURIComponent(snapshot.document.id)}?${new URLSearchParams({ databaseId: context.database.id, databaseDocumentId: context.database.documentId }).toString()}`,
      rowRevision: snapshot.revision,
    },
    affected: {
      title: args.titleAffected,
      propertyIds: args.affectedPropertyIds.sort(),
    },
    idempotency: {
      key: args.idempotencyKey,
      result: args.idempotencyResult,
      payloadDigest: args.payloadDigest,
    },
    revisions: {
      before: args.preRowRevision,
      after: snapshot.revision,
    },
    readback: {
      verified: true,
      title: snapshot.document.title,
      propertyValues: Object.fromEntries(
        [...snapshot.values.entries()].map(([propertyId, valueJson]) => [
          propertyId,
          parsePropertyValue(valueJson),
        ]),
      ),
      ...snapshotGenerationMaps(context, snapshot),
    },
  };
  return { receipt };
}

async function replayReceipt(
  context: MutationContext,
  idempotencyKey: string,
  expectedPayloadDigests: readonly string[],
  db: Db = getDb(),
): Promise<ContentDatabaseRowMutationResult | null> {
  const [stored] = await db
    .select()
    .from(schema.contentDatabaseRowMutationReceipts)
    .where(
      and(
        eq(
          schema.contentDatabaseRowMutationReceipts.databaseId,
          context.database.id,
        ),
        eq(
          schema.contentDatabaseRowMutationReceipts.idempotencyKey,
          idempotencyKey,
        ),
      ),
    );
  if (!stored) return null;
  assertReceiptKeyOpen(stored, idempotencyKey);
  if (!expectedPayloadDigests.includes(stored.payloadDigest)) {
    conflict(
      "IDEMPOTENCY_KEY_REUSED",
      "This idempotency key was already used for a different row mutation.",
      { idempotencyKey },
    );
  }
  await assertAccess("document", stored.documentId, "viewer");
  const parsed = JSON.parse(
    stored.resultJson,
  ) as ContentDatabaseRowMutationResult;
  if (
    parsed.receipt.receiptId !== stored.id ||
    parsed.receipt.row.itemId !== stored.itemId ||
    parsed.receipt.row.documentId !== stored.documentId ||
    parsed.receipt.row.rowRevision !== stored.postRowRevision
  ) {
    conflict(
      "RECEIPT_MISMATCH",
      "The stored database row mutation receipt is inconsistent.",
      { receiptId: stored.id },
    );
  }
  return {
    receipt: {
      ...parsed.receipt,
      idempotency: { ...parsed.receipt.idempotency, result: "replayed" },
      replay: replayedReceiptNote(context.database.id, stored.createdAt),
    },
  };
}

function replayedReceiptNote(
  databaseId: string,
  recordedAt: string,
): ContentDatabaseReceiptReplay {
  return {
    readback: "historical",
    recordedAt,
    freshRead: { action: "get-content-database", databaseId },
  };
}

async function insertReceipt(
  db: Db,
  context: MutationContext,
  operation: DatabaseRowMutationOperation,
  input: { idempotencyKey: string },
  inputDigest: string,
  result: ContentDatabaseRowMutationResult,
) {
  const now = new Date().toISOString();
  const receipt = result.receipt;
  await db.insert(schema.contentDatabaseRowMutationReceipts).values({
    id: receipt.receiptId,
    ownerEmail: context.database.ownerEmail,
    orgId: context.database.orgId,
    spaceId: context.database.spaceId!,
    databaseId: context.database.id,
    databaseDocumentId: context.database.documentId,
    operation,
    itemId: receipt.row.itemId,
    documentId: receipt.row.documentId,
    idempotencyKey: input.idempotencyKey,
    payloadDigest: inputDigest,
    schemaRevision: receipt.schemaRevision,
    preRowRevision: receipt.revisions.before,
    postRowRevision: receipt.revisions.after,
    resultJson: JSON.stringify(result),
    createdAt: now,
    updatedAt: now,
  });
}

export function assertSchema(context: MutationContext, expected: string) {
  if (context.schemaRevision !== expected) {
    conflict("SCHEMA_REVISION_CONFLICT", "The database schema changed.", {
      expected,
      actual: context.schemaRevision,
    });
  }
}

async function withMutationLocks<T>(
  database: DatabaseRow,
  run: () => Promise<T>,
): Promise<T> {
  return withContentRuleRuns(() =>
    withPositionLock(
      documentsPositionScope(database.ownerEmail, database.documentId),
      () => withPositionLock(databaseItemsPositionScope(database.id), run),
    ),
  );
}

/**
 * Access can be revoked, and another instance can commit this key, while a
 * single-row write waits for the collection lock, so it checks both once the
 * lock is held, as the batch patch does. A committed receipt replays with the
 * access it needs before the lock; only a new write needs editor on the row.
 * The transaction scopes the access reads to its own connection.
 */
async function replayAfterCollectionLock(
  tx: Db,
  context: MutationContext,
  idempotencyKey: string,
  replayDigests: readonly string[],
  rowDocumentIds: readonly string[] = [],
): Promise<ContentDatabaseRowMutationResult | null> {
  await assertAccess("document", context.database.documentId, "editor");
  const replay = await replayReceipt(
    context,
    idempotencyKey,
    replayDigests,
    tx,
  );
  if (replay) return replay;
  for (const documentId of rowDocumentIds) {
    await assertAccess("document", documentId, "editor");
  }
  return null;
}

async function createInsideTransaction(
  tx: Db,
  context: MutationContext,
  args: {
    title?: string;
    values: Map<string, string>;
    itemId?: string;
    documentId?: string;
    origin: ContentRecordOrigin;
  },
) {
  await assertCollectionAcceptsNewRows(context.database.id, tx);
  const now = new Date().toISOString();
  const actor = requireDocumentRequestActor();
  const documentId = args.documentId ?? nanoid();
  const itemId = args.itemId ?? nanoid();
  const [maxDoc] = await tx
    .select({ max: sql<unknown>`COALESCE(MAX(position), -1)` })
    .from(schema.documents)
    .where(
      and(
        eq(schema.documents.ownerEmail, context.database.ownerEmail),
        eq(schema.documents.parentId, context.database.documentId),
      ),
    );
  const [maxItem] = await tx
    .select({ max: sql<unknown>`COALESCE(MAX(position), -1)` })
    .from(schema.contentDatabaseItems)
    .where(eq(schema.contentDatabaseItems.databaseId, context.database.id));
  const shares = await tx
    .select({
      principalType: schema.documentShares.principalType,
      principalId: schema.documentShares.principalId,
      role: schema.documentShares.role,
    })
    .from(schema.documentShares)
    .where(eq(schema.documentShares.resourceId, context.database.documentId));
  await tx.insert(schema.documents).values({
    id: documentId,
    spaceId: context.database.spaceId,
    ownerEmail: context.database.ownerEmail,
    orgId: context.database.orgId,
    parentId: context.database.documentId,
    title: args.title?.trim() ?? "",
    content: "",
    icon: null,
    position: nextAppendPosition(maxDoc?.max),
    isFavorite: 0,
    hideFromSearch: context.databaseDocument.hideFromSearch ?? 0,
    visibility: context.databaseDocument.visibility ?? "private",
    ...documentCreationAttribution(actor),
    createdAt: now,
    updatedAt: now,
  });
  await tx.insert(schema.contentDatabaseItems).values({
    id: itemId,
    ownerEmail: context.database.ownerEmail,
    orgId: context.database.orgId,
    databaseId: context.database.id,
    documentId,
    position: nextAppendPosition(maxItem?.max),
    createdAt: now,
    updatedAt: now,
  });
  if (args.values.size > 0) {
    await tx.insert(schema.documentPropertyValues).values(
      [...args.values.entries()].map(([propertyId, valueJson]) => ({
        id: nanoid(),
        ownerEmail: context.database.ownerEmail,
        documentId,
        propertyId,
        valueJson,
        createdAt: now,
        updatedAt: now,
      })),
    );
    await syncPropertyValueMedia(
      tx,
      actor,
      [...args.values.values()].map((valueJson) => ({ documentId, valueJson })),
    );
  }
  if (shares.length > 0) {
    await tx.insert(schema.documentShares).values(
      shares.map((share) => ({
        id: nanoid(),
        resourceId: documentId,
        principalType: share.principalType,
        principalId: share.principalId,
        role: share.role,
        createdBy: getRequestUserEmail() ?? context.database.ownerEmail,
        createdAt: now,
      })),
    );
  }
  await ensureDocumentFilesMembership(tx, documentId, now);
  await ensureNaturalKeyClaim(tx, context, {
    itemId,
    documentId,
    values: args.values,
    now,
  });
  await enqueueRowAddedRuleRuns(tx, {
    databaseId: context.database.id,
    documentIds: [documentId],
  });
  await enqueueRowCreatedWebhooks(
    tx,
    [{ database: context.database, itemId, documentId }],
    args.origin,
  );
  const snapshot = await rowSnapshot(
    tx,
    context.database.id,
    itemId,
    documentId,
    revisionPropertyIds(context),
  );
  if (!snapshot)
    throw new Error("Created row could not be read in its transaction.");
  return snapshot;
}

function nextRowUpdatedAt(now: string, before: RowSnapshot) {
  return now > before.document.updatedAt
    ? now
    : new Date(new Date(before.document.updatedAt).getTime() + 1).toISOString();
}

async function writeRowTitle(
  tx: Db,
  actor: ReturnType<typeof requireDocumentRequestActor>,
  now: string,
  before: RowSnapshot,
  args: { title: string; expectedRowRevision: string },
) {
  assertSourceAllowsPageEdit(before.document);
  await assertLocalFolderAllowsPageEdit(before.document, "edit", tx);
  const [updatedDocument] = await tx
    .update(schema.documents)
    .set({
      title: args.title.trim(),
      updatedAt: nextRowUpdatedAt(now, before),
      ...documentEditAttribution(actor),
    })
    .where(
      and(
        eq(schema.documents.id, before.document.id),
        eq(schema.documents.updatedAt, before.document.updatedAt),
        isNull(schema.documents.trashedAt),
      ),
    )
    .returning({ id: schema.documents.id });
  if (!updatedDocument) {
    conflict("ROW_REVISION_CONFLICT", "The database row changed.", {
      expected: args.expectedRowRevision,
      itemId: before.item.id,
      documentId: before.document.id,
    });
  }
}

async function updateInsideTransaction(
  tx: Db,
  context: MutationContext,
  args: {
    itemId: string;
    documentId: string;
    expectedRowRevision: string;
    expectedPropertyGenerations?: PropertyGenerations;
    title?: string;
    values: Map<string, string>;
  },
  ctx: ActionRunContext | undefined,
) {
  const actor = requireDocumentRequestActor();
  const unguardable = unguardablePropertyIds(
    args.expectedPropertyGenerations,
    context.definitions,
  );
  if (unguardable.length) {
    throw propertyNotGuardableError({
      itemId: args.itemId,
      documentId: args.documentId,
      propertyIds: unguardable,
    });
  }
  // The membership before the page, as a save takes them.
  await tx
    .update(schema.contentDatabaseItems)
    .set({ updatedAt: sql`${schema.contentDatabaseItems.updatedAt}` })
    .where(
      and(
        eq(schema.contentDatabaseItems.id, args.itemId),
        eq(schema.contentDatabaseItems.databaseId, context.database.id),
        eq(schema.contentDatabaseItems.documentId, args.documentId),
      ),
    );
  const [lockedDocument] = await tx
    .update(schema.documents)
    .set({ updatedAt: sql`${schema.documents.updatedAt}` })
    .where(
      and(
        eq(schema.documents.id, args.documentId),
        isNull(schema.documents.trashedAt),
      ),
    )
    .returning({ id: schema.documents.id });
  if (!lockedDocument) {
    throw new ActionContractError("The exact database row was not found.", {
      errorCode: "ROW_NOT_FOUND",
      statusCode: 404,
    });
  }
  const before = await rowSnapshot(
    tx,
    context.database.id,
    args.itemId,
    args.documentId,
    revisionPropertyIds(context),
  );
  if (!before) {
    throw new ActionContractError("The exact database row was not found.", {
      errorCode: "ROW_NOT_FOUND",
      statusCode: 404,
    });
  }
  if (before.revision !== args.expectedRowRevision) {
    conflict("ROW_REVISION_CONFLICT", "The database row changed.", {
      expected: args.expectedRowRevision,
      actual: before.revision,
      itemId: args.itemId,
      documentId: args.documentId,
    });
  }
  // The revision hashes values, so it can't see a value that changed and
  // changed back; generations can.
  await assertPropertyGenerations(
    tx,
    args.documentId,
    args.expectedPropertyGenerations,
  );
  const now = new Date().toISOString();
  const changedValues = [...args.values.entries()].filter(
    ([propertyId, valueJson]) => before.values.get(propertyId) !== valueJson,
  );
  const titleChanged =
    args.title !== undefined && args.title.trim() !== before.document.title;
  if (titleChanged) {
    assertAgentsMayEditPageText(before.document, ctx);
    await writeRowTitle(tx, actor, now, before, {
      title: args.title!,
      expectedRowRevision: args.expectedRowRevision,
    });
  }
  for (const [propertyId, valueJson] of changedValues) {
    const existing = before.values.get(propertyId);
    if (existing !== undefined) {
      await tx
        .update(schema.documentPropertyValues)
        .set({ valueJson, updatedAt: now })
        .where(
          and(
            eq(schema.documentPropertyValues.documentId, args.documentId),
            eq(schema.documentPropertyValues.propertyId, propertyId),
          ),
        );
    } else {
      await tx.insert(schema.documentPropertyValues).values({
        id: nanoid(),
        ownerEmail: context.database.ownerEmail,
        documentId: args.documentId,
        propertyId,
        valueJson,
        createdAt: now,
        updatedAt: now,
      });
    }
  }
  await syncPropertyValueMedia(
    tx,
    actor,
    changedValues.map(([, valueJson]) => ({
      documentId: args.documentId,
      valueJson,
    })),
  );
  await ensureNaturalKeyClaim(tx, context, {
    itemId: args.itemId,
    documentId: args.documentId,
    values: args.values,
    now,
  });
  const propertyChanges = {
    databaseId: context.database.id,
    rows: [
      {
        documentId: args.documentId,
        changes: webhookPropertyChanges(
          context,
          before,
          changedValues.map(([propertyId]) => propertyId),
          args.values,
        ),
      },
    ],
  };
  await enqueuePropertyChangeWebhooks(tx, propertyChanges);
  await enqueuePropertyChangeRuleRuns(tx, propertyChanges);
  const after = await rowSnapshot(
    tx,
    context.database.id,
    args.itemId,
    args.documentId,
    revisionPropertyIds(context),
  );
  if (!after)
    throw new Error("Updated row could not be read in its transaction.");
  return {
    before,
    after,
    changedPropertyIds: changedValues.map(([propertyId]) => propertyId),
    titleChanged,
  };
}

async function announceCreatedRow(
  context: MutationContext,
  result: ContentDatabaseRowMutationResult,
  ctx: ContentRecordOriginContext | undefined,
) {
  const { receipt } = result;
  if (
    receipt.outcome !== "created" ||
    receipt.idempotency.result !== "applied"
  ) {
    return;
  }
  await announceContentRecordsCreated(
    [
      {
        database: context.database,
        itemId: receipt.row.itemId,
        documentId: receipt.row.documentId,
      },
    ],
    contentRecordOrigin(ctx, "direct"),
  );
}

export function createDatabaseRow(
  input: CreateDatabaseRowMutationInput,
  ctx?: ContentRecordOriginContext,
): Promise<ContentDatabaseRowMutationResult> {
  return withContentWebhookDelivery(ctx, () =>
    createDatabaseRowInScope(input, ctx),
  );
}

async function createDatabaseRowInScope(
  input: CreateDatabaseRowMutationInput,
  ctx?: ContentRecordOriginContext,
): Promise<ContentDatabaseRowMutationResult> {
  const initial = await loadContext(input.target, "editor");
  const inputDigest = databaseMutationPayloadDigest("create", input);
  const replayDigests = [
    inputDigest,
    legacyDatabaseMutationPayloadDigest(
      "create",
      input,
      authorityScopeForContext(initial),
    ),
  ];
  const replay = await replayReceipt(
    initial,
    input.idempotencyKey,
    replayDigests,
  );
  if (replay) return replay;
  assertPropertyTypeAssertions(initial, input.propertyTypeAssertions);
  assertSchema(initial, input.expectedSchemaRevision);
  const values = await normalizePatch(initial, input.propertyValues);
  const result = await withMutationLocks(initial.database, async () => {
    return getDb().transaction(async (tx) => {
      await lockContentDatabaseMutation(
        tx as unknown as Db,
        initial.database.id,
      );
      const lockedReplay = await replayAfterCollectionLock(
        tx as unknown as Db,
        initial,
        input.idempotencyKey,
        replayDigests,
      );
      if (lockedReplay) return lockedReplay;
      const locked = await loadContext(
        input.target,
        "editor",
        tx as unknown as Db,
        true,
      );
      assertPropertyTypeAssertions(locked, input.propertyTypeAssertions);
      assertSchema(locked, input.expectedSchemaRevision);
      await touchContentDatabase(
        tx as unknown as Db,
        locked.database.id,
        new Date().toISOString(),
      );
      const snapshot = await createInsideTransaction(
        tx as unknown as Db,
        locked,
        {
          title: input.title,
          values,
          origin: contentRecordOrigin(ctx, "direct"),
        },
      );
      const built = resultForReceipt("create", "created", locked, snapshot, {
        receiptId: nanoid(),
        idempotencyKey: input.idempotencyKey,
        payloadDigest: inputDigest,
        preRowRevision: null,
        affectedPropertyIds: [...values.keys()],
        titleAffected: input.title !== undefined,
        idempotencyResult: "applied",
      });
      await insertReceipt(
        tx as unknown as Db,
        locked,
        "create",
        input,
        inputDigest,
        built,
      );
      return built;
    });
  });
  await announceCreatedRow(initial, result, ctx);
  return result;
}

export async function updateDatabaseRow(
  input: UpdateDatabaseRowMutationInput,
  ctx?: ActionRunContext,
): Promise<ContentDatabaseRowMutationResult> {
  const initial = await loadContext(input.target, "editor");
  const inputDigest = databaseMutationPayloadDigest("update", input);
  const replayDigests = [
    inputDigest,
    legacyDatabaseMutationPayloadDigest(
      "update",
      input,
      authorityScopeForContext(initial),
    ),
  ];
  const replay = await replayReceipt(
    initial,
    input.idempotencyKey,
    replayDigests,
  );
  if (replay) return replay;
  await assertAccess("document", input.documentId, "editor");
  assertPropertyTypeAssertions(initial, input.propertyTypeAssertions);
  assertSchema(initial, input.expectedSchemaRevision);
  const values = await normalizePatch(initial, input.propertyValues);
  const result = await withMutationLocks(initial.database, async () => {
    return getDb().transaction(async (tx) => {
      await lockContentDatabaseMutation(
        tx as unknown as Db,
        initial.database.id,
      );
      const lockedReplay = await replayAfterCollectionLock(
        tx as unknown as Db,
        initial,
        input.idempotencyKey,
        replayDigests,
        [input.documentId],
      );
      if (lockedReplay) return lockedReplay;
      const locked = await loadContext(
        input.target,
        "editor",
        tx as unknown as Db,
        true,
      );
      assertPropertyTypeAssertions(locked, input.propertyTypeAssertions);
      assertSchema(locked, input.expectedSchemaRevision);
      const updated = await updateInsideTransaction(
        tx as unknown as Db,
        locked,
        {
          itemId: input.itemId,
          documentId: input.documentId,
          expectedRowRevision: input.expectedRowRevision,
          expectedPropertyGenerations: input.expectedPropertyGenerations,
          title: input.title,
          values,
        },
        ctx,
      );
      await touchContentDatabase(
        tx as unknown as Db,
        locked.database.id,
        new Date().toISOString(),
      );
      const built = resultForReceipt(
        "update",
        updated.titleChanged || updated.changedPropertyIds.length > 0
          ? "updated"
          : "unchanged",
        locked,
        updated.after,
        {
          receiptId: nanoid(),
          idempotencyKey: input.idempotencyKey,
          payloadDigest: inputDigest,
          preRowRevision: updated.before.revision,
          affectedPropertyIds: updated.changedPropertyIds,
          titleAffected: updated.titleChanged,
          idempotencyResult: "applied",
        },
      );
      await insertReceipt(
        tx as unknown as Db,
        locked,
        "update",
        input,
        inputDigest,
        built,
      );
      return built;
    });
  });
  return result;
}

export function upsertDatabaseRow(
  input: UpsertDatabaseRowMutationInput,
  ctx?: ActionRunContext,
): Promise<ContentDatabaseRowMutationResult> {
  return withContentWebhookDelivery(ctx, () =>
    upsertDatabaseRowInScope(input, ctx),
  );
}

async function upsertDatabaseRowInScope(
  input: UpsertDatabaseRowMutationInput,
  ctx?: ActionRunContext,
): Promise<ContentDatabaseRowMutationResult> {
  const initial = await loadContext(input.target, "editor");
  const replayKeyPropertyId = initial.database.naturalKeyPropertyId;
  const replayKeyDefinition = replayKeyPropertyId
    ? initial.definitions.find(
        (definition) => definition.id === replayKeyPropertyId,
      )
    : undefined;
  if (
    replayKeyPropertyId &&
    replayKeyDefinition?.type === "text" &&
    Object.prototype.hasOwnProperty.call(
      input.propertyValues ?? {},
      replayKeyPropertyId,
    ) &&
    input.propertyValues?.[replayKeyPropertyId] !== input.keyValue
  ) {
    invalidProperty(
      replayKeyDefinition,
      "must match the upsert keyValue when provided in propertyValues",
    );
  }
  const inputDigest = databaseMutationPayloadDigest("upsert", input);
  const replayDigests = [
    inputDigest,
    legacyDatabaseMutationPayloadDigest(
      "upsert",
      input,
      authorityScopeForContext(initial),
    ),
  ];
  const replay = await replayReceipt(
    initial,
    input.idempotencyKey,
    replayDigests,
  );
  if (replay) return replay;
  assertPropertyTypeAssertions(initial, input.propertyTypeAssertions);
  assertSchema(initial, input.expectedSchemaRevision);
  const keyPropertyId = initial.database.naturalKeyPropertyId;
  if (!keyPropertyId) {
    throw new ActionContractError(
      "This database has no configured natural key.",
      {
        errorCode: "NATURAL_KEY_NOT_CONFIGURED",
        statusCode: 400,
      },
    );
  }
  const keyDefinition = initial.definitions.find(
    (definition) => definition.id === keyPropertyId,
  );
  if (!keyDefinition || keyDefinition.type !== "text") {
    conflict(
      "NATURAL_KEY_INVALID",
      "The configured natural key is missing or no longer a text property.",
      { keyPropertyId },
    );
  }
  const values = await normalizePatch(initial, {
    ...(input.propertyValues ?? {}),
    [keyPropertyId]: input.keyValue,
  });
  const keyValueJson = values.get(keyPropertyId)!;
  const initialClaims = await getDb()
    .select({
      itemId: schema.contentDatabaseItemKeyClaims.itemId,
      documentId: schema.contentDatabaseItemKeyClaims.documentId,
    })
    .from(schema.contentDatabaseItemKeyClaims)
    .where(
      and(
        eq(schema.contentDatabaseItemKeyClaims.databaseId, initial.database.id),
        eq(schema.contentDatabaseItemKeyClaims.propertyId, keyPropertyId),
        eq(schema.contentDatabaseItemKeyClaims.keyValueJson, keyValueJson),
      ),
    );
  const [initialClaim] = initialClaims;
  if (initialClaim) {
    await assertAccess("document", initialClaim.documentId, "editor");
  }
  const result = await withMutationLocks(initial.database, async () => {
    return getDb().transaction(async (tx) => {
      await lockContentDatabaseMutation(
        tx as unknown as Db,
        initial.database.id,
      );
      const lockedReplay = await replayAfterCollectionLock(
        tx as unknown as Db,
        initial,
        input.idempotencyKey,
        replayDigests,
        initialClaims.map((row) => row.documentId),
      );
      if (lockedReplay) return lockedReplay;
      const locked = await loadContext(
        input.target,
        "editor",
        tx as unknown as Db,
        true,
      );
      assertPropertyTypeAssertions(locked, input.propertyTypeAssertions);
      assertSchema(locked, input.expectedSchemaRevision);
      if (locked.database.naturalKeyPropertyId !== keyPropertyId) {
        conflict("SCHEMA_REVISION_CONFLICT", "The natural key changed.");
      }
      const [claim] = await tx
        .select()
        .from(schema.contentDatabaseItemKeyClaims)
        .where(
          and(
            eq(
              schema.contentDatabaseItemKeyClaims.databaseId,
              locked.database.id,
            ),
            eq(schema.contentDatabaseItemKeyClaims.propertyId, keyPropertyId),
            eq(schema.contentDatabaseItemKeyClaims.keyValueJson, keyValueJson),
          ),
        );
      if (!claim && input.expectedRowRevision !== null) {
        conflict("ROW_NOT_FOUND", "No row exists for this natural key.", {
          keyPropertyId,
          keyValue: input.keyValue,
        });
      }
      if (claim && input.expectedRowRevision === null) {
        conflict(
          "ROW_ALREADY_EXISTS",
          "A row already exists for this natural key.",
        );
      }
      if (
        claim &&
        (!initialClaim ||
          initialClaim.itemId !== claim.itemId ||
          initialClaim.documentId !== claim.documentId)
      ) {
        conflict(
          "ROW_REVISION_CONFLICT",
          "The natural-key row changed while the mutation was starting.",
        );
      }
      if (!claim) {
        const itemId = nanoid();
        const documentId = nanoid();
        const now = new Date().toISOString();
        await tx.insert(schema.contentDatabaseItemKeyClaims).values({
          id: nanoid(),
          ownerEmail: locked.database.ownerEmail,
          orgId: locked.database.orgId,
          databaseId: locked.database.id,
          propertyId: keyPropertyId,
          keyValueJson,
          itemId,
          documentId,
          createdAt: now,
          updatedAt: now,
        });
        const snapshot = await createInsideTransaction(
          tx as unknown as Db,
          locked,
          {
            title: input.title,
            values,
            itemId,
            documentId,
            origin: contentRecordOrigin(ctx, "direct"),
          },
        );
        await touchContentDatabase(
          tx as unknown as Db,
          locked.database.id,
          now,
        );
        const built = resultForReceipt("upsert", "created", locked, snapshot, {
          receiptId: nanoid(),
          idempotencyKey: input.idempotencyKey,
          payloadDigest: inputDigest,
          preRowRevision: null,
          affectedPropertyIds: [...values.keys()],
          titleAffected: input.title !== undefined,
          idempotencyResult: "applied",
        });
        await insertReceipt(
          tx as unknown as Db,
          locked,
          "upsert",
          input,
          inputDigest,
          built,
        );
        return built;
      }
      const updated = await updateInsideTransaction(
        tx as unknown as Db,
        locked,
        {
          itemId: claim.itemId,
          documentId: claim.documentId,
          expectedRowRevision: input.expectedRowRevision!,
          title: input.title,
          values,
        },
        ctx,
      );
      await touchContentDatabase(
        tx as unknown as Db,
        locked.database.id,
        new Date().toISOString(),
      );
      const built = resultForReceipt(
        "upsert",
        updated.titleChanged || updated.changedPropertyIds.length > 0
          ? "updated"
          : "unchanged",
        locked,
        updated.after,
        {
          receiptId: nanoid(),
          idempotencyKey: input.idempotencyKey,
          payloadDigest: inputDigest,
          preRowRevision: updated.before.revision,
          affectedPropertyIds: updated.changedPropertyIds,
          titleAffected: updated.titleChanged,
          idempotencyResult: "applied",
        },
      );
      await insertReceipt(
        tx as unknown as Db,
        locked,
        "upsert",
        input,
        inputDigest,
        built,
      );
      return built;
    });
  });
  await announceCreatedRow(initial, result, ctx);
  return result;
}

const ROW_PATCH_RECEIPT_OPERATION = "batch:patch";
const ROW_PATCH_WRITE_CHUNK = 500;

interface CanonicalRowPatch {
  itemId: string;
  documentId: string;
  expectedRowRevision: string;
  expectedPropertyGenerations?: PropertyGenerations;
  title?: string;
  propertyValues?: Record<string, unknown>;
  propertyTypeAssertions?: Record<string, string>;
}

interface RowPatchIssue {
  index: number;
  itemId: string;
  documentId: string;
  [detail: string]: unknown;
}

/** Drizzle wraps the driver's error, so the violation can sit in `cause`. */
export function isUniqueConstraintError(error: unknown): boolean {
  const candidate = error as {
    code?: unknown;
    message?: unknown;
    cause?: unknown;
  };
  const code =
    typeof candidate?.code === "string"
      ? candidate.code
      : (JSON.stringify(candidate?.code) ?? "");
  const message =
    typeof candidate?.message === "string"
      ? candidate.message
      : (JSON.stringify(candidate?.message) ?? "");
  return (
    code === "23505" ||
    /unique constraint|primary key constraint|duplicate key/i.test(message) ||
    (candidate?.cause !== undefined &&
      candidate.cause !== error &&
      isUniqueConstraintError(candidate.cause))
  );
}

function rowPatchIssues(
  errorCode: string,
  message: string,
  rows: RowPatchIssue[],
  statusCode?: number,
) {
  if (rows.length === 0) return;
  throw new ActionContractError(message, {
    errorCode,
    details: { rows },
    statusCode,
  });
}

function rowPatchValidationIssue(
  index: number,
  row: { itemId: string; documentId: string },
  error: unknown,
): RowPatchIssue {
  if (!isActionContractError(error)) throw error;
  return {
    index,
    itemId: row.itemId,
    documentId: row.documentId,
    errorCode: error.errorCode,
    message: error.message,
    ...(error.details ? { details: error.details } : {}),
  };
}

function chunked<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let start = 0; start < items.length; start += size) {
    chunks.push(items.slice(start, start + size));
  }
  return chunks;
}

// The set-based form of ensureNaturalKeyClaim: a few statements for the whole
// batch, so a full batch doesn't hold the collection lock through per-row
// round trips. A claimed key still can't change, and when several rows claim
// one key, ON CONFLICT DO NOTHING keeps the first, as the per-row loop did.
async function claimNaturalKeys(
  tx: Db,
  context: MutationContext,
  rows: CanonicalRowPatch[],
  patches: Map<string, string>[],
  now: string,
): Promise<RowPatchIssue[]> {
  const propertyId = context.database.naturalKeyPropertyId;
  if (!propertyId) return [];
  const requested = rows.flatMap((row, index) => {
    const keyValueJson = patches[index].get(propertyId);
    return keyValueJson === undefined ? [] : [{ index, row, keyValueJson }];
  });
  if (requested.length === 0) return [];
  const claims = schema.contentDatabaseItemKeyClaims;
  const scope = and(
    eq(claims.databaseId, context.database.id),
    eq(claims.propertyId, propertyId),
  );
  const claimedKeys = new Map(
    (
      await tx
        .select({
          documentId: claims.documentId,
          keyValueJson: claims.keyValueJson,
        })
        .from(claims)
        .where(
          and(
            scope,
            inArray(
              claims.documentId,
              requested.map(({ row }) => row.documentId),
            ),
          ),
        )
    ).map((claim) => [claim.documentId, claim.keyValueJson]),
  );
  const issues: RowPatchIssue[] = [];
  const claimable = requested.filter(({ index, row, keyValueJson }) => {
    const claimed = claimedKeys.get(row.documentId);
    if (claimed === undefined || claimed === keyValueJson) return true;
    issues.push({
      index,
      itemId: row.itemId,
      documentId: row.documentId,
      errorCode: "NATURAL_KEY_IMMUTABLE",
      message:
        "A claimed database natural key cannot be changed. Create a new row instead.",
      details: { propertyId, itemId: row.itemId, documentId: row.documentId },
    });
    return false;
  });
  if (claimable.length > 0) {
    for (const chunk of chunked(claimable, ROW_PATCH_WRITE_CHUNK)) {
      await tx
        .insert(claims)
        .values(
          chunk.map(({ row, keyValueJson }) => ({
            id: nanoid(),
            ownerEmail: context.database.ownerEmail,
            orgId: context.database.orgId,
            databaseId: context.database.id,
            propertyId,
            keyValueJson,
            itemId: row.itemId,
            documentId: row.documentId,
            createdAt: now,
            updatedAt: now,
          })),
        )
        .onConflictDoNothing();
    }
    const owners = new Map(
      (
        await tx
          .select({
            keyValueJson: claims.keyValueJson,
            itemId: claims.itemId,
            documentId: claims.documentId,
          })
          .from(claims)
          .where(
            and(
              scope,
              inArray(
                claims.keyValueJson,
                claimable.map(({ keyValueJson }) => keyValueJson),
              ),
            ),
          )
      ).map((owner) => [owner.keyValueJson, owner]),
    );
    for (const { index, row, keyValueJson } of claimable) {
      const owner = owners.get(keyValueJson);
      if (owner?.itemId === row.itemId && owner.documentId === row.documentId) {
        continue;
      }
      issues.push({
        index,
        itemId: row.itemId,
        documentId: row.documentId,
        errorCode: "NATURAL_KEY_CONFLICT",
        message: "The natural key is already in use.",
        details: { propertyId },
      });
    }
  }
  return issues.sort((left, right) => left.index - right.index);
}

function canonicalRowPatches(rows: DatabaseRowPatchInput[]) {
  if (rows.length === 0 || rows.length > DATABASE_ROW_PATCH_LIMIT) {
    throw new ActionContractError(
      `Patch between 1 and ${DATABASE_ROW_PATCH_LIMIT} rows per call.`,
      {
        errorCode: "ROW_PATCH_LIMIT",
        details: { requested: rows.length, limit: DATABASE_ROW_PATCH_LIMIT },
        statusCode: 400,
      },
    );
  }
  const seenItems = new Set<string>();
  const seenDocuments = new Set<string>();
  rowPatchIssues(
    "DUPLICATE_ROW",
    "Each row may appear only once in a patch batch.",
    rows.flatMap((row, index) => {
      const duplicate =
        seenItems.has(row.itemId) || seenDocuments.has(row.documentId);
      seenItems.add(row.itemId);
      seenDocuments.add(row.documentId);
      return duplicate
        ? [{ index, itemId: row.itemId, documentId: row.documentId }]
        : [];
    }),
    400,
  );
  const canonical: CanonicalRowPatch[] = [];
  const issues: RowPatchIssue[] = [];
  rows.forEach((row, index) => {
    const { propertyEntries, propertyValues, ...rest } = row;
    try {
      const normalized = normalizeDatabasePropertyInput({
        propertyEntries,
        propertyValues,
      });
      if (
        rest.title === undefined &&
        Object.keys(normalized.propertyValues ?? {}).length === 0
      ) {
        throw new ActionContractError(
          "Each row needs a title or at least one property entry.",
          { errorCode: "EMPTY_ROW_PATCH", statusCode: 400 },
        );
      }
      canonical.push({ ...rest, ...normalized });
    } catch (error) {
      issues.push(rowPatchValidationIssue(index, row, error));
    }
  });
  rowPatchIssues(
    "INVALID_ROW_PATCHES",
    "Some row patches are invalid; nothing was written.",
    issues,
    400,
  );
  return canonical;
}

function rowPatchPayloadDigest(
  input: PatchDatabaseRowsMutationInput,
  rows: CanonicalRowPatch[],
) {
  const { authorityScope: _authorityScope, ...stableTarget } = input.target;
  return digest({
    operation: ROW_PATCH_RECEIPT_OPERATION,
    target: stableTarget,
    expectedSchemaRevision: input.expectedSchemaRevision,
    idempotencyKey: input.idempotencyKey,
    rows: rows
      .map(({ propertyTypeAssertions: _propertyTypeAssertions, ...row }) => row)
      .sort((left, right) => left.itemId.localeCompare(right.itemId)),
  });
}

async function editableDocumentIds(db: Db, documentIds: string[]) {
  return new Set(
    (
      await db
        .select({ id: schema.documents.id })
        .from(schema.documents)
        .where(
          and(
            inArray(schema.documents.id, documentIds),
            accessFilter(
              schema.documents,
              schema.documentShares,
              undefined,
              "editor",
            ),
          ),
        )
    ).map((document) => document.id),
  );
}

async function assertRowEditorAccess(
  rows: CanonicalRowPatch[],
  db: Db = getDb(),
) {
  const accessible = await editableDocumentIds(
    db,
    rows.map((row) => row.documentId),
  );
  rowPatchIssues(
    "ROW_ACCESS_DENIED",
    "Editor access is required for every row; these rows were not found or are not editable.",
    rows.flatMap((row, index) =>
      accessible.has(row.documentId)
        ? []
        : [{ index, itemId: row.itemId, documentId: row.documentId }],
    ),
    403,
  );
}

async function normalizeRowPatches(
  context: MutationContext,
  rows: CanonicalRowPatch[],
) {
  const patches: Map<string, string>[] = [];
  const issues: RowPatchIssue[] = [];
  for (const [index, row] of rows.entries()) {
    try {
      assertPropertyTypeAssertions(context, row.propertyTypeAssertions);
      patches.push(await normalizePatch(context, row.propertyValues));
    } catch (error) {
      issues.push(rowPatchValidationIssue(index, row, error));
    }
  }
  rowPatchIssues(
    "INVALID_ROW_PATCHES",
    "Some row patches are invalid; nothing was written.",
    issues,
    400,
  );
  return patches;
}

async function replayRowPatchReceipt(
  context: MutationContext,
  idempotencyKey: string,
  payloadDigest: string,
  rows: CanonicalRowPatch[],
  db: Db = getDb(),
): Promise<ContentDatabaseRowPatchBatchResult | null> {
  const [stored] = await db
    .select()
    .from(schema.contentDatabaseRowMutationReceipts)
    .where(
      and(
        eq(
          schema.contentDatabaseRowMutationReceipts.databaseId,
          context.database.id,
        ),
        eq(
          schema.contentDatabaseRowMutationReceipts.idempotencyKey,
          idempotencyKey,
        ),
      ),
    );
  if (!stored) return null;
  assertReceiptKeyOpen(stored, idempotencyKey);
  if (
    stored.operation !== ROW_PATCH_RECEIPT_OPERATION ||
    stored.payloadDigest !== payloadDigest
  ) {
    conflict(
      "IDEMPOTENCY_KEY_REUSED",
      "This idempotency key was already used for a different row mutation.",
      { idempotencyKey },
    );
  }
  const parsed = JSON.parse(
    stored.resultJson,
  ) as ContentDatabaseRowPatchBatchResult;
  const storedRows = new Map(
    parsed.receipt.rows.map((receipt) => [receipt.itemId, receipt]),
  );
  const ordered = rows.map((row) => storedRows.get(row.itemId));
  if (
    parsed.receipt.receiptId !== stored.id ||
    storedRows.size !== rows.length ||
    ordered.some((receipt) => !receipt)
  ) {
    conflict(
      "RECEIPT_MISMATCH",
      "The stored database row patch receipt is inconsistent.",
      { receiptId: stored.id },
    );
  }
  return {
    receipt: {
      ...parsed.receipt,
      idempotency: { ...parsed.receipt.idempotency, result: "replayed" },
      replay: replayedReceiptNote(context.database.id, stored.createdAt),
      rows: ordered as ContentDatabaseRowPatchReceipt[],
    },
  };
}

export interface RowPatchReceiptLocator {
  scope: string;
  idempotencyKey: string;
  payloadDigest: string;
}

export type RowPatchReconcileResult =
  | { status: "committed"; receipt: { receiptId: string } }
  | { status: "absent" };

export type RowPatchFenceResult =
  | { status: "committed"; receipt: { receiptId: string } }
  | { status: "fenced" };

export function rowPatchReceiptLocator(
  input: PatchDatabaseRowsMutationInput,
): RowPatchReceiptLocator {
  return {
    scope: input.target.databaseId,
    idempotencyKey: input.idempotencyKey,
    payloadDigest: rowPatchPayloadDigest(
      input,
      canonicalRowPatches(input.rows),
    ),
  };
}

async function locatorCollection(
  locator: RowPatchReceiptLocator,
  role: "viewer" | "editor",
): Promise<DatabaseRow> {
  const found = await getDb()
    .select()
    .from(schema.contentDatabases)
    .where(
      and(
        eq(schema.contentDatabases.id, locator.scope),
        isNull(schema.contentDatabases.deletedAt),
      ),
    );
  const database = found.find((row) => row.id === locator.scope);
  if (!database) {
    throw new ActionContractError("Content database not found.", {
      errorCode: "DATABASE_NOT_FOUND",
      statusCode: 404,
    });
  }
  await assertAccess("document", database.documentId, role);
  return database;
}

async function locatorRecord(
  locator: RowPatchReceiptLocator,
): Promise<{ id: string; operation: string } | undefined> {
  const found = await getDb()
    .select({
      id: schema.contentDatabaseRowMutationReceipts.id,
      operation: schema.contentDatabaseRowMutationReceipts.operation,
      idempotencyKey: schema.contentDatabaseRowMutationReceipts.idempotencyKey,
      payloadDigest: schema.contentDatabaseRowMutationReceipts.payloadDigest,
    })
    .from(schema.contentDatabaseRowMutationReceipts)
    .where(
      and(
        eq(schema.contentDatabaseRowMutationReceipts.databaseId, locator.scope),
        eq(
          schema.contentDatabaseRowMutationReceipts.idempotencyKey,
          locator.idempotencyKey,
        ),
      ),
    );
  const stored = found.find(
    (record) => record.idempotencyKey === locator.idempotencyKey,
  );
  if (stored && stored.payloadDigest !== locator.payloadDigest) {
    conflict(
      "IDEMPOTENCY_KEY_REUSED",
      "This idempotency key was already used for a different row mutation.",
      { idempotencyKey: locator.idempotencyKey },
    );
  }
  return stored;
}

export async function reconcileRowPatchReceipt(
  locator: RowPatchReceiptLocator,
): Promise<RowPatchReconcileResult> {
  await locatorCollection(locator, "viewer");
  const stored = await locatorRecord(locator);
  return stored && stored.operation !== CLOSED_KEY_OPERATION
    ? { status: "committed", receipt: { receiptId: stored.id } }
    : { status: "absent" };
}

export async function fenceRowPatchReceipt(
  locator: RowPatchReceiptLocator,
): Promise<RowPatchFenceResult> {
  const database = await locatorCollection(locator, "editor");
  await getDb().transaction(async (tx) => {
    const db = tx as unknown as Db;
    await lockContentDatabaseMutation(db, database.id);
    const editable = await editableDocumentIds(db, [database.documentId]);
    if (!editable.has(database.documentId)) {
      throw new ForbiddenError(
        `Requires editor role on document ${database.documentId}`,
      );
    }
    const now = new Date().toISOString();
    await db
      .insert(schema.contentDatabaseRowMutationReceipts)
      .values({
        id: nanoid(),
        ownerEmail: database.ownerEmail,
        orgId: database.orgId,
        spaceId: database.spaceId ?? "",
        databaseId: database.id,
        databaseDocumentId: database.documentId,
        operation: CLOSED_KEY_OPERATION,
        itemId: "",
        documentId: "",
        idempotencyKey: locator.idempotencyKey,
        payloadDigest: locator.payloadDigest,
        schemaRevision: "",
        postRowRevision: "",
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing({
        target: [
          schema.contentDatabaseRowMutationReceipts.databaseId,
          schema.contentDatabaseRowMutationReceipts.idempotencyKey,
        ],
      });
  });
  const stored = await locatorRecord(locator);
  if (!stored) {
    conflict(
      "RECEIPT_MISMATCH",
      "The record under this idempotency key went missing.",
      { idempotencyKey: locator.idempotencyKey },
    );
  }
  return stored.operation === CLOSED_KEY_OPERATION
    ? { status: "fenced" }
    : { status: "committed", receipt: { receiptId: stored.id } };
}

async function patchRowsInsideTransaction(
  tx: Db,
  context: MutationContext,
  rows: CanonicalRowPatch[],
  patches: Map<string, string>[],
  ctx: ActionRunContext | undefined,
): Promise<ContentDatabaseRowPatchReceipt[]> {
  const actor = requireDocumentRequestActor();
  assertPropertyGenerationsGuardable(context, rows);
  const itemIds = rows.map((row) => row.itemId);
  const documentIds = rows.map((row) => row.documentId);
  // Memberships, then pages, each by id, as saves take them. The snapshot
  // below reports any row that's missing.
  await lockExistingDatabaseMemberships(tx, itemIds);
  await lockDocumentRows(tx, documentIds);
  const revisionIds = revisionPropertyIds(context);
  const before = await rowSnapshots(tx, context.database.id, rows, revisionIds);
  assertRowsCurrent(rows, before);
  await assertPropertyGenerationsCurrent(tx, rows, { lock: true });

  const now = new Date().toISOString();
  const valueUpdates: Array<{
    documentId: string;
    propertyId: string;
    valueJson: string;
  }> = [];
  const valueInserts: typeof valueUpdates = [];
  const planned = rows.map((row, index) => {
    const snapshot = before.get(row.itemId)!;
    const changedPropertyIds: string[] = [];
    const changedValues = new Map<string, string>();
    for (const [propertyId, valueJson] of patches[index]) {
      const existing = snapshot.values.get(propertyId);
      if (existing === valueJson) continue;
      changedPropertyIds.push(propertyId);
      changedValues.set(propertyId, valueJson);
      (existing === undefined ? valueInserts : valueUpdates).push({
        documentId: row.documentId,
        propertyId,
        valueJson,
      });
    }
    const titleChanged =
      row.title !== undefined && row.title.trim() !== snapshot.document.title;
    if (titleChanged) {
      assertSourceAllowsPageEdit(snapshot.document);
      assertAgentsMayEditPageText(snapshot.document, ctx);
    }
    return {
      documentId: row.documentId,
      snapshot,
      changedPropertyIds,
      changedValues,
      titleChanged,
    };
  });

  const documents = schema.documents;
  const titleWrites = planned.flatMap((plan, index) =>
    plan.titleChanged
      ? [{ index, snapshot: plan.snapshot, title: rows[index].title!.trim() }]
      : [],
  );
  await assertLocalFolderAllowsPagesEdit(
    tx,
    titleWrites.map((write) => write.snapshot.document.id),
  );
  const staleTitles: RowPatchIssue[] = [];
  for (const chunk of chunked(titleWrites, ROW_PATCH_WRITE_CHUNK)) {
    const written = await tx
      .update(documents)
      .set({
        title: sql`CASE ${sql.join(
          chunk.map(
            (write) =>
              sql`WHEN ${documents.id} = ${write.snapshot.document.id} THEN ${write.title}`,
          ),
          sql` `,
        )} ELSE ${documents.title} END`,
        updatedAt: sql`CASE ${sql.join(
          chunk.map(
            (write) =>
              sql`WHEN ${documents.id} = ${write.snapshot.document.id} THEN ${nextRowUpdatedAt(now, write.snapshot)}`,
          ),
          sql` `,
        )} ELSE ${documents.updatedAt} END`,
        ...documentEditAttribution(actor),
      })
      .where(
        and(
          isNull(documents.trashedAt),
          or(
            ...chunk.map((write) =>
              and(
                eq(documents.id, write.snapshot.document.id),
                eq(documents.updatedAt, write.snapshot.document.updatedAt),
              ),
            ),
          ),
        ),
      )
      .returning({ id: documents.id });
    const writtenIds = new Set(written.map((document) => document.id));
    for (const write of chunk) {
      if (writtenIds.has(write.snapshot.document.id)) continue;
      staleTitles.push({
        index: write.index,
        itemId: write.snapshot.item.id,
        documentId: write.snapshot.document.id,
        reason: "stale_revision",
        expected: rows[write.index].expectedRowRevision,
      });
    }
  }
  rowPatchIssues(
    "ROW_REVISION_CONFLICT",
    "Some rows changed while the batch was writing; nothing was written. Reread the listed rows before retrying.",
    staleTitles,
    409,
  );
  const values = schema.documentPropertyValues;
  for (const chunk of chunked(valueUpdates, ROW_PATCH_WRITE_CHUNK)) {
    await tx
      .update(values)
      .set({
        valueJson: sql`CASE ${sql.join(
          chunk.map(
            (update) =>
              sql`WHEN ${values.documentId} = ${update.documentId} AND ${values.propertyId} = ${update.propertyId} THEN ${update.valueJson}`,
          ),
          sql` `,
        )} ELSE ${values.valueJson} END`,
        updatedAt: now,
      })
      .where(
        or(
          ...chunk.map((update) =>
            and(
              eq(values.documentId, update.documentId),
              eq(values.propertyId, update.propertyId),
            ),
          ),
        ),
      );
  }
  for (const chunk of chunked(valueInserts, ROW_PATCH_WRITE_CHUNK)) {
    await tx.insert(values).values(
      chunk.map((insert) => ({
        id: nanoid(),
        ownerEmail: context.database.ownerEmail,
        documentId: insert.documentId,
        propertyId: insert.propertyId,
        valueJson: insert.valueJson,
        createdAt: now,
        updatedAt: now,
      })),
    );
  }
  await syncPropertyValueMedia(tx, actor, [...valueUpdates, ...valueInserts]);
  rowPatchIssues(
    "NATURAL_KEY_CONFLICT",
    "Some rows claim a natural key that is already in use or cannot change; nothing was written.",
    await claimNaturalKeys(tx, context, rows, patches, now),
  );
  const propertyChanges = {
    databaseId: context.database.id,
    rows: planned.map((plan) => ({
      documentId: plan.documentId,
      changes: webhookPropertyChanges(
        context,
        plan.snapshot,
        plan.changedPropertyIds,
        plan.changedValues,
      ),
    })),
  };
  await enqueuePropertyChangeWebhooks(tx, propertyChanges);
  await enqueuePropertyChangeRuleRuns(tx, propertyChanges);

  const after = await rowSnapshots(tx, context.database.id, rows, revisionIds);
  return rows.map((row, index) => {
    const snapshot = after.get(row.itemId);
    const patch = patches[index];
    if (
      !snapshot ||
      [...patch].some(
        ([propertyId, valueJson]) =>
          snapshot.values.get(propertyId) !== valueJson,
      ) ||
      (row.title !== undefined && snapshot.document.title !== row.title.trim())
    ) {
      throw new Error(
        "Patched row readback did not match the requested values.",
      );
    }
    const plan = planned[index];
    return {
      itemId: row.itemId,
      documentId: row.documentId,
      outcome:
        plan.titleChanged || plan.changedPropertyIds.length > 0
          ? "updated"
          : "unchanged",
      affected: {
        title: plan.titleChanged,
        propertyIds: plan.changedPropertyIds.sort(),
      },
      revisions: { before: plan.snapshot.revision, after: snapshot.revision },
      readback: {
        verified: true,
        ...(row.title !== undefined ? { title: snapshot.document.title } : {}),
        propertyValues: Object.fromEntries(
          [...patch.keys()]
            .sort()
            .map((propertyId) => [
              propertyId,
              parsePropertyValue(snapshot.values.get(propertyId)!),
            ]),
        ),
        // The whole row, like update receipts, so a caller can guard its
        // next write to any property; propertyValues stays the patched ones.
        ...snapshotGenerationMaps(context, snapshot),
      },
    };
  });
}

export async function patchDatabaseRows(
  input: PatchDatabaseRowsMutationInput,
  ctx?: ActionRunContext,
): Promise<ContentDatabaseRowPatchBatchResult> {
  const rows = canonicalRowPatches(input.rows);
  const initial = await loadContext(input.target, "editor");
  await assertRowEditorAccess(rows);
  const inputDigest = rowPatchPayloadDigest(input, rows);
  const replay = await replayRowPatchReceipt(
    initial,
    input.idempotencyKey,
    inputDigest,
    rows,
  );
  if (replay) return replay;
  assertSchema(initial, input.expectedSchemaRevision);
  const patches = await normalizeRowPatches(initial, rows);
  return withMutationLocks(initial.database, async () => {
    try {
      return await patchRowsTransaction(
        input,
        initial,
        rows,
        patches,
        inputDigest,
        ctx,
      );
    } catch (error) {
      // Another instance committed this key first. Replay its receipt, or
      // report the key reuse, instead of surfacing the unique violation.
      if (!isUniqueConstraintError(error)) throw error;
      const raced = await replayRowPatchReceipt(
        initial,
        input.idempotencyKey,
        inputDigest,
        rows,
      );
      if (raced) return raced;
      throw error;
    }
  });
}

function* alongside<T, U>(
  left: Iterable<T>,
  right: Iterable<U>,
): Generator<[T, U]> {
  const others = right[Symbol.iterator]();
  for (const item of left) {
    const other = others.next();
    if (other.done) return;
    yield [item, other.value];
  }
}

function assertRowsCurrent(
  rows: CanonicalRowPatch[],
  snapshots: Map<string, RowSnapshot>,
): RowSnapshot[] {
  const current: RowSnapshot[] = [];
  const unavailable: RowPatchIssue[] = [];
  for (const [index, row] of rows.entries()) {
    const snapshot = snapshots.get(row.itemId);
    const actual = snapshot?.revision;
    if (snapshot && actual === row.expectedRowRevision) {
      current.push(snapshot);
      continue;
    }
    unavailable.push({
      index,
      itemId: row.itemId,
      documentId: row.documentId,
      ...(actual === undefined
        ? { reason: "not_found" }
        : {
            reason: "stale_revision",
            expected: row.expectedRowRevision,
            actual,
          }),
    });
  }
  const missing = unavailable.some((issue) => issue.reason === "not_found");
  rowPatchIssues(
    missing ? "ROW_NOT_FOUND" : "ROW_REVISION_CONFLICT",
    "Some rows are not active members of this collection or changed since they were read; nothing was written. Reread the listed rows before retrying.",
    unavailable,
    missing ? 404 : 409,
  );
  return current;
}

function assertPropertyGenerationsGuardable(
  context: MutationContext,
  rows: CanonicalRowPatch[],
) {
  const unguardable = rows.flatMap((row, index) => {
    const propertyIds = unguardablePropertyIds(
      row.expectedPropertyGenerations,
      context.definitions,
    );
    return propertyIds.length
      ? [{ index, itemId: row.itemId, documentId: row.documentId, propertyIds }]
      : [];
  });
  if (unguardable.length)
    throw propertyNotGuardableError({ rows: unguardable });
}

async function assertPropertyGenerationsCurrent(
  db: Db,
  rows: CanonicalRowPatch[],
  options: { lock: boolean },
) {
  const findConflicts = options.lock
    ? propertyGenerationConflicts
    : unlockedPropertyGenerationConflicts;
  const generationConflicts = await findConflicts(
    db,
    rows.map((row) => ({
      documentId: row.documentId,
      expected: row.expectedPropertyGenerations,
    })),
  );
  if (generationConflicts.size) {
    throw propertyGenerationConflictError({
      rows: rows.flatMap((row, index) => {
        const conflicts = generationConflicts.get(row.documentId);
        return conflicts
          ? [
              {
                index,
                itemId: row.itemId,
                documentId: row.documentId,
                conflicts,
              },
            ]
          : [];
      }),
    });
  }
}

export interface RowPatchPlanRow {
  title: string;
  newTitle?: string;
  changes: Array<{
    name: string;
    type: DocumentPropertyType;
    optionsJson: string;
    now: string | undefined;
    after: string;
  }>;
}

export async function planRowPatches(
  input: PatchDatabaseRowsMutationInput,
  ctx?: CallProvenance,
): Promise<RowPatchPlanRow[]> {
  const rows = canonicalRowPatches(input.rows);
  const context = await loadContext(input.target, "editor");
  await assertRowEditorAccess(rows);
  const db = getDb();
  const replay = await replayRowPatchReceipt(
    context,
    input.idempotencyKey,
    rowPatchPayloadDigest(input, rows),
    rows,
  );
  if (replay) return [];
  assertSchema(context, input.expectedSchemaRevision);
  const patches = await normalizeRowPatches(context, rows);
  assertPropertyGenerationsGuardable(context, rows);
  const snapshots = assertRowsCurrent(
    rows,
    await rowSnapshots(
      db,
      context.database.id,
      rows,
      revisionPropertyIds(context),
    ),
  );
  await assertPropertyGenerationsCurrent(db, rows, { lock: false });
  const definitions = new Map(
    context.definitions.map((definition) => [definition.id, definition]),
  );
  const plan: RowPatchPlanRow[] = [];
  const retitled: string[] = [];
  for (const [[row, snapshot], patch] of alongside(
    alongside(rows, snapshots),
    patches,
  )) {
    const title = row.title?.trim();
    const newTitle =
      title !== undefined && title !== snapshot.document.title
        ? title
        : undefined;
    if (newTitle !== undefined) {
      assertSourceAllowsPageEdit(snapshot.document);
      assertAgentsMayEditPageText(snapshot.document, ctx);
      retitled.push(row.documentId);
    }
    plan.push({
      title: snapshot.document.title,
      ...(newTitle !== undefined ? { newTitle } : {}),
      changes: [...patch].flatMap(([propertyId, after]) => {
        const now = snapshot.values.get(propertyId);
        if (now === after) return [];
        const definition = definitions.get(propertyId);
        if (!definition) {
          throw new ActionContractError(
            `Property ${propertyId} is not in this collection's schema.`,
            { errorCode: "UNKNOWN_PROPERTY", statusCode: 400 },
          );
        }
        return [
          {
            name: definition.name,
            type: definition.type as DocumentPropertyType,
            optionsJson: definition.optionsJson,
            now,
            after,
          },
        ];
      }),
    });
  }
  await assertLocalFolderAllowsPagesEdit(db, retitled);
  return plan;
}

export async function currentRowRevisions(
  target: DatabaseMutationTargetInput,
  rows: ReadonlyArray<{ itemId: string; documentId: string }>,
): Promise<{ schemaRevision: string; rows: Map<string, string> }> {
  const context = await loadContext(target, "viewer");
  const snapshots = await rowSnapshots(
    getDb(),
    context.database.id,
    rows,
    revisionPropertyIds(context),
  );
  return {
    schemaRevision: context.schemaRevision,
    rows: new Map(
      [...snapshots].map(([itemId, snapshot]) => [itemId, snapshot.revision]),
    ),
  };
}

function patchRowsTransaction(
  input: PatchDatabaseRowsMutationInput,
  initial: MutationContext,
  rows: CanonicalRowPatch[],
  patches: Map<string, string>[],
  inputDigest: string,
  ctx: ActionRunContext | undefined,
): Promise<ContentDatabaseRowPatchBatchResult> {
  return getDb().transaction(async (tx) => {
    const db = tx as unknown as Db;
    await lockContentDatabaseMutation(db, initial.database.id);
    // Access can be revoked while this call waits for the collection lock,
    // so recheck editor access on the collection page and every row here.
    const databaseDocumentId = initial.database.documentId;
    const editable = await editableDocumentIds(db, [databaseDocumentId]);
    if (!editable.has(databaseDocumentId)) {
      throw new ForbiddenError(
        `Requires editor role on document ${databaseDocumentId}`,
      );
    }
    await assertRowEditorAccess(rows, db);
    // The collection lock serializes every row, block, and batch writer, so
    // a receipt committed by any of them is visible here.
    const lockedReplay = await replayRowPatchReceipt(
      initial,
      input.idempotencyKey,
      inputDigest,
      rows,
      db,
    );
    if (lockedReplay) return lockedReplay;
    const locked = await loadContext(input.target, "editor", db, true);
    assertSchema(locked, input.expectedSchemaRevision);
    const rowReceipts = await patchRowsInsideTransaction(
      db,
      locked,
      rows,
      patches,
      ctx,
    );
    const now = new Date().toISOString();
    await touchContentDatabase(db, locked.database.id, now);
    const updated = rowReceipts.filter(
      (receipt) => receipt.outcome === "updated",
    ).length;
    const result: ContentDatabaseRowPatchBatchResult = {
      receipt: {
        receiptId: nanoid(),
        target: {
          authorityScope: authorityScopeForContext(locked),
          spaceId: locked.database.spaceId!,
          databaseId: locked.database.id,
          databaseDocumentId: locked.database.documentId,
        },
        schemaRevision: locked.schemaRevision,
        idempotency: {
          key: input.idempotencyKey,
          result: "applied",
          payloadDigest: inputDigest,
        },
        counts: {
          requested: rows.length,
          updated,
          unchanged: rows.length - updated,
        },
        rows: rowReceipts,
      },
    };
    // One receipt under the exact key keeps key reuse detectable across row,
    // block, and batch mutations. Its row columns describe the first patched
    // row; resultJson carries every row's receipt for replay.
    const [first] = rowReceipts;
    await db.insert(schema.contentDatabaseRowMutationReceipts).values({
      id: result.receipt.receiptId,
      ownerEmail: locked.database.ownerEmail,
      orgId: locked.database.orgId,
      spaceId: locked.database.spaceId!,
      databaseId: locked.database.id,
      databaseDocumentId: locked.database.documentId,
      operation: ROW_PATCH_RECEIPT_OPERATION,
      itemId: first.itemId,
      documentId: first.documentId,
      idempotencyKey: input.idempotencyKey,
      payloadDigest: inputDigest,
      schemaRevision: locked.schemaRevision,
      preRowRevision: first.revisions.before,
      postRowRevision: first.revisions.after,
      resultJson: JSON.stringify(result),
      createdAt: now,
      updatedAt: now,
    });
    return result;
  });
}
