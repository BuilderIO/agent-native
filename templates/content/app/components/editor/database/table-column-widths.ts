import type { DocumentProperty } from "@shared/api";
import {
  DATABASE_PROPERTY_COLUMN_DEFAULT_WIDTH,
  DATABASE_PROPERTY_COLUMN_MIN_WIDTH,
  databaseColumnSizing,
  databaseColumnWidth,
  type DatabaseColumnHeaderIndicators,
  type DatabaseLabelWidth,
  type DatabaseTableColumnSizing,
} from "@shared/database-table-column-sizing";

const AVERAGE_LABEL_CHARACTER_WIDTH = 7;
const CELL_BORDER_WIDTH = 1;

const PROPERTY_COLUMN_SIZING: DatabaseTableColumnSizing = {
  min: DATABASE_PROPERTY_COLUMN_MIN_WIDTH,
  defaultWidth: DATABASE_PROPERTY_COLUMN_DEFAULT_WIDTH,
};

export type DatabaseTableColumnSizings = ReadonlyMap<
  string,
  DatabaseTableColumnSizing
>;

let labelContext: CanvasRenderingContext2D | null | undefined;
let labelFont: string | undefined;

function databaseLabelFont(): string {
  if (labelFont) return labelFont;
  const family = getComputedStyle(document.body).fontFamily || "sans-serif";
  const font = `500 12px ${family}`;
  if (document.readyState === "complete") labelFont = font;
  return font;
}

export const measureDatabaseLabel: DatabaseLabelWidth = (text) => {
  if (labelContext === undefined && typeof document !== "undefined") {
    labelContext = document.createElement("canvas").getContext("2d");
  }
  if (!labelContext) return text.length * AVERAGE_LABEL_CHARACTER_WIDTH;
  labelContext.font = databaseLabelFont();
  return labelContext.measureText(text).width;
};

export function databaseTableColumnSizings(
  properties: readonly Pick<DocumentProperty, "definition">[],
  headerIndicators?: (id: string) => DatabaseColumnHeaderIndicators,
  measure: DatabaseLabelWidth = measureDatabaseLabel,
): DatabaseTableColumnSizings {
  return new Map([
    ["name", databaseColumnSizing({ kind: "name", label: "Name" }, measure)],
    ...properties.map((property): [string, DatabaseTableColumnSizing] => [
      property.definition.id,
      databaseColumnSizing(
        {
          kind: property.definition.type,
          label: property.definition.name,
          optionNames: property.definition.options.options?.map(
            (option) => option.name,
          ),
          headerIndicators: headerIndicators?.(property.definition.id),
        },
        measure,
      ),
    ]),
  ]);
}

export function databaseTableColumnSizing(
  sizings: DatabaseTableColumnSizings,
  id: string,
) {
  return sizings.get(id) ?? PROPERTY_COLUMN_SIZING;
}

export function databaseTableColumnWidths(
  sizings: DatabaseTableColumnSizings,
  savedWidths: Readonly<Record<string, number>>,
): Record<string, number> {
  return Object.fromEntries(
    Array.from(sizings, ([id, sizing]) => [
      id,
      databaseColumnWidth(savedWidths[id], sizing),
    ]),
  );
}

export function databaseColumnContentWidths(
  table: HTMLElement,
  columnId: string,
): number[] {
  const cells = table.querySelectorAll<HTMLElement>(
    `[data-database-row-id] > [data-table-column="${CSS.escape(columnId)}"]`,
  );
  return Array.from(cells, (cell) => {
    const copy = cell.cloneNode(true) as HTMLElement;
    copy.removeAttribute("data-table-column");
    copy.setAttribute("aria-hidden", "true");
    copy.style.cssText =
      "position:absolute;visibility:hidden;pointer-events:none;inset-inline-start:0;top:0;display:flex;width:max-content;max-width:none";
    for (const element of copy.querySelectorAll<HTMLElement>("*")) {
      element.style.whiteSpace = "nowrap";
      element.style.maxWidth = "none";
      element.style.flexWrap = "nowrap";
      if (element.dataset.fitWidth) {
        element.style.width = `${element.dataset.fitWidth}px`;
      }
    }
    cell.append(copy);
    const width = copy.getBoundingClientRect().width;
    copy.remove();
    return width + CELL_BORDER_WIDTH;
  });
}
