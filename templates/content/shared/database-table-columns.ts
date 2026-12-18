import type { ContentDatabaseView } from "./api.js";

export const DATABASE_TABLE_GUTTER_WIDTH = 56;
export const DATABASE_TABLE_CHECKBOX_GUTTER_WIDTH = 32;
const DATABASE_TABLE_MIN_SCROLLABLE_WIDTH = 120;

export type DatabaseFrozenColumnGeometry = {
  widths: Readonly<Record<string, number>>;
  viewportWidth: number | undefined;
  gutterWidth?: number;
};

type TableColumnPresentation = Pick<
  ContentDatabaseView,
  | "id"
  | "tableColumnOrderIds"
  | "wrapCells"
  | "columnWrapOverrides"
  | "frozenThroughColumnId"
>;

export function withSavedTableColumnOrder<
  T extends Pick<ContentDatabaseView, "id" | "tableColumnOrderIds">,
>(
  view: T,
  savedViews: readonly Pick<
    ContentDatabaseView,
    "id" | "tableColumnOrderIds"
  >[],
) {
  return {
    ...view,
    tableColumnOrderIds:
      view.tableColumnOrderIds ??
      savedViews.find((saved) => saved.id === view.id)?.tableColumnOrderIds ??
      [],
  };
}

export function withSavedTableColumnPresentation<
  T extends Pick<ContentDatabaseView, "id"> & Partial<TableColumnPresentation>,
>(view: T, savedViews: readonly TableColumnPresentation[]) {
  const saved = savedViews.find((candidate) => candidate.id === view.id);
  const next = {
    ...view,
    tableColumnOrderIds:
      view.tableColumnOrderIds ?? saved?.tableColumnOrderIds ?? [],
    columnWrapOverrides:
      view.columnWrapOverrides ?? saved?.columnWrapOverrides ?? {},
  };

  if (view.frozenThroughColumnId !== undefined) return next;
  if (saved?.frozenThroughColumnId === undefined) return next;
  return {
    ...next,
    frozenThroughColumnId: saved.frozenThroughColumnId,
  };
}

export function databaseColumnWraps(
  view: Pick<ContentDatabaseView, "wrapCells" | "columnWrapOverrides">,
  columnId: string,
  wrapsByDefault = false,
) {
  return (
    view.columnWrapOverrides?.[columnId] ??
    (view.wrapCells === true || wrapsByDefault)
  );
}

export function withDatabaseColumnWrap(
  view: ContentDatabaseView,
  columnId: string,
  wrap: boolean,
  wrapsByDefault = false,
): ContentDatabaseView {
  const overrides = { ...view.columnWrapOverrides };
  if (wrap === (view.wrapCells === true || wrapsByDefault))
    delete overrides[columnId];
  else overrides[columnId] = wrap;
  return { ...view, columnWrapOverrides: overrides };
}

export function withDatabaseWrapDefault(
  view: ContentDatabaseView,
  wrapCells: boolean,
): ContentDatabaseView {
  return { ...view, wrapCells, columnWrapOverrides: {} };
}

/**
 * A view without any reference to a deleted property. A filter left on a
 * missing property still applies and hides every row, so it can't be left for
 * rendering to skip.
 */
