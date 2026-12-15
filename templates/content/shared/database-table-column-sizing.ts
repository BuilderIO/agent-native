import type { DocumentPropertyType } from "./properties.js";

export const DATABASE_NAME_COLUMN_DEFAULT_WIDTH = 380;
export const DATABASE_PROPERTY_COLUMN_DEFAULT_WIDTH = 180;
export const DATABASE_NAME_COLUMN_MIN_WIDTH = 220;
export const DATABASE_PROPERTY_COLUMN_MIN_WIDTH = 96;
export const DATABASE_CHECKBOX_COLUMN_MIN_WIDTH = 32;
export const DATABASE_COLUMN_MAX_WIDTH = 640;
export const DATABASE_FITTED_DEFAULT_MAX_WIDTH = 180;
export const DATABASE_WRAPPED_COLUMN_FIT_MAX_WIDTH = 360;
export const DATABASE_ICON_ONLY_HEADER_WIDTH = 64;
export const DATABASE_NARROW_HEADER_WIDTH = 128;

const CELL_BORDER = 1;
const COMFORTABLE_CELL_PADDING = 20;
const OPTION_CHIP_PADDING = 12;
const OPTION_CHIP_GAP = 4;
const CELL_BUTTON_PADDING = 8;
const OPTION_CHIP_CHROME =
  OPTION_CHIP_PADDING +
  CELL_BUTTON_PADDING +
  COMFORTABLE_CELL_PADDING +
  CELL_BORDER;
const HEADER_PADDING = 8;
const HEADER_DRAG_GRIP = 16;
const HEADER_BUTTON_PADDING = 8;
const HEADER_NARROW_GAP = 4;
const HEADER_WIDE_GAP = 8;
const RESIZE_HANDLE_OVERLAP = 4;
const HEADER_CHROME =
  HEADER_PADDING +
  HEADER_DRAG_GRIP +
  HEADER_BUTTON_PADDING +
  HEADER_NARROW_GAP +
  CELL_BORDER +
  RESIZE_HANDLE_OVERLAP;
const HEADER_TYPE_ICON_WITH_GAP = 16 + HEADER_WIDE_GAP;
const HEADER_SORT_ARROW = 14;
const HEADER_FILTER_BADGE = 4 + 12 + 4;
const HEADER_FILTER_COUNT_GAP = 2;
const HEADER_FILTER_COUNT_DIGIT = 6;
const HEADER_INDICATOR_GAP = 2;

export type DatabaseTableColumnKind = DocumentPropertyType | "name";

export type DatabaseColumnHeaderIndicators = {
  sortDirection: string | null;
  activeFilterCount: number;
};

const NO_HEADER_INDICATORS: DatabaseColumnHeaderIndicators = {
  sortDirection: null,
  activeFilterCount: 0,
};

export type DatabaseTableColumnShape = {
  kind: DatabaseTableColumnKind;
  label: string;
  optionNames?: readonly string[] | undefined;
  headerIndicators?: DatabaseColumnHeaderIndicators | undefined;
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

function headerIndicatorWidth({
  sortDirection,
  activeFilterCount,
}: DatabaseColumnHeaderIndicators) {
  const sort = sortDirection === null ? 0 : HEADER_SORT_ARROW;
  const filter =
    activeFilterCount === 0
      ? 0
      : HEADER_FILTER_BADGE +
        (activeFilterCount > 1
          ? HEADER_FILTER_COUNT_GAP +
            String(activeFilterCount).length * HEADER_FILTER_COUNT_DIGIT
          : 0);
  return sort + filter + (sort > 0 && filter > 0 ? HEADER_INDICATOR_GAP : 0);
}

export function databaseHeaderFitWidth(
  label: string,
  measure: DatabaseLabelWidth,
  indicators: DatabaseColumnHeaderIndicators = NO_HEADER_INDICATORS,
) {
  const indicator = headerIndicatorWidth(indicators);
  const narrow =
    HEADER_CHROME +
    measure(label) +
    (indicator > 0 ? indicator + HEADER_NARROW_GAP : 0);
  if (narrow < DATABASE_NARROW_HEADER_WIDTH) return Math.ceil(narrow);
  return Math.ceil(
    narrow +
      HEADER_TYPE_ICON_WITH_GAP +
      (indicator > 0 ? HEADER_WIDE_GAP - HEADER_NARROW_GAP : 0),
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

export function databaseCellOptionsRoom(
  columnWidth: number,
  valueInset: number,
) {
  return columnWidth - CELL_BORDER - 2 * valueInset;
}

export function databaseOptionsInRoom(
  optionNames: readonly string[],
  room: number,
  measure: DatabaseLabelWidth,
): { shown: readonly number[]; fullWidth: number } {
  const chips = optionNames.map(
    (name) => Math.ceil(measure(name)) + OPTION_CHIP_PADDING,
  );
  const fullWidth = chips.reduce(
    (sum, chip) => sum + OPTION_CHIP_GAP + chip,
    -OPTION_CHIP_GAP,
  );
  if (fullWidth <= room) {
    return { shown: chips.map((_, index) => index), fullWidth };
  }

  const shown: number[] = [];
  let left = room - Math.ceil(measure(`+${optionNames.length - 1}`));
  chips.forEach((chip, index) => {
    const taken = chip + OPTION_CHIP_GAP;
    if (taken > left) return;
    left -= taken;
    shown.push(index);
  });
  return { shown: shown.length > 0 ? shown : [0], fullWidth };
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
  const headerWidth = databaseHeaderFitWidth(
    column.label,
    measure,
    column.headerIndicators,
  );
  if (column.kind === "checkbox") {
    const min = DATABASE_CHECKBOX_COLUMN_MIN_WIDTH;
    return {
      min,
      defaultWidth: clamp(headerWidth, min, DATABASE_FITTED_DEFAULT_MAX_WIDTH),
    };
  }
  const optionNames = column.optionNames ?? [];
  if (OPTION_COLUMN_KINDS.includes(column.kind) && optionNames.length > 0) {
    const chip = widestOptionChip(optionNames, measure);
    const min = Math.min(DATABASE_PROPERTY_COLUMN_MIN_WIDTH, Math.ceil(chip));
    return {
      min,
      defaultWidth: clamp(
        Math.max(headerWidth, chip),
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
