import { defineAction } from "@agent-native/core/action";
import {
  readAppState,
  readAppStateForCurrentTab,
} from "@agent-native/core/application-state";
import { accessFilter, resolveAccess } from "@agent-native/core/sharing";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import {
  agentDatabaseMembership,
  pagesAboveDocumentIds,
  pagesAboveLeftOut,
} from "../server/lib/agent-leave-out.js";
import { readDocumentContextPath } from "../server/lib/document-context.js";
import {
  documentDiscoveryFilter,
  parseDocumentFavorite,
  parseDocumentHideFromSearch,
} from "../server/lib/documents.js";
import type {
  ContentDatabaseColumnCalculation,
  ContentDatabaseFilterMode,
  ContentDatabaseItem,
  ContentDatabaseOpenPagesIn,
  ContentDatabaseResponse,
  ContentDatabaseRowDensity,
  ContentDatabaseView,
  ContentDatabaseViewType,
  DocumentProperty,
} from "../shared/api.js";
import {
  CLIP_EMBED_BLOCK_TYPE,
  isClipRecordingId,
} from "../shared/clip-embed-block.js";
import { normalizeContentDatabaseItemLayout } from "../shared/database-item-layout.js";
import { databaseColumnWrapsByDefault } from "../shared/database-table-column-sizing.js";
import {
  databaseColumnWraps,
  databaseFrozenColumnIds,
  databaseTableColumnIds,
} from "../shared/database-table-columns.js";
import {
  isRegistryBlockId,
  registryBlockSpecByType,
} from "../shared/nfm-registry.js";
import {
  documentPropertyDateKey,
  formulaValueText,
  isEmptyPropertyValue,
} from "../shared/properties.js";
import { documentContentPreview } from "../shared/screen-document-preview.js";
import {
  filterDatabaseContainedDocuments,
  getContentDatabaseResponse,
  getDatabaseByDocumentId,
  getDatabaseItemByDocumentId,
  serializeDatabaseMembership,
} from "./_database-utils.js";
import { accessibleDocumentIds } from "./_document-access.js";
import {
  listPropertiesForDocument,
  serializeDatabase,
} from "./_property-utils.js";

type ScreenTreeDocument = Pick<
  typeof schema.documents.$inferSelect,
  | "id"
  | "parentId"
  | "title"
  | "icon"
  | "isFavorite"
  | "hideFromSearch"
  | "visibility"
>;

type ScreenTreeDatabase = Parameters<typeof serializeDatabase>[0];