export function withoutDeletedDatabaseProperty(
  view: ContentDatabaseView,
  propertyId: string,
): ContentDatabaseView {
  const without = <T>(record: Record<string, T> | undefined) => {
    if (!record) return record;
    const next = { ...record };
    delete next[propertyId];
    return next;
  };
  const kept = (ids: string[] | undefined) =>
    ids?.filter((id) => id !== propertyId);
  const keptId = (id: string | null | undefined) =>
    id === propertyId ? null : id;
  const layout = view.itemLayout;
  return {
    ...view,
    sorts: view.sorts.filter((sort) => sort.key !== propertyId),
    filters: view.filters.filter((filter) => filter.key !== propertyId),
    columnWidths: without(view.columnWidths) ?? {},
    groupByPropertyId: keptId(view.groupByPropertyId),
    datePropertyId: keptId(view.datePropertyId),
    endDatePropertyId: keptId(view.endDatePropertyId),
    hiddenPropertyIds: kept(view.hiddenPropertyIds),
    propertyOrderIds: kept(view.propertyOrderIds),
    tableColumnOrderIds: kept(view.tableColumnOrderIds),
    calculations: without(view.calculations),
    columnWrapOverrides: without(view.columnWrapOverrides) ?? {},
    frozenThroughColumnId: keptId(view.frozenThroughColumnId),
    formQuestions: view.formQuestions?.filter(
      (question) => question.key !== propertyId,
    ),
    ...(layout
      ? {
          itemLayout: {
            ...layout,
            // A checkbox or status slot without a property shows the first
            // one of its type, so it goes back to the page icon instead.
            leading:
              layout.leading.propertyId === propertyId
                ? { kind: "page_icon", propertyId: null }
                : layout.leading,
            line2: {
              ...layout.line2,
              propertyId: keptId(layout.line2.propertyId) ?? null,
            },
            line3: layout.line3.filter((id) => id !== propertyId),
            trailing: layout.trailing.filter((id) => id !== propertyId),
          },
        }
      : {}),
  };
}

export function databaseFrozenColumnIds(
  view: Pick<ContentDatabaseView, "frozenThroughColumnId">,
  visibleColumnIds: readonly string[],
  geometry?: DatabaseFrozenColumnGeometry,
) {
  const endpointIndex =
    view.frozenThroughColumnId === undefined
      ? visibleColumnIds.length > 0
        ? 0
        : -1
      : view.frozenThroughColumnId === null
        ? -1
        : visibleColumnIds.indexOf(view.frozenThroughColumnId);
  if (endpointIndex < 0) return [];

  const intended = visibleColumnIds.slice(0, endpointIndex + 1);
  if (!geometry || geometry.viewportWidth === undefined) return intended;

  const maxFrozenDataWidth = Math.max(
    0,
    geometry.viewportWidth -
      (geometry.gutterWidth ?? DATABASE_TABLE_GUTTER_WIDTH) -
      DATABASE_TABLE_MIN_SCROLLABLE_WIDTH,
  );
  let frozenDataWidth = 0;
  const effective: string[] = [];
  for (const columnId of intended) {
    const width = geometry.widths[columnId];
    if (!Number.isFinite(width) || width <= 0) {
      throw new Error(`Missing valid table width for column ${columnId}`);
    }
    if (frozenDataWidth + width > maxFrozenDataWidth) break;
    frozenDataWidth += width;
    effective.push(columnId);
  }
  return effective;
}

export function databaseTableColumnIds(
  propertyIds: readonly string[],
  order: readonly string[] = [],
): string[] {
  const available = new Set(["name", ...propertyIds]);
  const ordered = [...new Set(order)].filter((id) => available.has(id));
  return [...ordered, ...[...available].filter((id) => !ordered.includes(id))];
}

export function reorderDatabaseTableColumn(
  view: ContentDatabaseView,
  propertyIds: readonly string[],
  visiblePropertyIds: readonly string[],
  sourceId: string,
  targetId: string,
  side: "before" | "after",
): ContentDatabaseView {
  const visible = new Set(["name", ...visiblePropertyIds]);
  if (
    sourceId === targetId ||
    !visible.has(sourceId) ||
    !visible.has(targetId)
  ) {
    return view;
  }
  const order = databaseTableColumnIds(propertyIds, view.tableColumnOrderIds);
  const next = order.filter((id) => id !== sourceId);
  next.splice(next.indexOf(targetId) + (side === "after" ? 1 : 0), 0, sourceId);
  return {
    ...view,
    tableColumnOrderIds: next,
    propertyOrderIds: next.filter((id) => id !== "name"),
  };
}
