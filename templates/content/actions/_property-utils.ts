import { alias } from "@agent-native/core/db/schema";
import { parseIconValue } from "@agent-native/core/icons";
import {
  accessFilter,
  assertAccess,
  resolveAccess,
} from "@agent-native/core/sharing";
import {
  and,
  asc,
  eq,
  inArray,
  isNull,
  or,
  sql,
  type InferSelectModel,
} from "drizzle-orm";

import { getDb, schema } from "../server/db/index.js";
import { lockLegacyBodyWrites } from "../server/lib/document-body-revision.js";
import { firstRow } from "../server/lib/first-row.js";
import type {
  ContentDatabaseFilter,
  ContentDatabaseFilterMode,
  ContentDatabaseSort,
  ContentDatabaseView,
  ContentDatabaseViewConfig,
  ContentDatabaseColumnCalculation,
  ContentDatabaseRowDensity,
  ContentDatabaseOpenPagesIn,
  DocumentProperty,
} from "../shared/api.js";
import { blocksFieldId } from "../shared/blocks-field-identity.js";
import { contentDatabaseItemLayoutField } from "../shared/database-item-layout.js";
import {
  CONTENT_FORM_RESPONSE_ANONYMOUS,
  contentFormResponseValue,
  DEFAULT_BLOCKS_FIELD_NAME,
  defaultPropertyOptions,
  evaluatePropertyFormula,
  formulaValueText,
  isBlocksPropertyType,
  isComputedPropertyType,
  isEmptyPropertyValue,
  isPrimaryBlocksField,
  isSubItemsParentProperty,
  normalizePropertyValue,
  resolveBlocksFieldValue,
  normalizePropertyVisibility,
  parsePropertyOptions,
  parsePropertyValue,
  serializePropertyOptions,
  serializePropertyValue,
  type DocumentPropertyOptions,
  type DocumentPropertyType,
  type DocumentPropertyValue,
} from "../shared/properties.js";
import {
  contentDatabaseSourceManagedPropertyIds,
  contentDatabaseSourceWritebackPropertyIds,
} from "../shared/source-field-policy.js";
import { chunks } from "./_batch-utils.js";
import { readBlocksFieldIdentities } from "./_blocks-field-identity.js";
import {
  nextAppendPosition,
  propertyDefinitionsPositionScope,
  withPositionLock,
} from "./_position-utils.js";
import {
  recordPropertyChangeIds,
  type StoredPropertyChangeIds,
} from "./_property-generations.js";
import {
  resolveSubItemTargets,
  withBlockingValues,
  withRelationTargets,
} from "./_relation-values.js";

type DocumentRow = InferSelectModel<typeof schema.documents>;
type ContentDatabaseRow = InferSelectModel<typeof schema.contentDatabases>;
type ContentDatabaseSummaryRow = Pick<
  ContentDatabaseRow,
  | "id"
  | "documentId"
  | "title"
  | "systemRole"
  | "viewConfigJson"
  | "createdAt"
  | "updatedAt"
> &
  Partial<Pick<ContentDatabaseRow, "spaceId" | "naturalKeyPropertyId">>;
type ContentDatabaseItemRow = InferSelectModel<
  typeof schema.contentDatabaseItems
>;
type DbClient = ReturnType<typeof getDb>;
type PropertyDefinitionRow = InferSelectModel<
  typeof schema.documentPropertyDefinitions
>;

/**
 * A database's property definitions (in display order) and its source field
 * bindings. Read once per request and pass it down; every list helper below
 * would otherwise re-read both.
 */
export type DatabasePropertySchema = {
  definitions: PropertyDefinitionRow[];
  sourceFields: Array<{
    propertyId: string | null;
    writeOwner: string;
    readOnly: number;
    mappingType: string;
    sourceFieldKey: string;
    sourceType: string;
    sourceTable: string;
    sourceMetadataJson: string;
  }>;
  sourceManagedPropertyIds: Set<string>;
  sourceWritebackPropertyIds: Set<string>;
};

export async function readDatabasePropertySchema(
  db: DbClient,
  databaseId: string,
): Promise<DatabasePropertySchema> {
  const [definitions, sourceFields] = await Promise.all([
    db
      .select()
      .from(schema.documentPropertyDefinitions)
      .where(eq(schema.documentPropertyDefinitions.databaseId, databaseId))
      .orderBy(asc(schema.documentPropertyDefinitions.position)),
    db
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
      .where(eq(schema.contentDatabaseSources.databaseId, databaseId)),
  ]);
  return {
    definitions,
    sourceFields,
    sourceManagedPropertyIds:
      contentDatabaseSourceManagedPropertyIds(sourceFields),
    sourceWritebackPropertyIds:
      contentDatabaseSourceWritebackPropertyIds(sourceFields),
  };
}

export function sourceSavesValueEdits(
  schema: Pick<DatabasePropertySchema, "sourceWritebackPropertyIds">,
  propertyId: string,
  type: string,
) {
  return (
    schema.sourceWritebackPropertyIds.has(propertyId) &&
    type !== "relation" &&
    !isBlocksPropertyType(type as DocumentPropertyType)
  );
}

export function sourceAllowsValueEdit(
  schema: Pick<
    DatabasePropertySchema,
    "sourceManagedPropertyIds" | "sourceWritebackPropertyIds"
  >,
  propertyId: string,
  type: string,
) {
  return (
    !schema.sourceManagedPropertyIds.has(propertyId) ||
    sourceSavesValueEdits(schema, propertyId, type)
  );
}

export function nanoid(size = 12): string {
  const chars =
    "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
  let id = "";
  const bytes = crypto.getRandomValues(new Uint8Array(size));
  for (const byte of bytes) id += chars[byte % chars.length];
  return id;
}

export function computedPropertyValue(
  type: DocumentPropertyType,
  document: DocumentRow,
  context: {
    databaseRowNumber?: number | null | undefined;
    formResponse?: string[] | undefined;
  } = {},
): DocumentPropertyValue {
  switch (type) {
    case "form_response":
      return context.formResponse ?? null;
    case "id":
      return context.databaseRowNumber ?? document.id;
    case "created_time":
      return document.createdAt;
    case "created_by":
      return document.ownerEmail;
    case "last_edited_time":
      return document.updatedAt;
    case "last_edited_by":
      return document.ownerEmail;
    default:
      return null;
  }
}

export async function getDatabaseForDocument(
  documentId: string,
): Promise<ContentDatabaseRow | null> {
  const db = getDb();
  const [database] = await db
    .select()
    .from(schema.contentDatabases)
    .where(
      and(
        eq(schema.contentDatabases.documentId, documentId),
        isNull(schema.contentDatabases.deletedAt),
      ),
    );
  return database ?? null;
}

