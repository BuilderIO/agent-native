import { actionErrorCode } from "@agent-native/core/client/use-action";
import type {
  ContentDatabaseItem,
  ContentDatabaseView,
  DocumentProperty,
} from "@shared/api";
import {
  isSubItemsParentProperty,
  normalizeRelationIds,
} from "@shared/properties";

import { dbText } from "./text";

export interface DatabaseSubItemRow {
  depth: number;
  subItemCount: number;
  open: boolean;
  context: boolean;
}

export interface NestedDatabaseRows {
  items: ContentDatabaseItem[];
  rows: Map<string, DatabaseSubItemRow>;
}

export function databaseSubItemsParentProperty(
  properties: DocumentProperty[],
): DocumentProperty | null {
  return (
    properties.find((property) =>
      isSubItemsParentProperty(property.definition),
    ) ?? null
  );
}

export function databaseItemParentId(
  item: ContentDatabaseItem,
  parentPropertyId: string,
): string | null {
  const property = item.properties.find(
    (candidate) => candidate.definition.id === parentPropertyId,
  );
  const [storedParentId] = normalizeRelationIds(property?.value);
  const inTrash = property?.subItemParentInTrash;
  const parentId =
    inTrash && inTrash.parentId === storedParentId
      ? inTrash.nearestAncestorId
      : storedParentId;
  return parentId && parentId !== item.document.id ? parentId : null;
}

export function nestDatabaseRows({
  matched,
  ordered,
  parentPropertyId,
  collapsedIds,
}: {
  matched: ContentDatabaseItem[];
  ordered: ContentDatabaseItem[];
  parentPropertyId: string;
  collapsedIds: readonly string[];
}): NestedDatabaseRows {
  const byDocumentId = new Map<string, ContentDatabaseItem>();
  for (const item of [...ordered, ...matched]) {
    if (!byDocumentId.has(item.document.id)) {
      byDocumentId.set(item.document.id, item);
    }
  }
  const parentOf = new Map<string, string>();
  for (const item of byDocumentId.values()) {
    const parentId = databaseItemParentId(item, parentPropertyId);
    if (parentId && byDocumentId.has(parentId)) {
      parentOf.set(item.document.id, parentId);
    }
  }
  for (const documentId of [...parentOf.keys()]) {
    const seen = new Set<string>();
    let ancestor = parentOf.get(documentId);
    while (ancestor && !seen.has(ancestor)) {
      if (ancestor === documentId) {
        parentOf.delete(documentId);
        break;
      }
      seen.add(ancestor);
      ancestor = parentOf.get(ancestor);
    }
  }

  const matchedIds = new Set(matched.map((item) => item.document.id));
  const shown = new Set(matchedIds);
  for (const documentId of matchedIds) {
    let ancestor = parentOf.get(documentId);
    while (ancestor && !shown.has(ancestor)) {
      shown.add(ancestor);
      ancestor = parentOf.get(ancestor);
    }
  }

  const roots: string[] = [];
  const childrenOf = new Map<string, string[]>();
  for (const documentId of byDocumentId.keys()) {
    if (!shown.has(documentId)) continue;
    const parentId = parentOf.get(documentId);
    if (!parentId) {
      roots.push(documentId);
      continue;
    }
    const siblings = childrenOf.get(parentId);
    if (siblings) siblings.push(documentId);
    else childrenOf.set(parentId, [documentId]);
  }

  const collapsed = new Set(collapsedIds);
  const items: ContentDatabaseItem[] = [];
  const rows = new Map<string, DatabaseSubItemRow>();
  const visit = (documentId: string, depth: number) => {
    const item = byDocumentId.get(documentId);
    if (!item) return;
    const children = childrenOf.get(documentId) ?? [];
    const context = !matchedIds.has(documentId);
    const open = context || !collapsed.has(documentId);
    items.push(item);
    rows.set(item.id, {
      depth,
      subItemCount: children.length,
      open,
      context,
    });
    if (!open) return;
    for (const child of children) visit(child, depth + 1);
  };
  for (const root of roots) visit(root, 0);
  return { items, rows };
}

export function databaseViewSubItemFields(values: {
  nestSubItems?: unknown;
  collapsedSubItemIds?: unknown;
}): Pick<ContentDatabaseView, "nestSubItems" | "collapsedSubItemIds"> {
  return {
    ...(typeof values.nestSubItems === "boolean"
      ? { nestSubItems: values.nestSubItems }
      : {}),
    ...(Array.isArray(values.collapsedSubItemIds)
      ? {
          collapsedSubItemIds: [
            ...new Set(
              values.collapsedSubItemIds.filter(
                (id): id is string => typeof id === "string" && id.length > 0,
              ),
            ),
          ],
        }
      : {}),
  };
}

export function subItemErrorMessage(errorOrCode: unknown): string | undefined {
  const code =
    typeof errorOrCode === "string"
      ? errorOrCode
      : actionErrorCode(errorOrCode);
  if (code === "SUB_ITEM_LOOP") return dbText("subItemLoop");
  if (code === "SUB_ITEM_ONE_PARENT") return dbText("subItemOneParent");
  return undefined;
}

export function setDatabaseViewSubItemsOpen(
  view: ContentDatabaseView,
  documentId: string,
  open: boolean,
): ContentDatabaseView {
  const collapsed = new Set(view.collapsedSubItemIds ?? []);
  if (open) collapsed.delete(documentId);
  else collapsed.add(documentId);
  return { ...view, collapsedSubItemIds: [...collapsed] };
}

export interface DatabaseRowNesting extends NestedDatabaseRows {
  onOpenChange: (documentId: string, open: boolean) => void;
  onAddSubItem: ((parent: ContentDatabaseItem) => void) | null;
}