export function serializeDocumentTreeItemForScreen(
  document: ScreenTreeDocument,
  database?: ScreenTreeDatabase | null,
) {
  return {
    id: document.id,
    parentId: document.parentId,
    title: document.title || "Untitled",
    icon: document.icon || undefined,
    isFavorite: parseDocumentFavorite(document.isFavorite),
    hideFromSearch: parseDocumentHideFromSearch(document.hideFromSearch),
    visibility: document.visibility,
    database: database ? serializeDatabase(database) : undefined,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function stringValue(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function numberValue(value: unknown) {
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : undefined;
}

function rowDensityValue(
  value: unknown,
): ContentDatabaseRowDensity | undefined {
  if (value === "compact" || value === "default" || value === "comfortable") {
    return value;
  }
  return undefined;
}

function openPagesInValue(
  value: unknown,
): ContentDatabaseOpenPagesIn | undefined {
  if (value === "preview" || value === "full_page") return value;
  return undefined;
}

function filterModeValue(
  value: unknown,
): ContentDatabaseFilterMode | undefined {
  if (value === "and" || value === "or") return value;
  return undefined;
}

function arrayValue(value: unknown) {
  return Array.isArray(value) ? value : undefined;
}

function frozenColumnIdsValue(
  value: unknown,
  intendedFrozenColumnIds: readonly string[],
) {
  if (
    !Array.isArray(value) ||
    value.some((columnId) => typeof columnId !== "string" || !columnId)
  ) {
    return undefined;
  }
  if (
    value.length > intendedFrozenColumnIds.length ||
    value.some((columnId, index) => columnId !== intendedFrozenColumnIds[index])
  ) {
    return undefined;
  }
  return value as string[];
}

function recordValue(value: unknown) {
  return isRecord(value) ? value : undefined;
}

function databaseViewTypeValue(
  value: unknown,
): ContentDatabaseViewType | undefined {
  if (
    value === "table" ||
    value === "board" ||
    value === "list" ||
    value === "gallery" ||
    value === "calendar" ||
    value === "timeline" ||
    value === "form"
  ) {
    return value;
  }
  return undefined;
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

function propertyValueTextForScreen(
  property: ContentDatabaseResponse["properties"][number],
) {
  const value = property.value;
  if (value === null || value === undefined || value === "") return "";
  if (Array.isArray(value)) {
    return value
      .map(
        (id) =>
          property.definition.options.options?.find(
            (option) => option.id === id,
          )?.name ?? id,
      )
      .join(" ");
  }
  if (
    property.definition.type === "select" ||
    property.definition.type === "status"
  ) {
    return (
      property.definition.options.options?.find(
        (option) =>
          option.id ===
          (typeof value === "string" ? value : (JSON.stringify(value) ?? "")),
      )?.name ??
      (typeof value === "string" ? value : (JSON.stringify(value) ?? ""))
    );
  }
  if (property.definition.type === "checkbox") {
    return value ? "Checked" : "Unchecked";
  }
  return formulaValueText(value);
}

export const DATABASE_CURRENT_VIEW_VISIBLE_ITEM_LIMIT = 50;

interface ContentSelectionAppState {
  documentId?: unknown;
  collapsed?: unknown;
  selectedBlock?: unknown;
  interactiveBlock?: unknown;
  selectedText?: unknown;
  textTruncated?: unknown;
  blockText?: unknown;
  heading?: unknown;
}

function readSelectedBlock(value: unknown) {
  if (!value || typeof value !== "object") return null;
  const { blockType, blockId, recordingId } = value as Record<string, unknown>;
  // The browser writes this state and the hint quotes it, so only values
  // Content itself would write get through.
  if (
    typeof blockType !== "string" ||
    !registryBlockSpecByType(blockType) ||
    !isRegistryBlockId(blockId)
  ) {
    return null;
  }
  return {
    blockType,
    blockId,
    ...(blockType === CLIP_EMBED_BLOCK_TYPE && isClipRecordingId(recordingId)
      ? { recordingId }
      : {}),
  };
}

function readInteractiveBlock(value: unknown) {
  if (!value || typeof value !== "object") return null;
  const { title, blockId, number, whole } = value as Record<string, unknown>;
  if (typeof number !== "number" || !Number.isSafeInteger(number)) return null;
  return {
    number,
    title: typeof title === "string" ? title : null,
    blockId:
      typeof blockId === "string" && /^[\w-]{1,200}$/.test(blockId)
        ? blockId
        : null,
    whole: whole === true,
  };
}

export function buildSelectionScreenSection(
  selection: unknown,
  openDocumentId: string | undefined,
): Record<string, unknown> | null {
  if (!selection || typeof selection !== "object") return null;
  const state = selection as ContentSelectionAppState;
  if (
    typeof state.documentId !== "string" ||
    !openDocumentId ||
    state.documentId !== openDocumentId
  ) {
    return null;
  }

  const heading = typeof state.heading === "string" ? state.heading : null;
  const blockText = typeof state.blockText === "string" ? state.blockText : "";

  const selectedBlock = readSelectedBlock(state.selectedBlock);
  if (selectedBlock) {
    return {
      documentId: state.documentId,
      collapsed: false,
      selectedBlock,
      heading,
      hint:
        `The user selected a whole ${selectedBlock.blockType} block. It is the tag with id="${selectedBlock.blockId}" in get-document's body` +
        (selectedBlock.recordingId
          ? `; it plays Clips recording ${selectedBlock.recordingId}.`
          : "."),
    };
  }

  const interactive = readInteractiveBlock(state.interactiveBlock);
  const interactiveBlock = interactive && {
    number: interactive.number,
    title: interactive.title,
    blockId: interactive.blockId,
  };
  if (interactive?.whole) {
    return {
      documentId: state.documentId,
      collapsed: false,
      interactiveBlock,
      heading,
      hint: `The user selected a whole interactive HTML block: "html interactive" fence number ${interactive.number} in get-document's body. Change its HTML with small edit-document edits; the page runs the new version as soon as they save.`,
    };
  }

  if (state.collapsed === true || typeof state.selectedText !== "string") {
    return {
      documentId: state.documentId,
      collapsed: true,
      ...(interactiveBlock ? { interactiveBlock } : {}),
      blockText,
      heading,
      hint: "Cursor position only; no text is selected. Call get-document for full body access before editing.",
    };
  }

  return {
    documentId: state.documentId,
    collapsed: false,
    selectedText: state.selectedText,
    textTruncated: state.textTruncated === true,
    ...(interactiveBlock ? { interactiveBlock } : {}),
    blockText,
    heading,
    hint:
      "To edit this exact text, call edit-document with find set to selectedText above (verbatim) and replace set to the new text; " +
      "id, baseRevision, and idempotencyKey are all required and come from get-document.",
  };
}

function propertyForDatabaseItem(
  item: ContentDatabaseItem,
  property: DocumentProperty,
) {
  return (
    item.properties.find(
      (candidate) => candidate.definition.id === property.definition.id,
    ) ?? property
  );
}

function calculationRecord(value: unknown) {
  const record = recordValue(value);
  if (!record) return undefined;
  return Object.fromEntries(
    Object.entries(record).filter(
      (entry): entry is [string, ContentDatabaseColumnCalculation] =>
        typeof entry[0] === "string" && isDatabaseColumnCalculation(entry[1]),
    ),
  );
}

function booleanRecord(value: unknown) {
  const record = recordValue(value);
  if (!record) return undefined;
  return Object.fromEntries(
    Object.entries(record).filter(
      (entry): entry is [string, boolean] =>
        entry[0].length > 0 && typeof entry[1] === "boolean",
    ),
  );
}

function orderDatabasePropertiesForScreen(
  properties: DocumentProperty[],
  view: Pick<ContentDatabaseView, "propertyOrderIds"> | null,
) {
  const propertyById = new Map(
    properties.map((property) => [property.definition.id, property]),
  );
  const ordered = (view?.propertyOrderIds ?? [])
    .map((id) => propertyById.get(id))
    .filter((property): property is DocumentProperty => !!property);
  const orderedIds = new Set(ordered.map((property) => property.definition.id));
  return [
    ...ordered,
    ...properties.filter((property) => !orderedIds.has(property.definition.id)),
  ];
}

function isDatabasePropertyVisibleForScreen(
  property: DocumentProperty,
  items: ContentDatabaseItem[],
  view: Pick<ContentDatabaseView, "hiddenPropertyIds"> | null,
) {
  if (property.definition.visibility === "always_hide") return false;
  if ((view?.hiddenPropertyIds ?? []).includes(property.definition.id)) {
    return false;
  }
  if (property.definition.visibility !== "hide_when_empty") return true;

  return items.some(
    (item) =>
      !isEmptyPropertyValue(propertyForDatabaseItem(item, property).value),
  );
}

function visibleDatabasePropertiesForScreen(
  response: ContentDatabaseResponse,
  activeView: ContentDatabaseView | null,
) {
  return orderDatabasePropertiesForScreen(
    response.properties,
    activeView,
  ).filter((property) =>
    isDatabasePropertyVisibleForScreen(property, response.items, activeView),
  );
}

function databaseDatePropertyForScreen(
  view: Pick<ContentDatabaseView, "type" | "datePropertyId"> | null,
  properties: DocumentProperty[],
) {
  if (!view || (view.type !== "calendar" && view.type !== "timeline")) {
    return null;
  }
  const dateProperties = properties.filter(
    (property) =>
      property.definition.type === "date" ||
      property.definition.type === "created_time" ||
      property.definition.type === "last_edited_time",
  );
  return (
    dateProperties.find(
      (property) => property.definition.id === view.datePropertyId,
    ) ??
    dateProperties.find((property) => property.definition.type === "date") ??
    dateProperties[0] ??
    null
  );
}

function databaseViewSummariesForScreen(
  navigation: unknown,
  response: ContentDatabaseResponse,
) {
  const navigationViews = arrayValue(navigation)
    ?.map((view) => {
      const record = recordValue(view);
      const id = stringValue(record?.id);
      const name = stringValue(record?.name);
      const type = databaseViewTypeValue(record?.type);
      if (!id || !name || !type) return null;
      return { id, name, type };
    })
    .filter((view): view is Pick<ContentDatabaseView, "id" | "name" | "type"> =>
      Boolean(view),
    );

  if (navigationViews && navigationViews.length > 0) {
    return navigationViews;
  }

  return response.database.viewConfig.views.map((view) => ({
    id: view.id,
    name: view.name,
    type: view.type,
  }));
}

function databaseCalculationSummariesForScreen(
  calculations: Record<string, ContentDatabaseColumnCalculation>,
  items: ContentDatabaseItem[],
  visibleProperties: DocumentProperty[],
) {
  return Object.entries(calculations).flatMap(([propertyId, calculation]) => {
    const property = visibleProperties.find(
      (candidate) => candidate.definition.id === propertyId,
    );
    if (!property) return [];
    return [
      {
        propertyId,
        name: property.definition.name,
        type: property.definition.type,
        calculation,
        result: databaseColumnCalculationResultForScreen(
          calculation,
          items,
          property,
        ),
      },
    ];
  });
}

function databaseColumnCalculationResultForScreen(
  calculation: ContentDatabaseColumnCalculation,
  items: ContentDatabaseItem[],
  property: DocumentProperty,
) {
  const itemProperties = items.map((item) =>
    propertyForDatabaseItem(item, property),
  );
  const filledCount = itemProperties.filter(
    (itemProperty) => !isEmptyPropertyValue(itemProperty.value),
  ).length;

  if (calculation === "count_all") {
    return `${items.length} row${items.length === 1 ? "" : "s"}`;
  }
  if (calculation === "count_values") {
    return `${filledCount} value${filledCount === 1 ? "" : "s"}`;
  }
  if (calculation === "count_empty") {
    return `${items.length - filledCount} empty`;
  }
  if (calculation === "count_unique") {
    const values = new Set<string>();
    for (const itemProperty of itemProperties) {
      if (isEmptyPropertyValue(itemProperty.value)) continue;
      if (Array.isArray(itemProperty.value)) {
        for (const item of itemProperty.value) values.add(item);
      } else {
        values.add(propertyValueTextForScreen(itemProperty));
      }
    }
    return `${values.size} unique`;
  }
  if (calculation === "percent_filled") {
    return items.length === 0
      ? "0% filled"
      : `${Math.round((filledCount / items.length) * 100)}% filled`;
  }
  if (calculation === "percent_empty") {
    const emptyCount = items.length - filledCount;
    return items.length === 0
      ? "0% empty"
      : `${Math.round((emptyCount / items.length) * 100)}% empty`;
  }

  if (property.definition.type === "checkbox") {
    const checkedCount = itemProperties.filter(
      (itemProperty) => itemProperty.value === true,
    ).length;
    if (calculation === "count_checked") return `${checkedCount} checked`;
    if (calculation === "count_unchecked") {
      return `${items.length - checkedCount} unchecked`;
    }
    if (calculation === "percent_checked") {
      return items.length === 0
        ? "0% checked"
        : `${Math.round((checkedCount / items.length) * 100)}% checked`;
    }
    if (calculation === "percent_unchecked") {
      const uncheckedCount = items.length - checkedCount;
      return items.length === 0
        ? "0% unchecked"
        : `${Math.round((uncheckedCount / items.length) * 100)}% unchecked`;
    }
  }

  if (property.definition.type === "number") {
    const numbers = itemProperties
      .map((itemProperty) => propertyNumberValueForScreen(itemProperty))
      .filter(Number.isFinite);
    if (numbers.length === 0) return "Empty";
    if (calculation === "sum") {
      return `Sum ${formatDatabaseCalculationNumberForScreen(
        numbers.reduce((sum, value) => sum + value, 0),
      )}`;
    }
    if (calculation === "average") {
      return `Avg ${formatDatabaseCalculationNumberForScreen(
        numbers.reduce((sum, value) => sum + value, 0) / numbers.length,
      )}`;
    }
    if (calculation === "median") {
      return `Median ${formatDatabaseCalculationNumberForScreen(
        medianDatabaseCalculationNumberForScreen(numbers),
      )}`;
    }
    if (calculation === "min") {
      return `Min ${formatDatabaseCalculationNumberForScreen(Math.min(...numbers))}`;
    }
    if (calculation === "max") {
      return `Max ${formatDatabaseCalculationNumberForScreen(Math.max(...numbers))}`;
    }
    if (calculation === "range") {
      return `Range ${formatDatabaseCalculationNumberForScreen(
        Math.max(...numbers) - Math.min(...numbers),
      )}`;
    }
  }

  if (property.definition.type === "date") {
    const dateKeys = itemProperties
      .map((itemProperty) => calendarDateKeyForScreen(itemProperty.value))
      .filter((value): value is string => !!value)
      .sort();
    if (dateKeys.length === 0) return "Empty";
    if (calculation === "min") return `Earliest ${dateKeys[0]}`;
    if (calculation === "max") return `Latest ${dateKeys[dateKeys.length - 1]}`;
    if (calculation === "date_range") {
      const days = databaseDateRangeDaysForScreen(
        dateKeys[0],
        dateKeys[dateKeys.length - 1],
      );
      return `Range ${days} day${days === 1 ? "" : "s"}`;
    }
  }

  return "Calculate";
}

function propertyNumberValueForScreen(property: DocumentProperty) {
  if (
    property.value === null ||
    property.value === undefined ||
    property.value === ""
  ) {
    return Number.NaN;
  }
  const value =
    typeof property.value === "number"
      ? property.value
      : Number(
          (typeof property.value === "string"
            ? property.value
            : (JSON.stringify(property.value) ?? "")
          ).trim(),
        );
  return Number.isFinite(value) ? value : Number.NaN;
}

function calendarDateKeyForScreen(value: unknown) {
  return documentPropertyDateKey(value);
}

function formatDatabaseCalculationNumberForScreen(value: number) {
  const rounded = Math.round(value * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
}

function medianDatabaseCalculationNumberForScreen(numbers: number[]) {
  const sorted = [...numbers].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[middle - 1] + sorted[middle]) / 2
    : sorted[middle];
}

function databaseDateRangeDaysForScreen(startKey: string, endKey: string) {
  const start = new Date(`${startKey}T00:00:00.000Z`).getTime();
  const end = new Date(`${endKey}T00:00:00.000Z`).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end)) return 0;
  return Math.max(0, Math.round((end - start) / 86_400_000));
}

export function databaseCurrentViewSnapshot(
  navigation: unknown,
  response: ContentDatabaseResponse,
) {
  const nav = isRecord(navigation) ? navigation : {};
  const activeViewId =
    stringValue(nav.databaseViewId) ??
    response.database.viewConfig.activeViewId;
  const activeView =
    response.database.viewConfig.views.find(
      (view) => view.id === activeViewId,
    ) ??
    response.database.viewConfig.views[0] ??
    null;
  const visibleProperties = visibleDatabasePropertiesForScreen(
    response,
    activeView,
  );
  const fallbackVisibleItems = response.items
    .slice(0, DATABASE_CURRENT_VIEW_VISIBLE_ITEM_LIMIT)
    .map((item) => ({
      itemId: item.id,
      documentId: item.document.id,
      title: item.document.title?.trim() || "Untitled",
      position: item.position,
      properties: visibleProperties.map((property) => {
        const itemProperty = propertyForDatabaseItem(item, property);
        return {
          propertyId: property.definition.id,
          name: property.definition.name,
          type: property.definition.type,
          value: itemProperty.value,
          text: propertyValueTextForScreen(itemProperty),
        };
      }),
    }));
  const calculations =
    calculationRecord(nav.databaseCalculations) ??
    activeView?.calculations ??
    {};
  const calculationResults =
    arrayValue(nav.databaseCalculationResults) ??
    (response.pagination?.hasMore
      ? null
      : databaseCalculationSummariesForScreen(
          calculations,
          response.items,
          visibleProperties,
        ));
  const groupByPropertyId =
    stringValue(nav.databaseGroupByPropertyId) ??
    activeView?.groupByPropertyId ??
    undefined;
  const groupProperty = groupByPropertyId
    ? response.properties.find(
        (property) => property.definition.id === groupByPropertyId,
      )
    : null;
  const navigationDatePropertyId = stringValue(nav.databaseDatePropertyId);
  const savedDatePropertyId = activeView?.datePropertyId ?? undefined;
  const dateProperty =
    (navigationDatePropertyId || savedDatePropertyId
      ? response.properties.find(
          (property) =>
            property.definition.id ===
            (navigationDatePropertyId ?? savedDatePropertyId),
        )
      : null) ?? databaseDatePropertyForScreen(activeView, response.properties);
  const datePropertyId =
    dateProperty?.definition.id ??
    navigationDatePropertyId ??
    savedDatePropertyId;
  const endDatePropertyId =
    stringValue(nav.databaseEndDatePropertyId) ??
    activeView?.endDatePropertyId ??
    undefined;
  const endDateProperty = endDatePropertyId
    ? response.properties.find(
        (property) => property.definition.id === endDatePropertyId,
      )
    : null;
  const viewType =
    stringValue(nav.databaseViewType) ?? activeView?.type ?? "table";
  const tableColumnOrderIds =
    viewType === "table"
      ? databaseTableColumnIds(
          visibleProperties.map((property) => property.definition.id),
          arrayValue(nav.databaseTableColumnOrderIds)?.filter(
            (id): id is string => typeof id === "string",
          ) ?? activeView?.tableColumnOrderIds,
        )
      : undefined;
  const wrapCells =
    typeof nav.databaseWrapCells === "boolean"
      ? nav.databaseWrapCells
      : activeView?.wrapCells === true;
  const columnWrapOverrides =
    booleanRecord(nav.databaseColumnWrapOverrides) ??
    activeView?.columnWrapOverrides ??
    {};
  const navigationFrozenThroughColumnId =
    nav.databaseFrozenThroughColumnId === null
      ? null
      : stringValue(nav.databaseFrozenThroughColumnId);
  const frozenThroughColumnId =
    navigationFrozenThroughColumnId !== undefined
      ? navigationFrozenThroughColumnId
      : activeView?.frozenThroughColumnId;
  const intendedFrozenColumnIds = tableColumnOrderIds
    ? databaseFrozenColumnIds({ frozenThroughColumnId }, tableColumnOrderIds)
    : undefined;
  const tablePresentation = tableColumnOrderIds
    ? {
        tableColumnOrderIds,
        columnWrapOverrides,
        effectiveColumnWrapById: Object.fromEntries(
          tableColumnOrderIds.map((columnId) => {
            const kind =
              columnId === "name"
                ? "name"
                : visibleProperties.find(
                    (property) => property.definition.id === columnId,
                  )?.definition.type;
            return [
              columnId,
              databaseColumnWraps(
                { wrapCells, columnWrapOverrides },
                columnId,
                kind !== undefined && databaseColumnWrapsByDefault(kind),
              ),
            ];
          }),
        ),
        frozenThroughColumnId,
        intendedFrozenColumnIds,
        effectiveFrozenColumnIds: frozenColumnIdsValue(
          nav.databaseEffectiveFrozenColumnIds,
          intendedFrozenColumnIds ?? [],
        ),
      }
    : {};

  return {
    id: activeViewId,
    name: stringValue(nav.databaseViewName) ?? activeView?.name ?? "Table",
    type: viewType,
    views: databaseViewSummariesForScreen(nav.databaseViews, response),
    searchQuery: stringValue(nav.databaseSearchQuery),
    sorts: arrayValue(nav.databaseSorts) ?? activeView?.sorts ?? [],
    filterMode:
      filterModeValue(nav.databaseFilterMode) ??
      activeView?.filterMode ??
      "and",
    filters: arrayValue(nav.databaseActiveFilters) ?? activeView?.filters ?? [],
    groupByPropertyId,
    groupByPropertyName:
      stringValue(nav.databaseGroupByPropertyName) ??
      groupProperty?.definition.name,
    collapsedGroupIds:
      arrayValue(nav.databaseCollapsedGroupIds) ??
      activeView?.collapsedGroupIds ??
      [],
    hideEmptyGroups:
      typeof nav.databaseHideEmptyGroups === "boolean"
        ? nav.databaseHideEmptyGroups
        : activeView?.hideEmptyGroups === true,
    datePropertyId,
    datePropertyName:
      stringValue(nav.databaseDatePropertyName) ??
      dateProperty?.definition.name,
    endDatePropertyId,
    endDatePropertyName:
      stringValue(nav.databaseEndDatePropertyName) ??
      endDateProperty?.definition.name,
    dateRangeStart: stringValue(nav.databaseDateRangeStart),
    dateRangeEnd: stringValue(nav.databaseDateRangeEnd),
    dateRangeLabel: stringValue(nav.databaseDateRangeLabel),
    calculations,
    calculationResults,
    ...tablePresentation,
    wrapCells,
    rowDensity:
      rowDensityValue(nav.databaseRowDensity) ??
      activeView?.rowDensity ??
      "default",
    openPagesIn:
      openPagesInValue(nav.databaseOpenPagesIn) ??
      activeView?.openPagesIn ??
      "preview",
    formQuestions:
      arrayValue(nav.databaseFormQuestions) ?? activeView?.formQuestions ?? [],
    ...(viewType === "list"
      ? {
          // An explicit null is a reset to default rows that may not be saved yet.
          itemLayout:
            nav.databaseItemLayout === null
              ? null
              : (normalizeContentDatabaseItemLayout(nav.databaseItemLayout) ??
                activeView?.itemLayout ??
                null),
        }
      : {}),
    visibleItemCount:
      numberValue(nav.databaseVisibleItemCount) ??
      response.pagination?.returnedItems ??
      response.items.length,
    totalItemCount:
      numberValue(nav.databaseTotalItemCount) ??
      response.pagination?.totalItems ??
      response.items.length,
    visibleItems: arrayValue(nav.databaseVisibleItems) ?? fallbackVisibleItems,
    visibleItemLimit:
      numberValue(nav.databaseVisibleItemLimit) ??
      DATABASE_CURRENT_VIEW_VISIBLE_ITEM_LIMIT,
    selectedItemCount: numberValue(nav.databaseSelectedItemCount) ?? 0,
    selectedItems: arrayValue(nav.databaseSelectedItems) ?? [],
  };
}

interface NavigationState {
  view?: string;
  documentId?: string;
  databaseId?: string;
  databasePreviewDocumentId?: string;
}

export async function screenContextPath(
  doc: Pick<typeof schema.documents.$inferSelect, "id" | "parentId">,
  databaseId?: unknown,
): Promise<Record<string, unknown>> {
  if (pagesAboveLeftOut()) return { contextPath: [], pagesAboveLeftOut: true };
  const { path, parentNotShared } = await readDocumentContextPath(
    doc,
    typeof databaseId === "string" && databaseId ? { databaseId } : {},
  );
  return {
    contextPath: path,
    ...(parentNotShared ? { parentNotShared: true } : {}),
  };
}

async function readerCanOpenCollectionOf(
  membership: { database: { documentId: string } } | null,
): Promise<boolean> {
  if (!membership) return true;
  const { documentId } = membership.database;
  return (await accessibleDocumentIds([documentId])).has(documentId);
}

export default defineAction({
  description:
    "See what the user is currently looking at on screen. Returns bounded navigation, document previews, the current collection window, and the editor's current text selection (if any); use get-document for full page content.",
  deferLoading: false,
  schema: z.object({}),
  readOnly: true,
  http: false,
  mcpTool: "search",
  run: async () => {
    const navigation = await readAppStateForCurrentTab("navigation");
    const suggestionMode = await readAppStateForCurrentTab(
      "content-suggestion-mode",
    );
    const localFilesState = await readAppState("local-files");
    const contentSpaceState = await readAppState("content-space");
    const selectionState = await readAppStateForCurrentTab("content-selection");
    const importState = await readAppStateForCurrentTab("content-import");
    const clipUploadsState = await readAppStateForCurrentTab(
      "content-clip-uploads",
    );

    const screen: Record<string, unknown> = {};
    if (navigation) screen.navigation = navigation;
    if (importState) screen.contentImport = importState;
    if (clipUploadsState) screen.clipUploads = clipUploadsState;
    if (suggestionMode) screen.suggestionMode = suggestionMode;
    if (contentSpaceState) screen.contentSpace = contentSpaceState;

    const nav = navigation as NavigationState | null;
    const selectionSection = buildSelectionScreenSection(
      selectionState,
      nav?.documentId,
    );
    if (selectionSection) screen.selection = selectionSection;
    const db = getDb();
    const leftOutPagesAbove = new Set<string>();
    const leaveOutPagesAbove = async (
      onScreen: Pick<typeof schema.documents.$inferSelect, "id" | "parentId">,
      databaseId?: unknown,
    ) => {
      if (!pagesAboveLeftOut()) return;
      for (const id of await pagesAboveDocumentIds(onScreen, databaseId))
        leftOutPagesAbove.add(id);
    };

    if (nav?.view === "local-files") {
      screen.localFiles = {
        view: "local-files",
        actions: ["export-content-source", "import-content-source"],
        sourceRoot: "content/",
        fileTypes: [".md", ".mdx"],
        selectedFolders:
          localFilesState && typeof localFilesState === "object"
            ? localFilesState
            : undefined,
      };
    }

    if (nav?.documentId) {
      const access = await resolveAccess("document", nav.documentId);
      if (access) {
        const doc = access.resource;
        const database = await getDatabaseByDocumentId(doc.id);
        const databaseMembership = await getDatabaseItemByDocumentId(doc.id);
        const collectionReadable =
          await readerCanOpenCollectionOf(databaseMembership);
        const contentSummary = documentContentPreview(doc.content);
        screen.document = {
          id: doc.id,
          parentId: doc.parentId,
          title: doc.title,
          ...contentSummary,
          description: doc.description,
          icon: doc.icon,
          position: doc.position,
          isFavorite: parseDocumentFavorite(doc.isFavorite),
          hideFromSearch: parseDocumentHideFromSearch(doc.hideFromSearch),
          visibility: doc.visibility,
          database: database
            ? serializeDatabase(database, doc.description)
            : undefined,
          databaseMembership: databaseMembership
            ? agentDatabaseMembership(
                serializeDatabaseMembership(databaseMembership),
                {
                  pagesAboveLeftOut: pagesAboveLeftOut(),
                  collectionReadable,
                },
              )
            : undefined,
          properties: await listPropertiesForDocument(doc),
          createdAt: doc.createdAt,
          updatedAt: doc.updatedAt,
          ...(await screenContextPath(doc, nav.databaseId)),
        };
        await leaveOutPagesAbove(doc, nav.databaseId);
        if (database) {
          const databaseResponse = await getContentDatabaseResponse(
            database.id,
            {
              limit: DATABASE_CURRENT_VIEW_VISIBLE_ITEM_LIMIT,
              includeSources: false,
              pageText: "omit",
              onScreen: true,
            },
          );
          screen.database = databaseResponse;
          screen.databaseCurrentView = databaseCurrentViewSnapshot(
            nav,
            databaseResponse,
          );

          const previewDocumentId =
            typeof nav?.databasePreviewDocumentId === "string"
              ? nav.databasePreviewDocumentId
              : null;
          if (previewDocumentId) {
            const previewAccess = await resolveAccess(
              "document",
              previewDocumentId,
            );
            const previewMembership =
              await getDatabaseItemByDocumentId(previewDocumentId);
            if (
              previewAccess &&
              previewMembership?.database.id === database.id
            ) {
              const previewDoc = previewAccess.resource;
              const previewContentSummary = documentContentPreview(
                previewDoc.content,
              );
              screen.databasePreview = {
                itemId: previewMembership.item.id,
                databaseId: previewMembership.database.id,
                databaseDocumentId: previewMembership.database.documentId,
                position: previewMembership.item.position,
                document: {
                  id: previewDoc.id,
                  parentId: previewDoc.parentId,
                  title: previewDoc.title,
                  ...previewContentSummary,
                  description: previewDoc.description,
                  icon: previewDoc.icon,
                  position: previewDoc.position,
                  isFavorite: parseDocumentFavorite(previewDoc.isFavorite),
                  hideFromSearch: parseDocumentHideFromSearch(
                    previewDoc.hideFromSearch,
                  ),
                  visibility: previewDoc.visibility,
                  databaseMembership:
                    serializeDatabaseMembership(previewMembership),
                  properties: await listPropertiesForDocument(previewDoc),
                  createdAt: previewDoc.createdAt,
                  updatedAt: previewDoc.updatedAt,
                  ...(await screenContextPath(
                    previewDoc,
                    previewMembership.database.id,
                  )),
                },
              };
              await leaveOutPagesAbove(
                previewDoc,
                previewMembership.database.id,
              );
            }
          }
        }
      }
    }

    const docs = await db
      .select({
        id: schema.documents.id,
        parentId: schema.documents.parentId,
        title: schema.documents.title,
        icon: schema.documents.icon,
        isFavorite: schema.documents.isFavorite,
        hideFromSearch: schema.documents.hideFromSearch,
        visibility: schema.documents.visibility,
      })
      .from(schema.documents)
      .where(
        and(
          accessFilter(schema.documents, schema.documentShares),
          isNull(schema.documents.trashedAt),
          documentDiscoveryFilter(),
        ),
      )
      .orderBy(asc(schema.documents.position));

    if (docs.length > 0) {
      const databaseItems = await db
        .select({ documentId: schema.contentDatabaseItems.documentId })
        .from(schema.contentDatabaseItems)
        .innerJoin(
          schema.contentDatabases,
          eq(
            schema.contentDatabases.id,
            schema.contentDatabaseItems.databaseId,
          ),
        )
        .where(
          and(
            inArray(
              schema.contentDatabaseItems.documentId,
              docs.map((doc) => doc.id),
            ),
            isNull(schema.contentDatabases.systemRole),
          ),
        );
      const listedDocs = filterDatabaseContainedDocuments(
        docs,
        databaseItems.map((item) => item.documentId),
      );
      if (nav?.documentId) leftOutPagesAbove.delete(nav.documentId);
      const treeDocs = listedDocs.filter(
        (doc) => !leftOutPagesAbove.has(doc.id),
      );
      const treeDatabases =
        treeDocs.length > 0
          ? await db
              .select({
                id: schema.contentDatabases.id,
                ownerEmail: schema.contentDatabases.ownerEmail,
                orgId: schema.contentDatabases.orgId,
                documentId: schema.contentDatabases.documentId,
                title: schema.contentDatabases.title,
                systemRole: schema.contentDatabases.systemRole,
                viewConfigJson: schema.contentDatabases.viewConfigJson,
                createdAt: schema.contentDatabases.createdAt,
                updatedAt: schema.contentDatabases.updatedAt,
              })
              .from(schema.contentDatabases)
              .where(
                inArray(
                  schema.contentDatabases.documentId,
                  treeDocs.map((doc) => doc.id),
                ),
              )
          : [];
      const treeDatabaseByDocumentId = new Map(
        treeDatabases.map((database) => [database.documentId, database]),
      );
      screen.documentTree = {
        count: treeDocs.length,
        containedDatabaseItemCount: docs.length - listedDocs.length,
        items: treeDocs.map((d) =>
          serializeDocumentTreeItemForScreen(
            d,
            treeDatabaseByDocumentId.get(d.id) ?? null,
          ),
        ),
      };
    }

    if (Object.keys(screen).length === 0) {
      return "No application state found. Is the app running?";
    }

    return screen;
  },
});