export async function getDatabaseMembershipForDocument(
  documentId: string,
): Promise<{
  item: ContentDatabaseItemRow;
  database: ContentDatabaseRow;
} | null> {
  const db = getDb();
  const [row] = await db
    .select({
      item: schema.contentDatabaseItems,
      database: schema.contentDatabases,
    })
    .from(schema.contentDatabaseItems)
    .innerJoin(
      schema.contentDatabases,
      eq(schema.contentDatabases.id, schema.contentDatabaseItems.databaseId),
    )
    .where(
      and(
        eq(schema.contentDatabaseItems.documentId, documentId),
        isNull(schema.contentDatabases.deletedAt),
      ),
    );
  return row ?? null;
}

export async function resolvePropertyDatabaseForDocument(
  document: DocumentRow,
  databaseId?: string,
  role: "viewer" | "editor" | "admin" = "viewer",
  options: { requireDatabaseAccess?: boolean } = {},
): Promise<ContentDatabaseRow | null> {
  if (databaseId) {
    const database = await getDatabaseById(databaseId);
    if (!database) throw new Error(`Database "${databaseId}" not found`);
    if (options.requireDatabaseAccess !== false) {
      await assertAccess("document", database.documentId, role, undefined, {
        skipResourceBody: true,
      });
    }
    if (database.documentId === document.id) return database;

    const db = getDb();
    const [membership] = await db
      .select({ id: schema.contentDatabaseItems.id })
      .from(schema.contentDatabaseItems)
      .where(
        and(
          eq(schema.contentDatabaseItems.databaseId, databaseId),
          eq(schema.contentDatabaseItems.documentId, document.id),
        ),
      );
    if (!membership) {
      throw new Error("Document is not part of this database.");
    }
    return database;
  }

  const ownedDatabase = await getDatabaseForDocument(document.id);
  if (ownedDatabase) return ownedDatabase;
  const membership = await getDatabaseMembershipForDocument(document.id);
  return membership?.database ?? null;
}

export async function getDatabaseById(
  databaseId: string,
): Promise<ContentDatabaseRow | null> {
  const db = getDb();
  const [database] = await db
    .select()
    .from(schema.contentDatabases)
    .where(
      and(
        eq(schema.contentDatabases.id, databaseId),
        isNull(schema.contentDatabases.deletedAt),
      ),
    );
  return database ?? null;
}

export function serializeDatabase(
  database: ContentDatabaseSummaryRow,
  description = "",
) {
  return {
    id: database.id,
    documentId: database.documentId,
    spaceId: database.spaceId,
    title: database.title,
    systemRole: database.systemRole,
    naturalKeyPropertyId: database.naturalKeyPropertyId,
    description,
    viewConfig: parseDatabaseViewConfig(database.viewConfigJson),
    createdAt: database.createdAt,
    updatedAt: database.updatedAt,
  };
}

export function parseDatabaseViewConfig(
  value: string | null | undefined,
): ContentDatabaseViewConfig {
  if (!value) return defaultDatabaseViewConfig();
  let parsed: Partial<ContentDatabaseViewConfig>;
  try {
    parsed = JSON.parse(value) as Partial<ContentDatabaseViewConfig>;
  } catch {
    return defaultDatabaseViewConfig();
  }
  return normalizeDatabaseViewConfig(parsed);
}

export function serializeDatabaseViewConfig(
  value: Partial<ContentDatabaseViewConfig>,
) {
  return JSON.stringify(normalizeDatabaseViewConfig(value));
}

export function defaultDatabaseViewConfig(
  type: ContentDatabaseView["type"] = "table",
  values: Partial<Omit<ContentDatabaseView, "id" | "name" | "type">> = {},
): ContentDatabaseViewConfig {
  const view = defaultDatabaseView(values, type);
  return {
    activeViewId: view.id,
    views: [view],
    sorts: view.sorts,
    filters: view.filters,
    columnWidths: view.columnWidths,
  };
}

function normalizeDatabaseViewConfig(
  value: Partial<ContentDatabaseViewConfig> | null | undefined,
): ContentDatabaseViewConfig {
  const legacySorts = Array.isArray(value?.sorts)
    ? value.sorts.filter(isDatabaseSort)
    : [];
  const legacyFilters = Array.isArray(value?.filters)
    ? value.filters.filter(isDatabaseFilter)
    : [];
  const legacyColumnWidths = normalizeColumnWidths(value?.columnWidths);
  const views = Array.isArray(value?.views)
    ? value.views
        .map((view) => normalizeDatabaseView(view))
        .filter((view): view is ContentDatabaseView => !!view)
    : [];
  const normalizedViews =
    views.length > 0
      ? views
      : [
          defaultDatabaseView({
            sorts: legacySorts,
            filters: legacyFilters,
            columnWidths: legacyColumnWidths,
          }),
        ];
  const activeViewId =
    typeof value?.activeViewId === "string" &&
    normalizedViews.some((view) => view.id === value.activeViewId)
      ? value.activeViewId
      : normalizedViews[0]?.id;
  const activeView =
    normalizedViews.find((view) => view.id === activeViewId) ??
    normalizedViews[0] ??
    defaultDatabaseView();

  return {
    activeViewId: activeView.id,
    views: normalizedViews,
    sorts: activeView.sorts,
    filters: activeView.filters,
    columnWidths: activeView.columnWidths,
  };
}

function defaultDatabaseView(
  values: Partial<Omit<ContentDatabaseView, "id" | "name" | "type">> = {},
  type: ContentDatabaseView["type"] = "table",
): ContentDatabaseView {
  return {
    id: "default",
    name:
      type === "board"
        ? "Board"
        : type === "list"
          ? "List"
          : type === "gallery"
            ? "Gallery"
            : type === "calendar"
              ? "Calendar"
              : type === "timeline"
                ? "Timeline"
                : type === "form"
                  ? "Form"
                  : "Table",
    type: type === "sidebar" ? "table" : type,
    icon: values.icon ?? null,
    sorts: values.sorts ?? [],
    filters: values.filters ?? [],
    filterMode: normalizeDatabaseFilterMode(values.filterMode),
    columnWidths: values.columnWidths ?? {},
    groupByPropertyId: values.groupByPropertyId ?? null,
    datePropertyId: values.datePropertyId ?? null,
    endDatePropertyId: values.endDatePropertyId ?? null,
    hiddenPropertyIds: values.hiddenPropertyIds ?? [],
    propertyOrderIds: values.propertyOrderIds ?? [],
    tableColumnOrderIds: values.tableColumnOrderIds ?? [],
    collapsedGroupIds: values.collapsedGroupIds ?? [],
    hideEmptyGroups: values.hideEmptyGroups === true,
    ...subItemViewFields(values),
    calculations: values.calculations ?? {},
    wrapCells: values.wrapCells === true,
    columnWrapOverrides: normalizeColumnWrapOverrides(
      values.columnWrapOverrides,
    ),
    frozenThroughColumnId: normalizeFrozenThroughColumnId(
      values.frozenThroughColumnId,
    ),
    rowDensity: normalizeDatabaseRowDensity(values.rowDensity),
    openPagesIn: normalizeDatabaseOpenPagesIn(values.openPagesIn),
    formQuestions: normalizeDatabaseFormQuestions(values.formQuestions),
    ...contentDatabaseItemLayoutField(values.itemLayout),
  };
}

