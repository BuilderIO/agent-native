import type { DocumentPropertyType } from "./properties.js";

export const DATABASE_NAME_COLUMN_DEFAULT_WIDTH = 380;
export const DATABASE_PROPERTY_COLUMN_DEFAULT_WIDTH = 180;
export const DATABASE_NAME_COLUMN_MIN_WIDTH = 220;
export const DATABASE_PROPERTY_COLUMN_MIN_WIDTH = 96;
export const DATABASE_CHECKBOX_COLUMN_MIN_WIDTH = 32;
export const DATABASE_OPTION_COLUMN_MIN_WIDTH = 40;
export const DATABASE_COLUMN_MAX_WIDTH = 640;
export const DATABASE_FITTED_DEFAULT_MAX_WIDTH = 180;
export const DATABASE_WRAPPED_COLUMN_FIT_MAX_WIDTH = 360;
export const DATABASE_ICON_ONLY_HEADER_WIDTH = 64;
export const DATABASE_NARROW_HEADER_WIDTH = 128;

const CELL_BORDER = 1;
const COMFORTABLE_CELL_PADDING = 20;
const OPTION_CHIP_PADDING = 12;
const OPTION_CHIP_CHROME =
  OPTION_CHIP_PADDING + COMFORTABLE_CELL_PADDING + CELL_BORDER;
const HEADER_PADDING = 8;
const HEADER_DRAG_GRIP = 16;
const HEADER_BUTTON_PADDING = 8;
const HEADER_NARROW_GAP = 4;
const RESIZE_HANDLE_OVERLAP = 4;
const HEADER_CHROME =
  HEADER_PADDING +
  HEADER_DRAG_GRIP +
  HEADER_BUTTON_PADDING +
  HEADER_NARROW_GAP +
  CELL_BORDER +
  RESIZE_HANDLE_OVERLAP;
const HEADER_TYPE_ICON_WITH_GAP = 16 + 8;

export type DatabaseTableColumnKind = DocumentPropertyType | "name";

export type DatabaseTableColumnShape = {
  kind: DatabaseTableColumnKind;
  label: string;
  optionNames?: readonly string[] | undefined;
};

export type DatabaseLabelWidth = (text: string) => number;

export type DatabaseTableColumnSizing = {
  min: number;
  defaultWidth: number;
};

const OPTION_COLUMN_KINDS: readonly DatabaseTableColumnKind[] = [
  "select",
  "status",
  "multi_select",
];

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, Math.ceil(value)));
}

export function databaseColumnWrapsByDefault(kind: DatabaseTableColumnKind) {
  return kind === "name" || kind === "text";
}

export function databaseHeaderFitWidth(
  label: string,
  measure: DatabaseLabelWidth,
) {
  const bare = HEADER_CHROME + measure(label);
  return Math.ceil(
    bare >= DATABASE_NARROW_HEADER_WIDTH
      ? bare + HEADER_TYPE_ICON_WITH_GAP
      : bare,
  );
}

function widestOptionChip(
  optionNames: readonly string[],
  measure: DatabaseLabelWidth,
) {
  return optionNames.reduce(
    (widest, name) => Math.max(widest, measure(name) + OPTION_CHIP_CHROME),
    0,
  );
}

export function databaseColumnSizing(
  column: DatabaseTableColumnShape,
  measure: DatabaseLabelWidth,
): DatabaseTableColumnSizing {
  if (column.kind === "name") {
    return {
      min: DATABASE_NAME_COLUMN_MIN_WIDTH,
      defaultWidth: DATABASE_NAME_COLUMN_DEFAULT_WIDTH,
    };
  }
  if (column.kind === "checkbox") {
    const min = DATABASE_CHECKBOX_COLUMN_MIN_WIDTH;
    return {
      min,
      defaultWidth: clamp(
        databaseHeaderFitWidth(column.label, measure),
        min,
        DATABASE_FITTED_DEFAULT_MAX_WIDTH,
      ),
    };
  }
  const optionNames = column.optionNames ?? [];
  if (OPTION_COLUMN_KINDS.includes(column.kind) && optionNames.length > 0) {
    const chip = widestOptionChip(optionNames, measure);
    const min = clamp(
      chip,
      DATABASE_OPTION_COLUMN_MIN_WIDTH,
      DATABASE_PROPERTY_COLUMN_MIN_WIDTH,
    );
    return {
      min,
      defaultWidth: clamp(
        Math.max(databaseHeaderFitWidth(column.label, measure), chip),
        min,
        DATABASE_FITTED_DEFAULT_MAX_WIDTH,
      ),
    };
  }
  return {
    min: DATABASE_PROPERTY_COLUMN_MIN_WIDTH,
    defaultWidth: DATABASE_PROPERTY_COLUMN_DEFAULT_WIDTH,
  };
}

export function clampDatabaseColumnWidth(width: number, min: number) {
  return Math.min(DATABASE_COLUMN_MAX_WIDTH, Math.max(min, Math.round(width)));
}

export function databaseColumnWidth(
  savedWidth: number | undefined,
  sizing: DatabaseTableColumnSizing,
) {
  return clampDatabaseColumnWidth(
    savedWidth !== undefined && Number.isFinite(savedWidth)
      ? savedWidth
      : sizing.defaultWidth,
    sizing.min,
  );
}

export function databaseColumnFitWidth({
  headerWidth,
  contentWidths,
  min,
  wraps,
}: {
  headerWidth: number;
  contentWidths: readonly number[];
  min: number;
  wraps: boolean;
}) {
  const widest = contentWidths.reduce(
    (current, width) =>
      Number.isFinite(width) ? Math.max(current, width) : current,
    headerWidth,
  );
  return clamp(
    widest,
    min,
    wraps ? DATABASE_WRAPPED_COLUMN_FIT_MAX_WIDTH : DATABASE_COLUMN_MAX_WIDTH,
  );
}