function subItemViewFields(view: {
  nestSubItems?: unknown;
  collapsedSubItemIds?: string[] | undefined;
}): Pick<ContentDatabaseView, "nestSubItems" | "collapsedSubItemIds"> {
  return {
    ...(typeof view.nestSubItems === "boolean"
      ? { nestSubItems: view.nestSubItems }
      : {}),
    ...(view.collapsedSubItemIds
      ? { collapsedSubItemIds: view.collapsedSubItemIds }
      : {}),
  };
}

function normalizeDatabaseView(value: unknown): ContentDatabaseView | null {
  if (!value || typeof value !== "object") return null;
  const view = value as Partial<ContentDatabaseView>;
  if (typeof view.id !== "string" || !view.id.trim()) return null;
  const retiredSidebar = view.type === "sidebar";
  const type =
    view.type === "board" ||
    view.type === "list" ||
    view.type === "gallery" ||
    view.type === "calendar" ||
    view.type === "timeline" ||
    view.type === "form"
      ? view.type
      : "table";
  return {
    id: view.id,
    name:
      typeof view.name === "string" && view.name.trim()
        ? retiredSidebar && view.name.trim() === "Sidebar"
          ? "Table"
          : view.name.trim()
        : defaultDatabaseView({}, type).name,
    type,
    icon:
      view.icon === undefined || view.icon === null
        ? null
        : parseIconValue(view.icon),
    sorts: Array.isArray(view.sorts) ? view.sorts.filter(isDatabaseSort) : [],
    filters: Array.isArray(view.filters)
      ? view.filters.filter(isDatabaseFilter)
      : [],
    filterMode: normalizeDatabaseFilterMode(view.filterMode),
    columnWidths: normalizeColumnWidths(view.columnWidths),
    groupByPropertyId:
      typeof view.groupByPropertyId === "string" && view.groupByPropertyId
        ? view.groupByPropertyId
        : null,
    datePropertyId:
      typeof view.datePropertyId === "string" && view.datePropertyId
        ? view.datePropertyId
        : null,
    endDatePropertyId:
      typeof view.endDatePropertyId === "string" && view.endDatePropertyId
        ? view.endDatePropertyId
        : null,
    hiddenPropertyIds: normalizeStringList(view.hiddenPropertyIds),
    propertyOrderIds: normalizeStringList(view.propertyOrderIds),
    tableColumnOrderIds: normalizeStringList(view.tableColumnOrderIds),
    collapsedGroupIds: normalizeStringList(view.collapsedGroupIds),
    hideEmptyGroups: view.hideEmptyGroups === true,
    ...subItemViewFields({
      nestSubItems: view.nestSubItems,
      collapsedSubItemIds: Array.isArray(view.collapsedSubItemIds)
        ? normalizeStringList(view.collapsedSubItemIds)
        : undefined,
    }),
    calculations: normalizeCalculations(view.calculations),
    wrapCells: view.wrapCells === true,
    columnWrapOverrides: normalizeColumnWrapOverrides(view.columnWrapOverrides),
    frozenThroughColumnId: normalizeFrozenThroughColumnId(
      view.frozenThroughColumnId,
    ),
    rowDensity: normalizeDatabaseRowDensity(view.rowDensity),
    openPagesIn: normalizeDatabaseOpenPagesIn(view.openPagesIn),
    formQuestions: normalizeDatabaseFormQuestions(view.formQuestions),
    ...contentDatabaseItemLayoutField(view.itemLayout),
  };
}

function normalizeDatabaseFormQuestions(value: unknown) {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value.flatMap((candidate) => {
    if (!candidate || typeof candidate !== "object") return [];
    const question = candidate as {
      key?: unknown;
      enabled?: unknown;
      required?: unknown;
    };
    const key = typeof question.key === "string" ? question.key.trim() : "";
    if (!key || seen.has(key)) return [];
    seen.add(key);
    return [
      {
        key,
        enabled: question.enabled !== false,
        required: question.required === true,
      },
    ];
  });
}

function normalizeDatabaseFilterMode(
  value: unknown,
): ContentDatabaseFilterMode {
  return value === "or" ? "or" : "and";
}

function normalizeDatabaseRowDensity(
  value: unknown,
): ContentDatabaseRowDensity {
  if (value === "compact" || value === "comfortable") return value;
  return "default";
}

function normalizeDatabaseOpenPagesIn(
  value: unknown,
): ContentDatabaseOpenPagesIn {
  return value === "full_page" ? "full_page" : "preview";
}

function normalizeCalculations(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const entries = Object.entries(value).filter(
    (entry): entry is [string, ContentDatabaseColumnCalculation] =>
      typeof entry[0] === "string" && isDatabaseColumnCalculation(entry[1]),
  );
  return Object.fromEntries(entries);
}

function normalizeColumnWrapOverrides(value: unknown) {
  if (value === undefined) return {};
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Database column wrap overrides must be a boolean map.");
  }
  const entries = Object.entries(value);
  if (
    entries.some(
      ([columnId, wrap]) => columnId.length === 0 || typeof wrap !== "boolean",
    )
  ) {
    throw new Error("Database column wrap overrides must be a boolean map.");
  }
  return Object.fromEntries(entries) as Record<string, boolean>;
}

function normalizeFrozenThroughColumnId(value: unknown) {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value === "string" && value.length > 0) return value;
  throw new Error(
    "Database frozen-through column must be a non-empty column ID or null.",
  );
}

function isDatabaseColumnCalculation(
  value: unknown,
): value is ContentDatabaseColumnCalculation {
  return (
    value === "count_all" ||
    value === "count_values" ||
    value === "count_empty" ||
    value === "count_unique" ||
    value === "percent_filled" ||
    value === "percent_empty" ||
    value === "count_checked" ||
    value === "count_unchecked" ||
    value === "percent_checked" ||
    value === "percent_unchecked" ||
    value === "sum" ||
    value === "average" ||
    value === "median" ||
    value === "min" ||
    value === "max" ||
    value === "range" ||
    value === "date_range"
  );
}

function isDatabaseSort(value: unknown): value is ContentDatabaseSort {
  if (!value || typeof value !== "object") return false;
  const sort = value as Partial<ContentDatabaseSort>;
  return (
    typeof sort.key === "string" &&
    typeof sort.label === "string" &&
    (sort.direction === "asc" || sort.direction === "desc")
  );
}

function isDatabaseFilter(value: unknown): value is ContentDatabaseFilter {
  if (!value || typeof value !== "object") return false;
  const filter = value as Partial<ContentDatabaseFilter>;
  return (
    typeof filter.key === "string" &&
    typeof filter.label === "string" &&
    typeof filter.operator === "string" &&
    typeof filter.value === "string"
  );
}

function normalizeColumnWidths(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const entries = Object.entries(value).filter(
    (entry): entry is [string, number] => {
      const [key, width] = entry;
      return (
        typeof key === "string" &&
        typeof width === "number" &&
        Number.isFinite(width)
      );
    },
  );
  return Object.fromEntries(entries);
}

function normalizeStringList(value: unknown) {
  return Array.isArray(value)
    ? [
        ...new Set(
          value.filter((item): item is string => typeof item === "string"),
        ),
      ]
    : [];
}

export async function listPropertiesForDocument(
  document: DocumentRow,
  databaseId?: string,
  options: {
    requireDatabaseAccess?: boolean;
    /** The caller's own resolvePropertyDatabaseForDocument result. */
    database?: ContentDatabaseRow | null;
    /** Filled with the change IDs of the value rows read. */
    changeIds?: StoredPropertyChangeIds;
  } = {},
) {
  const database =
    options.database === undefined
      ? await resolvePropertyDatabaseForDocument(
          document,
          databaseId,
          "viewer",
          options,
        )
      : options.database;
  if (!database) return [];
  return listPropertiesForDatabase(database.id, document, {
    includeContainerDerivedValues: options.requireDatabaseAccess !== false,
    changeIds: options.changeIds,
  });
}

export async function listPropertiesForAllDocumentDatabases(
  document: DocumentRow,
  options: { requireDatabaseAccess?: boolean } = {},
) {
  const db = getDb();
  const memberships = await db
    .select({ databaseId: schema.contentDatabaseItems.databaseId })
    .from(schema.contentDatabaseItems)
    .where(eq(schema.contentDatabaseItems.documentId, document.id));
  const membershipIds = memberships.map((membership) => membership.databaseId);
  const databases = await db
    .select({
      id: schema.contentDatabases.id,
      documentId: schema.contentDatabases.documentId,
    })
    .from(schema.contentDatabases)
    .where(
      and(
        isNull(schema.contentDatabases.deletedAt),
        membershipIds.length > 0
          ? or(
              eq(schema.contentDatabases.documentId, document.id),
              inArray(schema.contentDatabases.id, membershipIds),
            )
          : eq(schema.contentDatabases.documentId, document.id),
      ),
    )
    .orderBy(asc(schema.contentDatabases.id));

  const properties = [];
  for (const database of databases) {
    if (
      options.requireDatabaseAccess !== false &&
      !(await resolveAccess("document", database.documentId))
    ) {
      continue;
    }
    properties.push(
      ...(await listPropertiesForDatabase(database.id, document, {
        includeContainerDerivedValues: options.requireDatabaseAccess !== false,
      })),
    );
  }
  return properties;
}

export async function listPropertiesForDatabase(
  databaseId: string,
  valueDocument?: DocumentRow,
  options: {
    includeContainerDerivedValues?: boolean;
    propertySchema?: DatabasePropertySchema;
    /** Filled with the change IDs of the value rows read. */
    changeIds?: StoredPropertyChangeIds;
  } = {},
): Promise<DocumentProperty[]> {
  const db = getDb();
  const { definitions, sourceManagedPropertyIds, sourceWritebackPropertyIds } =
    options.propertySchema ??
    (await readDatabasePropertySchema(db, databaseId));

  if (definitions.length === 0) return [];
  const includeContainerDerivedValues =
    options.includeContainerDerivedValues !== false;
  const [values, databaseRowNumber, blockContentByPropertyId, formResponses] =
    await Promise.all([
      valueDocument
        ? db
            .select()
            .from(schema.documentPropertyValues)
            .where(
              eq(schema.documentPropertyValues.documentId, valueDocument.id),
            )
        : [],
      valueDocument &&
      includeContainerDerivedValues &&
      definitions.some((definition) => definition.type === "id")
        ? databaseRowNumberForDocument(databaseId, valueDocument.id)
        : undefined,
      valueDocument
        ? blockFieldContentsForDocument(valueDocument.id)
        : new Map<string, string>(),
      valueDocument &&
      definitions.some((definition) => definition.type === "form_response")
        ? contentFormResponsesByDocumentId(databaseId, [valueDocument.id])
        : new Map<string, string[]>(),
    ]);
  if (options.changeIds) recordPropertyChangeIds(options.changeIds, values);

  const valueByPropertyId = new Map(
    values.map((value) => [value.propertyId, value]),
  );

  const blocksFieldIdentityById = valueDocument
    ? await readBlocksFieldIdentities({
        db,
        fields: definitions.flatMap((definition) => {
          const type = definition.type as DocumentPropertyType;
          if (!isBlocksPropertyType(type)) return [];
          const options = parsePropertyOptions(definition.optionsJson);
          return [
            {
              documentId: valueDocument.id,
              propertyId: definition.id,
              markdown: resolveBlocksFieldValue({
                options,
                documentBody: valueDocument.content,
                blockFieldContent: blockContentByPropertyId.get(definition.id),
              }),
            },
          ];
        }),
      })
    : new Map();

  const properties = definitions.map((definition) => {
    const type = definition.type as DocumentPropertyType;
    const storedValue = valueByPropertyId.get(definition.id);
    const storedOptions = parsePropertyOptions(definition.optionsJson);
    const options =
      !includeContainerDerivedValues && type === "relation"
        ? { relation: { databaseId: null } }
        : !includeContainerDerivedValues && type === "rollup"
          ? {
              rollup: {
                relationPropertyId: null,
                targetPropertyId: null,
                aggregation: storedOptions.rollup?.aggregation ?? "count",
              },
            }
          : storedOptions;
    const value =
      valueDocument && isComputedPropertyType(type) && type !== "formula"
        ? computedPropertyValue(type, valueDocument, {
            databaseRowNumber,
            formResponse: formResponses.get(valueDocument.id),
          })
        : valueDocument && isBlocksPropertyType(type)
          ? resolveBlocksFieldValue({
              options,
              documentBody: valueDocument.content,
              blockFieldContent: blockContentByPropertyId.get(definition.id),
            })
          : parsePropertyValue(storedValue?.valueJson);
    return {
      definition: {
        id: definition.id,
        databaseId: definition.databaseId,
        systemRole: definition.systemRole as
          | import("../shared/api.js").DocumentPropertySystemRole
          | null,
        name: definition.name,
        type,
        description: definition.description,
        icon: definition.icon ? parseIconValue(definition.icon) : null,
        visibility: normalizePropertyVisibility(definition.visibility),
        options,
        position: definition.position,
        createdAt: definition.createdAt,
        updatedAt: definition.updatedAt,
      },
      value:
        !includeContainerDerivedValues &&
        (type === "relation" || isComputedPropertyType(type))
          ? null
          : value,
      editable:
        includeContainerDerivedValues &&
        !definition.systemRole &&
        !isComputedPropertyType(type) &&
        sourceAllowsValueEdit(
          { sourceManagedPropertyIds, sourceWritebackPropertyIds },
          definition.id,
          type,
        ),
      ...(sourceSavesValueEdits(
        { sourceWritebackPropertyIds },
        definition.id,
        type,
      )
        ? { sourceWriteback: true }
        : {}),
      ...(valueDocument && isBlocksPropertyType(type)
        ? {
            blocksField: blocksFieldIdentityById.get(
              blocksFieldId(valueDocument.id, definition.id),
            ),
          }
        : {}),
    };
  });

  if (!valueDocument) return properties;

  const valuesByName = Object.fromEntries(
    properties
      .filter((property) => property.definition.type !== "formula")
      .map((property) => [property.definition.name, property.value]),
  );

  const evaluatedProperties = properties.map((property) =>
    property.definition.type === "formula"
      ? {
          ...property,
          value: evaluatePropertyFormula(
            property.definition.options.formula,
            valuesByName,
          ),
        }
      : property,
  );

  if (!includeContainerDerivedValues) {
    return evaluatedProperties.map((property) =>
      property.definition.type === "rollup"
        ? { ...property, value: null }
        : property,
    );
  }
  const [withBlocking = []] = await withBlockingValues(db, [
    { documentId: valueDocument.id, properties: evaluatedProperties },
  ]);
  const [withRollups = []] = await withRollupValues([withBlocking]);
  const [withTargets = []] = await withRelationTargets(db, [withRollups]);
  return Promise.all(
    withTargets.map(async (property) =>
      isSubItemsParentProperty(property.definition) &&
      property.definition.options.relation?.databaseId === databaseId
        ? {
            ...property,
            subItems: await resolveSubItemTargets(db, {
              databaseId,
              propertyId: property.definition.id,
              documentId: valueDocument.id,
            }),
          }
        : property,
    ),
  );
}

export function serializePropertyDefinition(
  definition: typeof schema.documentPropertyDefinitions.$inferSelect,
) {
  const type = definition.type as DocumentPropertyType;
  return {
    id: definition.id,
    databaseId: definition.databaseId,
    systemRole: definition.systemRole as
      | import("../shared/api.js").DocumentPropertySystemRole
      | null,
    name: definition.name,
    type,
    description: definition.description,
    visibility: normalizePropertyVisibility(definition.visibility),
    options: parsePropertyOptions(definition.optionsJson),
    position: definition.position,
    createdAt: definition.createdAt,
    updatedAt: definition.updatedAt,
  };
}

function propertyValueKey(documentId: string, propertyId: string) {
  return `${documentId}\0${propertyId}`;
}

export async function listPropertiesForDatabaseDocuments(
  databaseId: string,
  valueDocuments: DocumentRow[],
  options: {
    /**
     * Blocks field identities need each document's full body: the primary
     * field is the body itself. List reads project documents without
     * `content`, so asking for identities there would report every field as
     * stale against an empty body (and reconcile one diff per row).
     */
    includeBlocksFieldIdentity: boolean;
    propertySchema?: DatabasePropertySchema;
    /** Filled with the change IDs of the value rows read. */
    changeIds?: StoredPropertyChangeIds;
  },
): Promise<Map<string, DocumentProperty[]>> {
  const db = getDb();
  const result = new Map<string, DocumentProperty[]>();
  if (valueDocuments.length === 0) return result;
  const { definitions, sourceManagedPropertyIds, sourceWritebackPropertyIds } =
    options.propertySchema ??
    (await readDatabasePropertySchema(db, databaseId));
  if (definitions.length === 0) {
    for (const document of valueDocuments) result.set(document.id, []);
    return result;
  }

  const documentIds = valueDocuments.map((document) => document.id);
  const propertyIds = definitions.map((definition) => definition.id);
  const hasAdditionalBlocksFields = definitions.some((definition) => {
    const type = definition.type as DocumentPropertyType;
    return (
      isBlocksPropertyType(type) &&
      !isPrimaryBlocksField(parsePropertyOptions(definition.optionsJson))
    );
  });
  const [values, rowNumberByDocumentId, blockContentRows, formResponses] =
    await Promise.all([
      Promise.all(
        chunks(documentIds, 200).flatMap((documentIdChunk) =>
          chunks(propertyIds, 200).map((propertyIdChunk) =>
            db
              .select()
              .from(schema.documentPropertyValues)
              .where(
                and(
                  inArray(
                    schema.documentPropertyValues.documentId,
                    documentIdChunk,
                  ),
                  inArray(
                    schema.documentPropertyValues.propertyId,
                    propertyIdChunk,
                  ),
                ),
              ),
          ),
        ),
      ).then((groups) => groups.flat()),
      definitions.some((definition) => definition.type === "id")
        ? databaseRowNumbersByDocumentId(databaseId)
        : new Map<string, number>(),
      hasAdditionalBlocksFields
        ? Promise.all(
            chunks(documentIds, 200).map((documentIdChunk) =>
              db
                .select({
                  documentId: schema.documentBlockFieldContents.documentId,
                  propertyId: schema.documentBlockFieldContents.propertyId,
                  content: schema.documentBlockFieldContents.content,
                })
                .from(schema.documentBlockFieldContents)
                .where(
                  inArray(
                    schema.documentBlockFieldContents.documentId,
                    documentIdChunk,
                  ),
                ),
            ),
          ).then((groups) => groups.flat())
        : [],
      definitions.some((definition) => definition.type === "form_response")
        ? contentFormResponsesByDocumentId(databaseId, documentIds)
        : new Map<string, string[]>(),
    ]);
  if (options.changeIds) recordPropertyChangeIds(options.changeIds, values);
  const valueByDocumentAndProperty = new Map(
    values.map((value) => [
      propertyValueKey(value.documentId, value.propertyId),
      value,
    ]),
  );
  const blockContentByDocumentAndProperty = new Map(
    blockContentRows.map((row) => [
      propertyValueKey(row.documentId, row.propertyId),
      row.content ?? "",
    ]),
  );

  const blocksFieldIdentityById = options.includeBlocksFieldIdentity
    ? await readBlocksFieldIdentities({
        db,
        fields: valueDocuments.flatMap((document) =>
          definitions.flatMap((definition) => {
            const type = definition.type as DocumentPropertyType;
            if (!isBlocksPropertyType(type)) return [];
            const options = parsePropertyOptions(definition.optionsJson);
            return [
              {
                documentId: document.id,
                propertyId: definition.id,
                markdown: resolveBlocksFieldValue({
                  options,
                  documentBody: document.content,
                  blockFieldContent: blockContentByDocumentAndProperty.get(
                    propertyValueKey(document.id, definition.id),
                  ),
                }),
              },
            ];
          }),
        ),
      })
    : null;

  // Parsed once and shared by every row: a select's options can be large.
  const propertyDefinitions = definitions.map(serializePropertyDefinition);
  const propertyLists = valueDocuments.map((document) => {
    const properties = definitions.map((definition, index) => {
      const propertyDefinition = propertyDefinitions[index]!;
      const storedValue = valueByDocumentAndProperty.get(
        propertyValueKey(document.id, definition.id),
      );
      const value =
        isComputedPropertyType(propertyDefinition.type) &&
        propertyDefinition.type !== "formula"
          ? computedPropertyValue(propertyDefinition.type, document, {
              databaseRowNumber: rowNumberByDocumentId.get(document.id),
              formResponse: formResponses.get(document.id),
            })
          : isBlocksPropertyType(propertyDefinition.type)
            ? resolveBlocksFieldValue({
                options: propertyDefinition.options,
                documentBody: document.content,
                blockFieldContent: blockContentByDocumentAndProperty.get(
                  propertyValueKey(document.id, definition.id),
                ),
              })
            : parsePropertyValue(storedValue?.valueJson);
      return {
        definition: propertyDefinition,
        value,
        editable:
          !definition.systemRole &&
          !isComputedPropertyType(propertyDefinition.type) &&
          sourceAllowsValueEdit(
            { sourceManagedPropertyIds, sourceWritebackPropertyIds },
            definition.id,
            propertyDefinition.type,
          ),
        ...(sourceSavesValueEdits(
          { sourceWritebackPropertyIds },
          definition.id,
          propertyDefinition.type,
        )
          ? { sourceWriteback: true }
          : {}),
        ...(blocksFieldIdentityById &&
        isBlocksPropertyType(propertyDefinition.type)
          ? {
              blocksField: blocksFieldIdentityById.get(
                blocksFieldId(document.id, definition.id),
              ),
            }
          : {}),
      };
    });

    const valuesByName = Object.fromEntries(
      properties
        .filter((property) => property.definition.type !== "formula")
        .map((property) => [property.definition.name, property.value]),
    );
    return properties.map((property) =>
      property.definition.type === "formula"
        ? {
            ...property,
            value: evaluatePropertyFormula(
              property.definition.options.formula,
              valuesByName,
            ),
          }
        : property,
    );
  });

  const withBlocking = await withBlockingValues(
    db,
    valueDocuments.map((document, index) => ({
      documentId: document.id,
      properties: propertyLists[index] ?? [],
    })),
  );
  const withTargets = await withRelationTargets(
    db,
    await withRollupValues(withBlocking),
  );
  valueDocuments.forEach((document, index) => {
    result.set(document.id, withTargets[index]!);
  });
  return result;
}

type RollupPlan = {
  aggregation: string;
  linkedDocumentIds: string[];
  targetProperty: DocumentProperty | null;
};

function rollupPlan(
  property: DocumentProperty,
  properties: DocumentProperty[],
): RollupPlan {
  const config = property.definition.options.rollup;
  const relationPropertyId = config?.relationPropertyId ?? null;
  const targetPropertyId = config?.targetPropertyId ?? null;
  const relationProperty = relationPropertyId
    ? properties.find(
        (candidate) => candidate.definition.id === relationPropertyId,
      )
    : null;
  return {
    aggregation: config?.aggregation ?? "count",
    linkedDocumentIds: relationValueIds(relationProperty?.value),
    targetProperty: targetPropertyId
      ? (properties.find(
          (candidate) => candidate.definition.id === targetPropertyId,
        ) ?? null)
      : null,
  };
}

function rollupReadsLinkedValues(plan: RollupPlan) {
  return (
    plan.aggregation !== "count" &&
    plan.linkedDocumentIds.length > 0 &&
    plan.targetProperty !== null
  );
}

/**
 * Evaluate every rollup in `propertyLists` (one list per row) with one
 * linked-value read per rollup property across all rows, not one per row.
 */
async function withRollupValues(
  propertyLists: DocumentProperty[][],
): Promise<DocumentProperty[][]> {
  if (
    !propertyLists.some((properties) =>
      properties.some((property) => property.definition.type === "rollup"),
    )
  ) {
    return propertyLists;
  }
  const requests = new Map<
    string,
    { targetProperty: DocumentProperty; documentIds: Set<string> }
  >();
  for (const properties of propertyLists) {
    for (const property of properties) {
      if (property.definition.type !== "rollup") continue;
      const plan = rollupPlan(property, properties);
      if (!rollupReadsLinkedValues(plan)) continue;
      let request = requests.get(property.definition.id);
      if (!request) {
        request = {
          targetProperty: plan.targetProperty!,
          documentIds: new Set(),
        };
        requests.set(property.definition.id, request);
      }
      for (const id of plan.linkedDocumentIds) request.documentIds.add(id);
    }
  }
  const linkedValuesByRollupId = new Map(
    await Promise.all(
      [...requests].map(async ([rollupId, request]) => {
        const valueByDocumentId = new Map<string, DocumentPropertyValue>();
        for (const ids of chunks([...request.documentIds], 500)) {
          const values = await propertyValuesForLinkedDocuments(
            ids,
            request.targetProperty,
          );
          ids.forEach((id, index) => {
            valueByDocumentId.set(id, values[index] ?? null);
          });
        }
        return [rollupId, valueByDocumentId] as const;
      }),
    ),
  );
  return propertyLists.map((properties) =>
    properties.map((property) => {
      if (property.definition.type !== "rollup") return property;
      const plan = rollupPlan(property, properties);
      const valueByDocumentId = linkedValuesByRollupId.get(
        property.definition.id,
      );
      return {
        ...property,
        value: aggregateRollup(
          plan,
          plan.linkedDocumentIds.map(
            (id) => valueByDocumentId?.get(id) ?? null,
          ),
        ),
      };
    }),
  );
}

function aggregateRollup(
  plan: RollupPlan,
  linkedValues: DocumentPropertyValue[],
): DocumentPropertyValue {
  const { aggregation } = plan;
  if (aggregation === "count") return plan.linkedDocumentIds.length;
  if (!rollupReadsLinkedValues(plan)) return null;
  const filledValues = linkedValues.filter(
    (value) => !isEmptyPropertyValue(value),
  );

  if (aggregation === "count_values") return filledValues.length;
  if (aggregation === "count_unique") {
    return new Set(filledValues.map((value) => formulaValueText(value))).size;
  }

  const numbers = filledValues
    .map((value) => Number(formulaValueText(value)))
    .filter((value) => Number.isFinite(value));
  if (numbers.length === 0) return null;
  if (aggregation === "sum") {
    return numbers.reduce((total, value) => total + value, 0);
  }
  if (aggregation === "average") {
    return numbers.reduce((total, value) => total + value, 0) / numbers.length;
  }
  if (aggregation === "min") return Math.min(...numbers);
  if (aggregation === "max") return Math.max(...numbers);
  return null;
}

function relationValueIds(value: DocumentPropertyValue | undefined) {
  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === "string");
  }
  if (typeof value === "string" && value.trim()) return [value.trim()];
  return [];
}

async function propertyValuesForLinkedDocuments(
  documentIds: string[],
  property: DocumentProperty,
) {
  const db = getDb();
  const docs = await db
    .select()
    .from(schema.documents)
    .where(
      and(
        inArray(schema.documents.id, documentIds),
        accessFilter(schema.documents, schema.documentShares),
      ),
    );
  const docById = new Map(docs.map((doc) => [doc.id, doc]));
  const accessibleDocumentIds = docs.map((doc) => doc.id);

  if (isComputedPropertyType(property.definition.type)) {
    const rowNumberByDocumentId =
      property.definition.type === "id" && property.definition.databaseId
        ? await databaseRowNumbersByDocumentId(property.definition.databaseId)
        : new Map<string, number>();
    const formResponses =
      property.definition.type === "form_response" &&
      property.definition.databaseId
        ? await contentFormResponsesByDocumentId(
            property.definition.databaseId,
            accessibleDocumentIds,
          )
        : new Map<string, string[]>();
    return documentIds.map((documentId) => {
      const doc = docById.get(documentId);
      return doc
        ? computedPropertyValue(property.definition.type, doc, {
            databaseRowNumber: rowNumberByDocumentId.get(documentId),
            formResponse: formResponses.get(documentId),
          })
        : null;
    });
  }

  if (accessibleDocumentIds.length === 0) {
    return documentIds.map(() => null);
  }

  if (isBlocksPropertyType(property.definition.type)) {
    const blockFieldRows = isPrimaryBlocksField(property.definition.options)
      ? []
      : await db
          .select({
            documentId: schema.documentBlockFieldContents.documentId,
            content: schema.documentBlockFieldContents.content,
          })
          .from(schema.documentBlockFieldContents)
          .where(
            and(
              inArray(
                schema.documentBlockFieldContents.documentId,
                accessibleDocumentIds,
              ),
              eq(
                schema.documentBlockFieldContents.propertyId,
                property.definition.id,
              ),
            ),
          );
    const blockFieldContentByDocumentId = new Map(
      blockFieldRows.map((row) => [row.documentId, row.content]),
    );
    return documentIds.map((documentId) => {
      const doc = docById.get(documentId);
      return doc
        ? resolveBlocksFieldValue({
            options: property.definition.options,
            documentBody: doc.content,
            blockFieldContent: blockFieldContentByDocumentId.get(documentId),
          })
        : null;
    });
  }

  const storedValues = await db
    .select()
    .from(schema.documentPropertyValues)
    .where(
      and(
        inArray(
          schema.documentPropertyValues.documentId,
          accessibleDocumentIds,
        ),
        eq(schema.documentPropertyValues.propertyId, property.definition.id),
      ),
    );
  const valueByDocumentId = new Map(
    storedValues.map((value) => [
      value.documentId,
      parsePropertyValue(value.valueJson),
    ]),
  );
  return documentIds.map(
    (documentId) => valueByDocumentId.get(documentId) ?? null,
  );
}

export async function contentFormResponsesByDocumentId(
  databaseId: string,
  documentIds: readonly string[],
): Promise<Map<string, string[]>> {
  const responses = new Map<string, string[]>();
  if (documentIds.length === 0) return responses;
  const db = getDb();
  const database = firstRow(
    await db
      .select({ viewConfigJson: schema.contentDatabases.viewConfigJson })
      .from(schema.contentDatabases)
      .where(eq(schema.contentDatabases.id, databaseId)),
  );
  const formNames = new Map(
    parseDatabaseViewConfig(database?.viewConfigJson)
      .views.filter((view) => view.type === "form")
      .map((view) => [view.id, view.name] as const),
  );
  const submissions = (
    await Promise.all(
      chunks([...documentIds], 200).map((documentIdChunk) =>
        db
          .select({
            documentId: schema.contentFormSubmissions.documentId,
            viewId: schema.contentFormSubmissions.viewId,
            senderKind: schema.contentFormSubmissions.senderKind,
            senderEmail: schema.contentFormSubmissions.senderEmail,
            createdAt: schema.contentFormSubmissions.createdAt,
          })
          .from(schema.contentFormSubmissions)
          .where(
            and(
              eq(schema.contentFormSubmissions.databaseId, databaseId),
              inArray(
                schema.contentFormSubmissions.documentId,
                documentIdChunk,
              ),
            ),
          ),
      ),
    )
  )
    .flat()
    .sort((left, right) => left.createdAt.localeCompare(right.createdAt));
  for (const submission of submissions) {
    if (responses.has(submission.documentId)) continue;
    responses.set(
      submission.documentId,
      contentFormResponseValue({
        viewId: submission.viewId,
        form: formNames.get(submission.viewId) ?? "",
        sender:
          submission.senderKind === "signed_in" && submission.senderEmail
            ? submission.senderEmail
            : CONTENT_FORM_RESPONSE_ANONYMOUS,
      }),
    );
  }
  return responses;
}

async function databaseRowNumbersByDocumentId(databaseId: string) {
  const db = getDb();
  const items = await db
    .select({
      documentId: schema.contentDatabaseItems.documentId,
    })
    .from(schema.contentDatabaseItems)
    .where(eq(schema.contentDatabaseItems.databaseId, databaseId))
    .orderBy(
      asc(schema.contentDatabaseItems.position),
      asc(schema.contentDatabaseItems.createdAt),
      asc(schema.contentDatabaseItems.id),
    );
  return new Map(
    items.map((item, index) => [item.documentId, index + 1] as const),
  );
}

async function databaseRowNumberForDocument(
  databaseId: string,
  documentId: string,
): Promise<number | undefined> {
  const db = getDb();
  const item = schema.contentDatabaseItems;
  const earlierItems = alias(item, "row_number_earlier_items");
  const [row] = await db
    .select({
      rowNumber: sql<number>`(${db
        .select({ count: sql<number>`count(*)::int` })
        .from(earlierItems)
        .where(
          and(
            eq(earlierItems.databaseId, item.databaseId),
            sql`(${earlierItems.position}, ${earlierItems.createdAt}, ${earlierItems.id}) <= (${item.position}, ${item.createdAt}, ${item.id})`,
          ),
        )})`,
    })
    .from(item)
    .where(
      and(eq(item.databaseId, databaseId), eq(item.documentId, documentId)),
    );
  return row?.rowNumber;
}

export function optionsForNewProperty(
  type: DocumentPropertyType,
  options?: DocumentPropertyOptions,
) {
  return serializePropertyOptions(options ?? defaultPropertyOptions(type));
}

export function normalizedValueJson(
  type: DocumentPropertyType,
  value: unknown,
) {
  return serializePropertyValue(normalizePropertyValue(type, value));
}

export async function blockFieldContentsForDocument(
  documentId: string,
): Promise<Map<string, string>> {
  const db = getDb();
  const rows = await db
    .select({
      propertyId: schema.documentBlockFieldContents.propertyId,
      content: schema.documentBlockFieldContents.content,
    })
    .from(schema.documentBlockFieldContents)
    .where(eq(schema.documentBlockFieldContents.documentId, documentId));
  return new Map(rows.map((row) => [row.propertyId, row.content ?? ""]));
}

export async function readBlockFieldContent(
  documentId: string,
  propertyId: string,
): Promise<string> {
  const db = getDb();
  const [row] = await db
    .select({ content: schema.documentBlockFieldContents.content })
    .from(schema.documentBlockFieldContents)
    .where(
      and(
        eq(schema.documentBlockFieldContents.documentId, documentId),
        eq(schema.documentBlockFieldContents.propertyId, propertyId),
      ),
    );
  return row?.content ?? "";
}

export async function writeBlockFieldContent(args: {
  documentId: string;
  propertyId: string;
  ownerEmail: string;
  content: string;
  now: string;
}): Promise<void> {
  const db = getDb();
  await db
    .insert(schema.documentBlockFieldContents)
    .values({
      id: nanoid(),
      ownerEmail: args.ownerEmail,
      documentId: args.documentId,
      propertyId: args.propertyId,
      content: args.content,
      createdAt: args.now,
      updatedAt: args.now,
    })
    .onConflictDoUpdate({
      target: [
        schema.documentBlockFieldContents.documentId,
        schema.documentBlockFieldContents.propertyId,
      ],
      set: { content: args.content, updatedAt: args.now },
    });
}

export async function writePrimaryBlocksContent(args: {
  documentId: string;
  content: string;
  now: string;
}): Promise<void> {
  await assertAccess("document", args.documentId, "editor");
  await getDb().transaction(async (tx) => {
    const legacy = await lockLegacyBodyWrites(tx, [args.documentId], {
      operation: "writePrimaryBlocksContent",
      content: args.content,
    });
    await tx
      .update(schema.documents)
      .set({
        content: args.content,
        bodyRevision: legacy.bodyRevision(args.content),
        updatedAt: args.now,
      })
      .where(eq(schema.documents.id, args.documentId));
  });
}

export async function getPropertyDefinitionForDatabase(args: {
  propertyId: string;
  databaseId: string;
  ownerEmail: string;
}) {
  const db = getDb();
  const [definition] = await db
    .select()
    .from(schema.documentPropertyDefinitions)
    .where(
      and(
        eq(schema.documentPropertyDefinitions.id, args.propertyId),
        eq(schema.documentPropertyDefinitions.ownerEmail, args.ownerEmail),
        eq(schema.documentPropertyDefinitions.databaseId, args.databaseId),
      ),
    );
  return definition ?? null;
}

export async function countBlocksFieldsForDatabase(
  databaseId: string,
): Promise<number> {
  const db = getDb();
  const definitions = await db
    .select({ type: schema.documentPropertyDefinitions.type })
    .from(schema.documentPropertyDefinitions)
    .where(eq(schema.documentPropertyDefinitions.databaseId, databaseId));
  return definitions.filter((definition) =>
    isBlocksPropertyType(definition.type as DocumentPropertyType),
  ).length;
}

async function findExistingPrimaryBlocksDefinition(
  databaseId: string,
  db: DbClient = getDb(),
): Promise<string | null> {
  const definitions = await db
    .select({
      id: schema.documentPropertyDefinitions.id,
      type: schema.documentPropertyDefinitions.type,
      optionsJson: schema.documentPropertyDefinitions.optionsJson,
    })
    .from(schema.documentPropertyDefinitions)
    .where(eq(schema.documentPropertyDefinitions.databaseId, databaseId));
  const primary = definitions.find(
    (definition) =>
      isBlocksPropertyType(definition.type as DocumentPropertyType) &&
      isPrimaryBlocksField(parsePropertyOptions(definition.optionsJson)),
  );
  return primary?.id ?? null;
}

export async function seedDefaultBlocksField(args: {
  databaseId: string;
  ownerEmail: string;
  orgId: string | null;
  now: string;
  db?: DbClient;
}): Promise<string | null> {
  const db = args.db ?? getDb();

  const id = `blocks_primary_${args.databaseId}`;

  const existingPrimary = await findExistingPrimaryBlocksDefinition(
    args.databaseId,
    db,
  );
  if (existingPrimary) {
    await db
      .update(schema.contentDatabases)
      .set({
        primaryBlocksPropertyId: existingPrimary,
        blocksSeeded: 1,
        updatedAt: args.now,
      })
      .where(
        and(
          eq(schema.contentDatabases.id, args.databaseId),
          sql`primary_blocks_property_id IS NULL`,
        ),
      );
    return existingPrimary;
  }

  const [database] = await db
    .select({
      primaryId: schema.contentDatabases.primaryBlocksPropertyId,
      blocksSeeded: schema.contentDatabases.blocksSeeded,
    })
    .from(schema.contentDatabases)
    .where(eq(schema.contentDatabases.id, args.databaseId));
  if (!database) return null;
  if (database.primaryId) return database.primaryId;
  if (database.blocksSeeded === 1) return null;

  await withPositionLock(
    propertyDefinitionsPositionScope(args.databaseId),
    async () => {
      const [maxPos] = await db
        .select({ max: sql<unknown>`COALESCE(MAX(position), -1)` })
        .from(schema.documentPropertyDefinitions)
        .where(
          eq(schema.documentPropertyDefinitions.databaseId, args.databaseId),
        );

      await db
        .insert(schema.documentPropertyDefinitions)
        .values({
          id,
          ownerEmail: args.ownerEmail,
          orgId: args.orgId,
          databaseId: args.databaseId,
          name: DEFAULT_BLOCKS_FIELD_NAME,
          type: "blocks",
          visibility: "always_show",
          optionsJson: serializePropertyOptions({ blocks: { primary: true } }),
          position: nextAppendPosition(maxPos?.max),
          createdAt: args.now,
          updatedAt: args.now,
        })
        .onConflictDoNothing();
    },
  );

  const claim = await db
    .update(schema.contentDatabases)
    .set({
      primaryBlocksPropertyId: id,
      blocksSeeded: 1,
      updatedAt: args.now,
    })
    .where(
      and(
        eq(schema.contentDatabases.id, args.databaseId),
        sql`primary_blocks_property_id IS NULL`,
        sql`blocks_seeded = 0`,
      ),
    )
    .returning({ id: schema.contentDatabases.primaryBlocksPropertyId });

  if (claim[0]?.id === id) return id;

  const [afterClaim] = await db
    .select({ primaryId: schema.contentDatabases.primaryBlocksPropertyId })
    .from(schema.contentDatabases)
    .where(eq(schema.contentDatabases.id, args.databaseId));
  if (afterClaim?.primaryId) return afterClaim.primaryId;

  await db
    .delete(schema.documentPropertyDefinitions)
    .where(eq(schema.documentPropertyDefinitions.id, id));
  return null;
}

// One-time startup repair for LEGACY databases that have never been seeded —
// i.e. databases created before the Blocks type existed and which have NO
// primary Blocks field yet (blocks_seeded = 0). Their `documents.content` body
// still works; seeding the primary field exposes it as a first-class property.
//
// Runs at boot from the migration plugin, NOT from any read path, so opening a
// shared/legacy row never triggers a write. Uses each database's own owner/org
// (no request context). Idempotent: the atomic claim in seedDefaultBlocksField
// makes re-runs no-ops, and databases whose primary was intentionally deleted
// (blocks_seeded = 1) are skipped.
export async function repairUnseededBlocksFields(): Promise<number> {
  const db = getDb();
  const databases = await db
    .select({
      id: schema.contentDatabases.id,
      ownerEmail: schema.contentDatabases.ownerEmail,
      orgId: schema.contentDatabases.orgId,
    })
    .from(schema.contentDatabases)
    .where(eq(schema.contentDatabases.blocksSeeded, 0));

  const now = new Date().toISOString();
  let seeded = 0;
  for (const database of databases) {
    await seedDefaultBlocksField({
      databaseId: database.id,
      ownerEmail: database.ownerEmail,
      orgId: database.orgId ?? null,
      now,
    });
    seeded += 1;
  }
  return seeded;
}
